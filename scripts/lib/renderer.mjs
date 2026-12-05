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

class RenderTimeoutError extends Error {
  constructor(timeoutMs) {
    super(`渲染超时（${timeoutMs}ms）`)
    this.name = 'RenderTimeoutError'
    this.code = 'RENDER_TIMEOUT'
  }
}

function normalizeTimeout(value, fallback) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

/**
 * 启动页面并返回渲染器。一次启动可以连续渲染多张，避免每个请求都开浏览器。
 *
 * 渲染超时或页面崩溃后会重建 browser/context/page，再把错误抛给调用方。
 * 当前请求不会自动重试（避免同一个大任务连续超时两次），但下一张可以继续。
 */
export async function startRenderer({
  vitePort = Number(process.env.AI_VITE_PORT || 4180),
  renderTimeoutMs = Number(process.env.AI_RENDER_TIMEOUT_MS || 60_000),
} = {}) {
  const vite = await startVite(vitePort)
  const executablePath = findBrowser()
  const defaultTimeoutMs = normalizeTimeout(renderTimeoutMs, 60_000)
  let browser
  let page
  let schema
  let consoleErrors = []
  let crashedPage
  let closed = false

  function sessionAlive() {
    return Boolean(
      browser?.isConnected() && page && !page.isClosed() && page !== crashedPage,
    )
  }

  async function createSession() {
    const nextBrowser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--disable-gpu', '--hide-scrollbars'],
    })
    try {
      const nextContext = await nextBrowser.newContext({
        viewport: { width: 1600, height: 1000 },
        deviceScaleFactor: 1,
        locale: 'zh-CN',
      })
      const nextPage = await nextContext.newPage()
      const nextErrors = []
      nextPage.on('console', (message) => {
        if (message.type() === 'error') nextErrors.push(message.text())
      })
      nextPage.on('pageerror', (error) => nextErrors.push(error.message))
      nextPage.on('crash', () => {
        crashedPage = nextPage
        nextErrors.push('页面崩溃')
      })

      await nextPage.goto(`http://${HOST}:${vitePort}/?ai=1`, {
        waitUntil: 'domcontentloaded',
        timeout: 30_000,
      })
      await nextPage.waitForFunction(() => Boolean(window.__annualAI?.ready), undefined, {
        timeout: 30_000,
      })
      const nextSchema = await nextPage.evaluate(() => window.__annualAI.schema())

      browser = nextBrowser
      page = nextPage
      crashedPage = undefined
      schema = nextSchema
      consoleErrors = nextErrors
    } catch (error) {
      await nextBrowser.close().catch(() => {})
      throw error
    }
  }

  async function closeSession() {
    const current = browser
    browser = undefined
    page = undefined
    schema = undefined
    consoleErrors = []
    if (!current) return

    // 页面挂起时 browser.close() 可能很慢；超时后不再阻塞下一个请求。
    const closing = current.close().catch(() => {})
    try {
      await Promise.race([closing, sleep(5000)])
    } catch {
      // 已经超时，旧进程交给操作系统回收。
    }
  }

  async function restartSession(reason) {
    console.warn(`[renderer] ${reason}，重建浏览器`)
    await closeSession()
    if (closed) return
    await createSession()
  }

  async function ensureSession() {
    if (closed) throw new Error('渲染器已关闭')
    if (!sessionAlive()) {
      await restartSession('渲染器页面不可用')
    }
  }

  try {
    await createSession()
  } catch (error) {
    await closeSession()
    stopChild(vite)
    throw error
  }

  return {
    get schema() {
      return schema
    },

    async render(brief, options = {}) {
      if (closed) throw new Error('渲染器已关闭')
      await ensureSession()

      const { timeoutMs: timeoutOverride, ...nextOptions } = options
      const timeoutMs = normalizeTimeout(timeoutOverride, defaultTimeoutMs)
      const activePage = page
      const activeErrors = consoleErrors
      const errorStart = activeErrors.length
      const evaluation = activePage.evaluate(
        async ({ nextBrief, nextOptions: renderOptions }) =>
          window.__annualAI.render(nextBrief, renderOptions),
        { nextBrief: brief, nextOptions },
      )
      // 超时后 evaluation 才 reject 时，避免产生未处理的 Promise rejection。
      evaluation.catch(() => {})

      let timer
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new RenderTimeoutError(timeoutMs)), timeoutMs)
      })

      try {
        const result = await Promise.race([evaluation, timeout])
        // 只返回本次渲染产生的控制台错误。旧实现直接 slice(-8)，
        // 上一张图的报错会污染下一张图的诊断，Agent 很难判断真正原因。
        return { ...result, consoleErrors: activeErrors.slice(errorStart).slice(-8) }
      } catch (error) {
        if (closed) throw error
        const timedOut = error instanceof RenderTimeoutError
        if (timedOut || !sessionAlive()) {
          try {
            await restartSession(timedOut ? `渲染超时（${timeoutMs}ms）` : '页面已关闭')
          } catch (restartError) {
            const wrapped = new Error(
              `${timedOut ? `渲染超时（${timeoutMs}ms）` : '页面已关闭'}，浏览器重建失败：${
                restartError instanceof Error ? restartError.message : String(restartError)
              }`,
              { cause: restartError },
            )
            wrapped.code = timedOut ? 'RENDER_TIMEOUT' : 'RENDER_REBUILD_FAILED'
            throw wrapped
          }
        }
        throw error
      } finally {
        clearTimeout(timer)
      }
    },

    async close() {
      closed = true
      await closeSession()
      stopChild(vite)
    },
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
