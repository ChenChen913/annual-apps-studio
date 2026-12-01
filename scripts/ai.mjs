#!/usr/bin/env node
/**
 * annual-apps-2026 的本地 AI 接口。
 *
 * 外部 AI Agent 不需要理解项目里的 30 多个排版字段，只需要给一份 brief：
 *   node scripts/ai.mjs render --input brief.json --out ai-output/poster.png
 *
 * 也可以开一个只监听 127.0.0.1 的 HTTP 服务：
 *   npm run ai:serve
 *   GET  /api/schema
 *   POST /api/render
 *
 * 实现方式：启动 Vite 页面，在 ?ai=1 页面里通过 window.__annualAI
 * 导入 brief 并调用项目现有的 DOM → canvas 导出链路。排版与导出和手动操作完全同源。
 */
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import { chromium } from 'playwright-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const host = '127.0.0.1'
const vitePort = Number(process.env.AI_VITE_PORT || 4180)
const apiPort = Number(process.env.AI_PORT || 4310)
const defaultOutput = join(root, 'ai-output', 'poster.png')
const MAX_BODY = 40 * 1024 * 1024

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms))
}

function stopChild(child) {
  if (!child || child.exitCode !== null) return
  if (process.platform === 'win32') {
    spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    return
  }
  child.kill('SIGTERM')
}

function browserCandidates() {
  const local = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
  const program = process.env.ProgramFiles || 'C:\\Program Files'
  const program86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'
  const candidates = [
    process.env.CHROME_PATH,
    process.env.EDGE_PATH,
    join(program, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(program86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(program, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    join(program86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge',
  ]
  try {
    candidates.push(chromium.executablePath())
  } catch {
    // playwright-core 没有下载浏览器时 executablePath 可能不存在，交给系统浏览器兜底。
  }
  return [...new Set(candidates.filter(Boolean))]
}

function findBrowser() {
  const found = browserCandidates().find((candidate) => existsSync(candidate))
  if (!found) {
    throw new Error(
      '找不到 Chrome / Edge。请安装 Chrome，或设置 CHROME_PATH 指向可执行文件。',
    )
  }
  return found
}

async function startVite(port) {
  const viteBin = join(root, 'node_modules', 'vite', 'bin', 'vite.js')
  if (!existsSync(viteBin)) throw new Error('未找到 vite，请先执行 npm install')

  const child = spawn(
    process.execPath,
    [viteBin, '--host', host, '--port', String(port), '--strictPort'],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let logs = ''
  const collect = (chunk) => {
    logs = (logs + chunk.toString()).slice(-5000)
  }
  child.stdout.on('data', collect)
  child.stderr.on('data', collect)

  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Vite 启动失败（端口 ${port} 可能被占用）：\n${logs}`)
    }
    try {
      const response = await fetch(`http://${host}:${port}/`)
      if (response.ok) return child
    } catch {
      // 还没监听，继续等。
    }
    await sleep(250)
  }

  stopChild(child)
  throw new Error(`等待 Vite 超时：\n${logs}`)
}

/**
 * 启动页面并返回渲染器。一次启动可以连续渲染多张，避免每个请求都开浏览器。
 */
async function startRenderer() {
  const vite = await startVite(vitePort)
  let browser
  try {
    browser = await chromium.launch({
      executablePath: findBrowser(),
      headless: true,
      args: ['--disable-gpu', '--hide-scrollbars'],
    })
    const context = await browser.newContext({
      viewport: { width: 1600, height: 1000 },
      deviceScaleFactor: 1,
      locale: 'zh-CN',
    })
    const page = await context.newPage()
    const consoleErrors = []
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    })
    page.on('pageerror', (error) => consoleErrors.push(error.message))

    await page.goto(`http://${host}:${vitePort}/?ai=1`, {
      waitUntil: 'domcontentloaded',
      timeout: 30_000,
    })
    await page.waitForFunction(() => Boolean(window.__annualAI?.ready), undefined, {
      timeout: 30_000,
    })
    const schema = await page.evaluate(() => window.__annualAI.schema())

    return {
      schema,
      async render(brief, options = {}) {
        const result = await page.evaluate(
          async ({ nextBrief, nextOptions }) => window.__annualAI.render(nextBrief, nextOptions),
          { nextBrief: brief, nextOptions: options },
        )
        return { ...result, consoleErrors: consoleErrors.slice(-8) }
      },
      async close() {
        try {
          await browser.close()
        } finally {
          stopChild(vite)
        }
      },
    }
  } catch (error) {
    try {
      if (browser) await browser.close()
    } finally {
      stopChild(vite)
    }
    throw error
  }
}

function parseDataUrl(dataUrl) {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl || '')
  if (!match) throw new Error('导出结果不是有效的 base64 图片')
  return { mime: match[1], buffer: Buffer.from(match[2], 'base64') }
}

function extensionFor(format) {
  if (format === 'jpg') return 'jpg'
  if (format === 'webp') return 'webp'
  return 'png'
}

function normalizeFormat(value) {
  return value === 'jpg' || value === 'webp' ? value : 'png'
}

function normalizeScale(value) {
  const scale = Number(value)
  return scale === 2 || scale === 3 ? scale : 1
}

function readStdin() {
  return new Promise((resolveRead, rejectRead) => {
    let data = ''
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (chunk) => {
      data += chunk
    })
    process.stdin.on('end', () => resolveRead(data))
    process.stdin.on('error', rejectRead)
  })
}

function argValue(args, names) {
  for (let index = 0; index < args.length; index += 1) {
    if (names.includes(args[index])) return args[index + 1]
    const prefix = names.find((name) => args[index].startsWith(`${name}=`))
    if (prefix) return args[index].slice(prefix.length + 1)
  }
  return undefined
}

function help() {
  return `annual-apps-2026 · AI 接口

用法：
  npm run ai:serve                       启动本地 HTTP 服务（默认 127.0.0.1:4310）
  npm run ai -- schema                   输出接口 schema
  npm run ai -- render --input brief.json --out ai-output/poster.png
  npm run ai -- render --input brief.json --format jpg --scale 2

HTTP：
  GET  /api/health
  GET  /api/schema
  GET  /api/examples
  POST /api/render                       返回 image/png；加 ?json=1 返回 dataUrl JSON

环境变量：
  AI_PORT=4310
  AI_VITE_PORT=4180
  CHROME_PATH=/path/to/chrome
`
}

async function runCli(args) {
  const command = args[0] || 'help'
  if (command === 'help' || command === '--help' || command === '-h') {
    process.stdout.write(help())
    return
  }

  if (command === 'schema') {
    const renderer = await startRenderer()
    try {
      process.stdout.write(`${JSON.stringify(renderer.schema, null, 2)}\n`)
    } finally {
      await renderer.close()
    }
    return
  }

  if (command === 'render') {
    const input = argValue(args, ['--input', '-i'])
    if (!input) throw new Error('缺少 --input。示例：npm run ai -- render --input examples/ai/books.json')

    const raw = input === '-' ? await readStdin() : readFileSync(resolve(input), 'utf8')
    const parsed = JSON.parse(raw)
    const brief = parsed.brief ?? parsed
    const cliFormat = argValue(args, ['--format', '-f'])
    const cliScale = argValue(args, ['--scale', '-s'])
    const options = {
      ...(parsed.options && typeof parsed.options === 'object' ? parsed.options : {}),
      ...(cliFormat ? { format: normalizeFormat(cliFormat) } : {}),
      ...(cliScale ? { scale: normalizeScale(cliScale) } : {}),
    }
    const format = normalizeFormat(options.format)
    let out = resolve(argValue(args, ['--out', '-o']) || defaultOutput)
    if (extname(out) === '') out += `.${extensionFor(format)}`

    const renderer = await startRenderer()
    try {
      const result = await renderer.render(brief, { ...options, format })
      const { buffer } = parseDataUrl(result.dataUrl)
      mkdirSync(dirname(out), { recursive: true })
      writeFileSync(out, buffer)
      process.stdout.write(
        `${JSON.stringify({
          ok: true,
          file: out,
          width: result.width,
          height: result.height,
          scale: result.scale,
          capped: result.capped,
          format,
          bytes: buffer.length,
          consoleErrors: result.consoleErrors,
        }, null, 2)}\n`,
      )
    } finally {
      await renderer.close()
    }
    return
  }

  if (command === 'serve') {
    await runServer()
    return
  }

  throw new Error(`未知命令：${command}\n\n${help()}`)
}

function jsonResponse(response, status, value) {
  const body = JSON.stringify(value)
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  })
  response.end(body)
}

async function readJsonBody(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > MAX_BODY) throw new Error('请求体超过 40MB')
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    throw new Error('请求体不是合法 JSON')
  }
}

async function runServer() {
  const renderer = await startRenderer()
  let queue = Promise.resolve()
  const serial = (task) => {
    const run = queue.then(task, task)
    queue = run.catch(() => {})
    return run
  }

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url || '/', `http://${host}:${apiPort}`)

      if (request.method === 'OPTIONS') {
        response.writeHead(204, {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Accept',
        })
        response.end()
        return
      }

      if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/api')) {
        jsonResponse(response, 200, {
          ok: true,
          name: 'annual-apps-studio-ai',
          version: 1,
          endpoints: ['/api/health', '/api/schema', '/api/examples', 'POST /api/render'],
        })
        return
      }

      if (request.method === 'GET' && url.pathname === '/api/health') {
        jsonResponse(response, 200, { ok: true, ready: true, version: 1, port: apiPort })
        return
      }

      if (request.method === 'GET' && url.pathname === '/api/schema') {
        jsonResponse(response, 200, renderer.schema)
        return
      }

      if (request.method === 'GET' && url.pathname === '/api/examples') {
        jsonResponse(response, 200, { ok: true, examples: renderer.schema.examples })
        return
      }

      if (request.method === 'POST' && url.pathname === '/api/render') {
        const body = await readJsonBody(request)
        const brief = body.brief ?? body
        const options = body.options && typeof body.options === 'object' ? body.options : {}
        const format = normalizeFormat(options.format ?? url.searchParams.get('format'))
        const result = await serial(() => renderer.render(brief, { ...options, format }))

        if (url.searchParams.get('json') === '1' || String(request.headers.accept || '').includes('application/json')) {
          jsonResponse(response, 200, {
            ok: true,
            width: result.width,
            height: result.height,
            scale: result.scale,
            capped: result.capped,
            format,
            kind: result.doc.kind,
            template: result.doc.kind === 'tier' ? 'tier' : result.doc.templateId,
            ratio: result.doc.ratio,
            dataUrl: result.dataUrl,
            consoleErrors: result.consoleErrors,
          })
          return
        }

        const { mime, buffer } = parseDataUrl(result.dataUrl)
        const extension = extensionFor(format)
        response.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': buffer.length,
          'Content-Disposition': `inline; filename="annual-poster.${extension}"`,
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store',
          'X-Annual-Width': String(result.width),
          'X-Annual-Height': String(result.height),
          'X-Annual-Scale': String(result.scale),
          'X-Annual-Template': result.doc.kind === 'tier' ? 'tier' : result.doc.templateId,
          'X-Annual-Ratio': result.doc.ratio,
        })
        response.end(buffer)
        return
      }

      jsonResponse(response, 404, { ok: false, error: '接口不存在' })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (!response.headersSent) jsonResponse(response, 400, { ok: false, error: message })
      else response.destroy()
    }
  })

  try {
    await new Promise((resolveListen, rejectListen) => {
      server.once('error', rejectListen)
      server.listen(apiPort, host, resolveListen)
    })
  } catch (error) {
    await renderer.close()
    throw error
  }

  process.stdout.write(
    `AI 接口已启动：http://${host}:${apiPort}\n` +
      `  GET  /api/schema\n` +
      `  GET  /api/examples\n` +
      `  POST /api/render   （返回 PNG；加 ?json=1 返回 dataUrl）\n` +
      `按 Ctrl+C 停止。\n`,
  )

  let closing = false
  const close = async () => {
    if (closing) return
    closing = true
    await new Promise((resolveClose) => server.close(resolveClose))
    await renderer.close()
  }
  process.once('SIGINT', () => {
    close().finally(() => process.exit(0))
  })
  process.once('SIGTERM', () => {
    close().finally(() => process.exit(0))
  })
}

async function main() {
  try {
    await runCli(process.argv.slice(2))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    process.stderr.write(`\n[ai] ${message}\n`)
    process.exitCode = 1
  }
}

main()
