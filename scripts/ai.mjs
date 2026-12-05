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
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import process from 'node:process'
import {
  HOST as host,
  ROOT as root,
  extensionFor,
  normalizeFormat,
  normalizeScale,
  parseDataUrl,
  startRenderer,
} from './lib/renderer.mjs'
import { isAllowedHost, isAllowedOrigin } from './lib/http-security.mjs'

const apiPort = Number(process.env.AI_PORT || 4310)
const defaultOutput = join(root, 'ai-output', 'poster.png')
const MAX_BODY = 40 * 1024 * 1024
const MAX_QUEUE = 8

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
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
          template: result.doc.kind === 'tier' ? 'tier' : result.doc.templateId,
          requestedTemplate: result.diagnostics.template.requested,
          appliedTemplate: result.diagnostics.template.applied,
          templateLevel: result.diagnostics.template.level,
          diagnostics: result.diagnostics,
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

function jsonResponse(response, status, value, extraHeaders = {}) {
  const body = JSON.stringify(value)
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...extraHeaders,
  })
  response.end(body)
}

async function readJsonBody(request) {
  const declaredLength = Number(request.headers['content-length'])
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY) {
    throw new HttpError(413, '请求体超过 40MB')
  }
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > MAX_BODY) throw new HttpError(413, '请求体超过 40MB')
    chunks.push(chunk)
  }
  if (!request.complete) throw new HttpError(400, '请求体不完整')
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    throw new HttpError(400, '请求体不是合法 JSON')
  }
}

async function runServer() {
  const renderer = await startRenderer()
  let queue = Promise.resolve()
  let queued = 0

  // 先占队列槽位，再读请求体。否则并发请求会先把 40MB body 全部读进内存，
  // 最后才在入队时拿到 429，背压来得太晚。
  const reserveSlot = () => {
    if (queued >= MAX_QUEUE) {
      throw new HttpError(429, `渲染队列已满（最多 ${MAX_QUEUE} 个），请稍后重试`)
    }
    queued += 1
    let released = false
    return () => {
      if (released) return
      released = true
      queued -= 1
    }
  }

  const enqueue = (task, release) => {
    const run = queue.then(task, task).finally(release)
    queue = run.catch(() => {})
    return run
  }

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url || '/', `http://${host}:${apiPort}`)
      const origin = typeof request.headers.origin === 'string' ? request.headers.origin : ''

      // 只监听回环地址并不等于安全：任意网页都能向 localhost 发请求。
      // 拒绝非本机 Host（DNS rebinding）和非本机 Origin（跨源读取）。
      if (!isAllowedHost(request.headers.host, apiPort)) {
        jsonResponse(response, 403, { ok: false, error: 'Host 不被允许' })
        return
      }
      if (!isAllowedOrigin(origin)) {
        jsonResponse(response, 403, { ok: false, error: '跨源请求不被允许' })
        return
      }
      if (origin) {
        response.setHeader('Access-Control-Allow-Origin', origin)
        response.setHeader('Vary', 'Origin')
      }

      if (request.method === 'OPTIONS') {
        response.writeHead(204, {
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Accept',
          'Access-Control-Max-Age': '600',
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
        let release
        try {
          release = reserveSlot()
          const body = await readJsonBody(request)
          const brief = body.brief ?? body
          const options = body.options && typeof body.options === 'object' ? body.options : {}
          const format = normalizeFormat(options.format ?? url.searchParams.get('format'))
          const result = await enqueue(() => renderer.render(brief, { ...options, format }), release)
          release = undefined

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
              requestedTemplate: result.diagnostics.template.requested,
              appliedTemplate: result.diagnostics.template.applied,
              templateLevel: result.diagnostics.template.level,
              ratio: result.doc.ratio,
              diagnostics: result.diagnostics,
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
            'Cache-Control': 'no-store',
            'X-Annual-Width': String(result.width),
            'X-Annual-Height': String(result.height),
            'X-Annual-Scale': String(result.scale),
            'X-Annual-Template': result.doc.kind === 'tier' ? 'tier' : result.doc.templateId,
            'X-Annual-Template-Level': result.diagnostics.template.level,
            'X-Annual-Layout-Overflow': String(result.diagnostics.layout.overflow),
            'X-Annual-Layout-Warnings': String(result.diagnostics.warnings.length),
            'X-Annual-Ratio': result.doc.ratio,
          })
          response.end(buffer)
          return
        } finally {
          release?.()
        }
      }

      jsonResponse(response, 404, { ok: false, error: '接口不存在' })
    } catch (error) {
      if (response.destroyed || (request.destroyed && !request.complete)) return
      const message = error instanceof Error ? error.message : String(error)
      const status =
        error instanceof HttpError ? error.status : error?.code === 'RENDER_TIMEOUT' ? 504 : 400
      // 队列满或大包被拒时请求体还没读完：响应后关闭连接，
      // 不再继续接收剩余 body，也避免 keep-alive 把未消费的数据留给下一个请求。
      const closeConnection = !request.complete
      if (closeConnection && !response.headersSent) {
        response.once('finish', () => request.destroy())
      }
      if (!response.headersSent) {
        jsonResponse(
          response,
          status,
          { ok: false, error: message },
          closeConnection ? { Connection: 'close' } : {},
        )
      } else response.destroy()
    }
  })

  // 防止慢速/大量连接无限占用文件描述符；队列本身仍负责渲染背压。
  server.maxConnections = 16
  // 防止慢速请求长期占住连接；渲染本身不受这两个超时限制。
  server.requestTimeout = 60_000
  server.headersTimeout = 15_000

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
