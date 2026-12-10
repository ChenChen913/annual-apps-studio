/**
 * 视觉回归：用固定视口与固定数据渲染生产构建，逐张对比基线截图。
 *
 * 用法：
 *   npm run build && npm run verify:visual
 *   npm run verify:visual -- --update   # 重新生成基线（需要人工审查）
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import { chromium } from 'playwright-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const baselineDir = join(root, 'tests', 'visual', 'baseline')
const outputDir = join(root, 'test-results', 'visual')
const currentDir = join(outputDir, 'current')
const diffDir = join(outputDir, 'diff')
const update = process.argv.includes('--update')
const port = 5190
const baseUrl = `http://127.0.0.1:${port}/`
const maxDiffRatio = 0.01
const pixelThreshold = 0.12

const chromeCandidates = [
  process.env.CHROME_PATH,
  join(process.env.ProgramFiles || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'Google', 'Chrome', 'Application', 'chrome.exe'),
  join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)

const executablePath = chromeCandidates.find((candidate) => existsSync(candidate))
if (!executablePath) throw new Error('没有找到 Chrome；可通过 CHROME_PATH 指定可执行文件')
if (!existsSync(join(root, 'dist', 'index.html'))) throw new Error('缺少 dist，请先运行 npm run build')

let server
let browser
const failures = []

try {
  await rm(currentDir, { recursive: true, force: true })
  await rm(diffDir, { recursive: true, force: true })
  await mkdir(currentDir, { recursive: true })
  await mkdir(diffDir, { recursive: true })
  if (update) await mkdir(baselineDir, { recursive: true })

  server = spawn(process.execPath, [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const serverLog = []
  server.stdout.on('data', (chunk) => serverLog.push(String(chunk)))
  server.stderr.on('data', (chunk) => serverLog.push(String(chunk)))
  await waitForServer(`${baseUrl}`, 20_000, serverLog)

  browser = await chromium.launch({ executablePath, headless: true })

  await captureDesktop()
  await captureTablet()
  await captureMobile()

  await compareAll()
} finally {
  await browser?.close()
  server?.kill()
}

if (failures.length) {
  console.error(`\n视觉回归失败 ${failures.length} 项：`)
  for (const failure of failures) console.error(`- ${failure}`)
  process.exitCode = 1
} else {
  console.log(`\n视觉回归通过：${(await readdir(join(currentDir))).filter((name) => name.endsWith('.png')).length} 张截图`)
}

async function captureDesktop() {
  const page = await newPage({ width: 1440, height: 1000 })
  await openApp(page)
  await shot(page, 'desktop-1440-content')

  await clickTab(page, 'style')
  await waitForThumbs(page)
  await shot(page, 'desktop-1440-style')

  await clickTab(page, 'background')
  await shot(page, 'desktop-1440-background')

  await clickTab(page, 'project')
  await shot(page, 'desktop-1440-project')

  await clickTab(page, 'content')
  await page.click('.stage-expand')
  await page.waitForSelector('.fullscreen-preview')
  await page.waitForTimeout(250)
  await shot(page, 'desktop-1440-fullscreen')
  await page.keyboard.press('Escape')
  await page.close()

  const small = await newPage({ width: 1024, height: 800 })
  await openApp(small)
  await shot(small, 'desktop-1024-content')
  await small.close()
}

async function captureTablet() {
  const page = await newPage({ width: 768, height: 1024 })
  await openApp(page)
  await shot(page, 'tablet-768-content')
  await page.close()
}

async function captureMobile() {
  const page = await newPage({ width: 390, height: 844 })
  await openApp(page)
  await shot(page, 'mobile-390-content')

  await clickTab(page, 'style')
  await page.evaluate(() => {
    const panel = document.querySelector('.studio-panel')
    if (panel) window.scrollTo(0, Math.max(0, panel.getBoundingClientRect().top + window.scrollY - 8))
  })
  await waitForThumbs(page)
  await page.waitForTimeout(150)
  await shot(page, 'mobile-390-style')

  await clickTab(page, 'content')
  await page.locator('button[aria-label^="替换 "]').first().click()
  await page.waitForSelector('.icon-modal')
  await page.waitForTimeout(200)
  await shot(page, 'mobile-390-modal')
  await page.close()
}

async function newPage(viewport) {
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: 1,
    colorScheme: 'light',
    reducedMotion: 'reduce',
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    serviceWorkers: 'block',
  })
  page.on('pageerror', (error) => failures.push(`页面异常：${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(`控制台错误：${message.text()}`)
  })
  return page
}

async function openApp(page) {
  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.addStyleTag({
    content: `
      *, *::before, *::after { scrollbar-width: none !important; }
      *::-webkit-scrollbar { width: 0 !important; height: 0 !important; }
    `,
  })
  await page.evaluate(async () => {
    await document.fonts.ready
    const images = [...document.images].filter((image) => image.loading !== 'lazy')
    await Promise.all(
      images.map((image) =>
        image.complete
          ? undefined
          : new Promise((resolveImage) => {
              image.addEventListener('load', resolveImage, { once: true })
              image.addEventListener('error', resolveImage, { once: true })
            }),
      ),
    )
  })
  await page.waitForTimeout(400)
}

async function clickTab(page, id) {
  await page.click(`[data-tab="${id}"]`)
  await page.waitForFunction(
    (tabId) => document.querySelector(`[data-tab="${tabId}"]`)?.getAttribute('aria-selected') === 'true',
    id,
  )
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(120)
}

async function waitForThumbs(page) {
  // 缩略图是进视口后分批挂载的（并发上限 4）：等视口内全部挂上再截图，
  // 否则截图会拍到不同批次的 Aa 占位，产生随机差异。预备区（rootMargin）不算，
  // 因为面板自身的滚动容器会裁掉视口外的部分，IO 不会为它们触发。
  await page.waitForFunction(
    () => {
      const thumbs = [...document.querySelectorAll('.template-thumb')]
      return thumbs
        .filter((node) => {
          const rect = node.getBoundingClientRect()
          return rect.top < window.innerHeight && rect.bottom > 0
        })
        .every((node) => node.querySelector('.template-thumb-stage'))
    },
    undefined,
    { timeout: 8000 },
  )
}

async function shot(page, name) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  if (overflow) failures.push(`${name}: 页面出现横向溢出`)
  const file = join(currentDir, `${name}.png`)
  await page.screenshot({ path: file, animations: 'disabled', caret: 'hide' })
  if (update) {
    await copyFile(file, join(baselineDir, `${name}.png`))
    console.log(`基线更新 ${name}`)
  }
}

async function compareAll() {
  if (update) return
  const baselineFiles = existsSync(baselineDir)
    ? (await readdir(baselineDir)).filter((name) => name.endsWith('.png')).sort()
    : []
  if (!baselineFiles.length) {
    failures.push('没有视觉基线；先运行 npm run verify:visual -- --update 并提交 tests/visual/baseline')
    return
  }

  for (const name of baselineFiles) {
    const baselinePath = join(baselineDir, name)
    const currentPath = join(currentDir, name)
    if (!existsSync(currentPath)) {
      failures.push(`${name}: 缺少当前截图`)
      continue
    }
    const [baselineBuffer, currentBuffer] = await Promise.all([readFile(baselinePath), readFile(currentPath)])
    const baseline = PNG.sync.read(baselineBuffer)
    const current = PNG.sync.read(currentBuffer)
    if (baseline.width !== current.width || baseline.height !== current.height) {
      failures.push(`${name}: 尺寸 ${current.width}×${current.height}，基线 ${baseline.width}×${baseline.height}`)
      continue
    }

    const diff = new PNG({ width: baseline.width, height: baseline.height })
    const changed = pixelmatch(baseline.data, current.data, diff.data, baseline.width, baseline.height, {
      threshold: pixelThreshold,
      includeAA: false,
      diffColor: [211, 47, 47],
    })
    const ratio = changed / (baseline.width * baseline.height)
    if (changed > 0) await writeFile(join(diffDir, name), PNG.sync.write(diff))

    if (ratio > maxDiffRatio) {
      failures.push(`${name}: ${(ratio * 100).toFixed(2)}% 像素不同，上限 ${(maxDiffRatio * 100).toFixed(1)}%`)
    } else if (changed > 0) {
      console.log(`视觉回归 ${name}: ${(ratio * 100).toFixed(2)}% 像素差异（在容差内）`)
    } else {
      console.log(`视觉回归 ${name}: 无差异`)
    }
  }

  const report = {
    createdAt: new Date().toISOString(),
    maxDiffRatio,
    pixelThreshold,
    failures,
  }
  await writeFile(join(outputDir, 'report.json'), JSON.stringify(report, null, 2))
}

async function waitForServer(url, timeout, logs) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      /* 继续等待 */
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 200))
  }
  throw new Error(`预览服务没有启动：${logs.join('').slice(-1200)}`)
}
