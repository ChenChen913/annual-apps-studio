/**
 * 渲染内核：启动 Vite + 系统浏览器，把 brief 交给页面里的 window.__annualAI。
 *
 * CLI（scripts/ai.mjs）与 MCP server（scripts/mcp.mjs）共用这一份，
 * 保证「手动导出」「HTTP 接口」「MCP 工具」三条链路完全同源。
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import { chromium } from 'playwright-core'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const HOST = '127.0.0.1'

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

export function findBrowser() {
  const found = browserCandidates().find((candidate) => existsSync(candidate))
  if (!found) {
    throw new Error('找不到 Chrome / Edge。请安装 Chrome，或设置 CHROME_PATH 指向可执行文件。')
  }
  return found
}

async function startVite(port) {
  const viteBin = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
  if (!existsSync(viteBin)) throw new Error('未找到 vite，请先执行 npm install')

  const child = spawn(process.execPath, [viteBin, '--host', HOST, '--port', String(port), '--strictPort'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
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
      const response = await fetch(`http://${HOST}:${port}/`)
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
export async function startRenderer({ vitePort = Number(process.env.AI_VITE_PORT || 4180) } = {}) {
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

    await page.goto(`http://${HOST}:${vitePort}/?ai=1`, {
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
        // 只返回本次渲染产生的控制台错误。旧实现直接 slice(-8)，
        // 上一张图的报错会污染下一张图的诊断，Agent 很难判断真正原因。
        const errorStart = consoleErrors.length
        const result = await page.evaluate(
          async ({ nextBrief, nextOptions }) => window.__annualAI.render(nextBrief, nextOptions),
          { nextBrief: brief, nextOptions: options },
        )
        return { ...result, consoleErrors: consoleErrors.slice(errorStart).slice(-8) }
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

export function parseDataUrl(dataUrl) {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl || '')
  if (!match) throw new Error('导出结果不是有效的 base64 图片')
  return { mime: match[1], buffer: Buffer.from(match[2], 'base64') }
}

export function extensionFor(format) {
  if (format === 'jpg') return 'jpg'
  if (format === 'webp') return 'webp'
  return 'png'
}

export function normalizeFormat(value) {
  return value === 'jpg' || value === 'webp' ? value : 'png'
}

export function normalizeScale(value) {
  const scale = Number(value)
  return scale === 2 || scale === 3 ? scale : 1
}
