/**
 * 高风险路径回归校验。
 *
 * 这四个场景都曾造成真实的数据覆盖、编辑器崩溃或离线不可用：
 *   1. `?ai=1` 渲染页不能读写编辑器存档；
 *   2. IndexedDB 读取失败后不能把默认文档写回；
 *   3. 缺 `kind` 的旧草稿不能让项目面板进入错误页；
 *   4. 首次安装 Service Worker 后，断网刷新仍能进入编辑器。
 *
 * 与 `verify:layout` 一样，直接使用生产构建和系统 Chrome/Edge，不下载
 * Playwright 浏览器包。CI 里先 `npm run build`，再执行本脚本。
 *
 * 用法：
 *   npm run build && npm run verify:risk
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import { chromium } from 'playwright-core'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.VERIFY_RISK_PORT || 4199)
const HOST = '127.0.0.1'
const BASE = `http://${HOST}:${PORT}/`
const DOC_KEY = 'annual-apps-studio-v2'
const DRAFT_KEY = 'annual-apps-drafts-v1'

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms))
const results = []

function assert(condition, message) {
  if (!condition) throw new Error(message)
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
  return [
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
  ].filter(Boolean)
}

function findBrowser() {
  const found = browserCandidates().find((candidate) => existsSync(candidate))
  if (!found) {
    throw new Error('找不到 Chrome / Edge，可设置 CHROME_PATH 指向浏览器可执行文件。')
  }
  return found
}

async function startPreview() {
  const viteBin = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
  if (!existsSync(join(ROOT, 'dist', 'index.html'))) {
    throw new Error('找不到 dist/index.html，请先执行 npm run build。')
  }
  if (!existsSync(viteBin)) {
    throw new Error('未找到 vite，请先执行 npm install。')
  }

  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', HOST, '--port', String(PORT), '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let logs = ''
  const collect = (chunk) => {
    logs = (logs + chunk.toString()).slice(-4000)
  }
  child.stdout.on('data', collect)
  child.stderr.on('data', collect)

  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`vite preview 启动失败（端口 ${PORT} 可能被占用）：\n${logs}`)
    }
    try {
      const response = await fetch(BASE)
      if (response.ok) return child
    } catch {
      // 还没监听，继续等。
    }
    await sleep(250)
  }

  stopChild(child)
  throw new Error(`等待 vite preview 超时：\n${logs}`)
}

/**
 * 等到 IndexedDB 里真的出现指定标题，而不是只看输入框。
 * 这样验证的是持久化结果，不会因为保存节流还没落盘而产生假阳性。
 */
async function waitForStoredTitle(page, title) {
  await page.waitForFunction(
    async ({ key, expected }) => {
      const value = await new Promise((resolveValue, rejectValue) => {
        const request = indexedDB.open('keyval-store')
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains('keyval')) {
            request.result.createObjectStore('keyval')
          }
        }
        request.onerror = () => rejectValue(request.error)
        request.onsuccess = () => {
          const db = request.result
          if (!db.objectStoreNames.contains('keyval')) {
            resolveValue(null)
            return
          }
          const transaction = db.transaction('keyval', 'readonly')
          const get = transaction.objectStore('keyval').get(key)
          const finish = (value) => {
            db.close()
            resolveValue(value)
          }
          get.onsuccess = () => finish(get.result)
          get.onerror = () => {
            db.close()
            rejectValue(get.error)
          }
        }
      })
      if (typeof value !== 'string') return false
      try {
        return JSON.parse(value)?.state?.doc?.title === expected
      } catch {
        return false
      }
    },
    { key: DOC_KEY, expected: title },
    { timeout: 15_000 },
  )
}

async function newPage(context, label, errors) {
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(`${label}: ${error.message}`))
  return page
}

async function gotoEditor(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.text-input', { timeout: 15_000 })
}

async function check(name, fn) {
  process.stdout.write(`- ${name} ... `)
  try {
    await fn()
    results.push({ name, ok: true })
    console.log('PASS')
  } catch (error) {
    results.push({ name, ok: false, error })
    console.log('FAIL')
    console.error(String(error?.stack || error))
  }
}

async function checkAiIsolation(browser) {
  const context = await browser.newContext({ viewport: { width: 1512, height: 950 } })
  const errors = []
  try {
    const editor = await newPage(context, 'editor', errors)
    await gotoEditor(editor)
    await editor.locator('.text-input').first().fill('USER_DOC_SENTINEL')
    await waitForStoredTitle(editor, 'USER_DOC_SENTINEL')

    const ai = await newPage(context, 'ai', errors)
    await ai.goto(`${BASE}?ai=1`, { waitUntil: 'domcontentloaded' })
    await ai.waitForFunction(() => Boolean(window.__annualAI?.ready), undefined, {
      timeout: 30_000,
    })
    const rendered = await ai.evaluate(async () => {
      const result = await window.__annualAI.render(
        {
          kind: 'books',
          title: 'AI_OVERWRITE_SENTINEL',
          groups: [{ name: '测试', items: [{ name: '一本书', subtitle: '作者' }] }],
        },
        { format: 'png', scale: 1 },
      )
      return { title: result.doc?.title, kind: result.doc?.kind, width: result.width }
    })
    assert(rendered.title === 'AI_OVERWRITE_SENTINEL', 'AI 渲染结果没有使用 brief 标题')
    assert(rendered.kind === 'books', `AI 渲染内容类型错误：${rendered.kind}`)
    assert(rendered.width > 0, 'AI 渲染没有返回有效宽度')

    await ai.close()
    await editor.reload({ waitUntil: 'domcontentloaded' })
    await editor.waitForSelector('.text-input', { timeout: 15_000 })
    const title = await editor.locator('.text-input').first().inputValue()
    assert(title === 'USER_DOC_SENTINEL', `AI 渲染覆盖了编辑器存档：${title}`)
    assert(errors.length === 0, `页面错误：${errors.join('；')}`)
  } finally {
    await context.close()
  }
}

async function checkIdbReadFailure(browser) {
  const context = await browser.newContext({ viewport: { width: 1512, height: 950 } })
  const errors = []
  try {
    const normal = await newPage(context, 'normal', errors)
    await gotoEditor(normal)
    await normal.locator('.text-input').first().fill('USER_DOC_SENTINEL')
    await waitForStoredTitle(normal, 'USER_DOC_SENTINEL')
    await normal.close()

    const broken = await newPage(context, 'broken', errors)
    await broken.addInitScript(() => {
      const originalGet = IDBObjectStore.prototype.get
      IDBObjectStore.prototype.get = function patchedGet(...args) {
        if (this.name === 'keyval') {
          throw new DOMException('simulated IndexedDB read failure', 'UnknownError')
        }
        return originalGet.apply(this, args)
      }
    })
    await gotoEditor(broken)
    const alertText = await broken.locator('[role="alert"]').first().innerText()
    assert(alertText.includes('本地存档读取失败'), `没有显示读取失败提示：${alertText}`)
    await broken.locator('.text-input').first().fill('OVERWRITE_FROM_BROKEN_READ')
    await sleep(1000)
    const header = await broken.locator('header.topbar').innerText()
    assert(header.includes('本地读取失败，已暂停保存'), '读取失败后没有进入暂停保存状态')
    await broken.close()

    const after = await newPage(context, 'after', errors)
    await gotoEditor(after)
    const title = await after.locator('.text-input').first().inputValue()
    assert(title === 'USER_DOC_SENTINEL', `读失败页面覆盖了原存档：${title}`)
    assert(errors.length === 0, `页面错误：${errors.join('；')}`)
  } finally {
    await context.close()
  }
}

async function checkOldDraft(browser) {
  const context = await browser.newContext({ viewport: { width: 1512, height: 950 } })
  const errors = []
  try {
    const page = await newPage(context, 'draft', errors)
    await gotoEditor(page)
    await page.evaluate(async ({ key }) => {
      const seed = {
        state: {
          drafts: [
            {
              id: 'draft-old',
              name: '旧版本草稿',
              savedAt: Date.now() - 86_400_000,
              doc: {
                title: '旧草稿标题',
                ratio: '16:9',
                templateId: 'editorial',
                exportFormat: 'png',
                exportScale: 1,
                categories: [{ id: 'c1', name: '旧分组', apps: [] }],
              },
            },
          ],
        },
        version: 0,
      }
      await new Promise((resolveValue, rejectValue) => {
        const request = indexedDB.open('keyval-store')
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains('keyval')) {
            request.result.createObjectStore('keyval')
          }
        }
        request.onerror = () => rejectValue(request.error)
        request.onsuccess = () => {
          const transaction = request.result.transaction('keyval', 'readwrite')
          transaction.objectStore('keyval').put(JSON.stringify(seed), key)
          transaction.oncomplete = () => resolveValue()
          transaction.onerror = () => rejectValue(transaction.error)
        }
      })
    }, { key: DRAFT_KEY })

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.text-input', { timeout: 15_000 })
    await page.click('[data-tab="project"]')
    await page.waitForSelector('.draft-row', { timeout: 10_000 })
    assert((await page.locator('.fatal-screen').count()) === 0, '旧草稿触发了错误兜底页')
    const row = await page.locator('.draft-row').first().innerText()
    assert(row.includes('旧版本草稿'), `旧草稿没有显示：${row}`)

    await page.locator('.draft-load').first().click()
    await page.getByRole('button', { name: '载入草稿', exact: true }).click()
    await page.click('[data-tab="content"]')
    await page.waitForSelector('.text-input', { timeout: 10_000 })
    const title = await page.locator('.text-input').first().inputValue()
    assert(title === '旧草稿标题', `旧草稿载入后标题错误：${title}`)
    assert(errors.length === 0, `页面错误：${errors.join('；')}`)
  } finally {
    await context.close()
  }
}

async function checkPwaOffline(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const errors = []
  try {
    const page = await newPage(context, 'pwa', errors)
    await gotoEditor(page)
    const sw = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      return {
        active: Boolean(registration.active),
        controller: Boolean(navigator.serviceWorker.controller),
      }
    })
    assert(sw.active, 'Service Worker 没有进入 active 状态')
    if (!sw.controller) {
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, {
        timeout: 15_000,
      })
    }
    assert(
      Boolean(await page.evaluate(() => navigator.serviceWorker.controller)),
      'Service Worker 首次安装后没有接管页面',
    )

    // 等缓存写入稳定；此时不能在线刷新，否则会掩盖「首次安装未缓存入口页」的缺陷。
    await sleep(500)
    await context.setOffline(true)
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 })
    await page.waitForSelector('.text-input', { timeout: 15_000 })
    assert(errors.length === 0, `离线页面错误：${errors.join('；')}`)
  } finally {
    await context.setOffline(false).catch(() => {})
    await context.close()
  }
}

let server
let browser
try {
  server = await startPreview()
  const executablePath = findBrowser()
  browser = await chromium.launch({
    executablePath,
    headless: true,
    args: process.platform === 'linux' ? ['--no-sandbox'] : [],
  })

  await check('AI 渲染不覆盖编辑器存档', () => checkAiIsolation(browser))
  await check('IndexedDB 读失败不覆盖原存档', () => checkIdbReadFailure(browser))
  await check('旧草稿安全迁移并可载入', () => checkOldDraft(browser))
  await check('PWA 首次安装后离线刷新', () => checkPwaOffline(browser))
} catch (error) {
  results.push({ name: '启动校验环境', ok: false, error })
  console.error(String(error?.stack || error))
} finally {
  if (browser) await browser.close().catch(() => {})
  stopChild(server)
}

const failed = results.filter((result) => !result.ok)
console.log(`\n高风险回归：${results.length - failed.length}/${results.length} 通过`)
if (failed.length) {
  console.error('失败项：')
  for (const result of failed) console.error(`- ${result.name}: ${result.error?.message || result.error}`)
  process.exitCode = 1
}
