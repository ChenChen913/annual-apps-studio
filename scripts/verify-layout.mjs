/**
 * 预览排版校验脚本。
 *
 * 目的：把「模板 × 画幅」的排版问题变成可复现的检查，而不是靠肉眼一张张看。
 * 对 17 个模板 × 6 种画幅逐个切换，再单独检查名录、榜单、清单、作品三类与热敏小票，检查三件事：
 *   1. 画布内没有条目越过海报边界（此前 9:16 下像素/可爱等模板会被裁切）；
 *   2. 没有重复的渲染错误（ErrorBoundary 的兜底 DOM 不应出现）；
 *   3. 切换过程中浏览器控制台没有 error。
 *
 * 用法：
 *   npm run build && npm run verify:layout
 * 需要本机有 Chrome 或 Edge（脚本直接用系统浏览器，不下载 Playwright 浏览器包）。
 */
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 4178
const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)

const executablePath = CANDIDATES.find((path) => existsSync(path))
if (!executablePath) {
  console.error('找不到 Chrome / Edge，可设置环境变量 CHROME_PATH 指向浏览器可执行文件。')
  process.exit(2)
}

const server = spawn(
  process.execPath,
  [join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(PORT), '--strictPort'],
  { cwd: ROOT, stdio: 'ignore' },
)

function stopChild(child) {
  if (!child || child.exitCode !== null) return
  if (process.platform === 'win32') {
    spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    return
  }
  child.kill('SIGTERM')
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitForServer(url, timeout = 20000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // 还没起来
    }
    await sleep(250)
  }
  throw new Error(`预览服务器未在 ${timeout}ms 内启动`)
}

const problems = []

try {
  await waitForServer(`http://localhost:${PORT}/`)
  const browser = await chromium.launch({ executablePath, headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

  page.on('console', (message) => {
    if (message.type() === 'error') problems.push({ kind: 'console', text: message.text() })
  })
  page.on('pageerror', (error) => problems.push({ kind: 'pageerror', text: error.message }))

  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' })

  if (await page.locator('.stage-zoom').isVisible()) {
    problems.push({ kind: 'layout', text: '桌面端不应显示移动端放大按钮' })
  }

  // 模板卡片在「模板」页签里，先切过去
  await page.click('[data-tab="style"]')
  await sleep(150)

  const templates = await page.$$eval('[data-template-id]', (nodes) =>
    nodes.map((node) => node.getAttribute('data-template-id')),
  )
  const ratios = await page.$$eval('button[data-ratio]', (nodes) =>
    nodes.map((node) => node.getAttribute('data-ratio')),
  )

  if (!templates.length) throw new Error('没有找到模板卡片，选择器可能已失效')
  if (!ratios.length) throw new Error('没有找到画幅按钮，选择器可能已失效')

  const inspect = () =>
    page.evaluate(() => {
      const poster = document.querySelector('.poster')
      if (!poster) return { missing: true }
      const box = poster.getBoundingClientRect()
      const crashed = !!poster.querySelector('.poster-crash')
      const escapees = []
      poster.querySelectorAll('.app, .tm-app, .idx2-cell, .jp-item, .tier-item, .todo-item, .receipt-row, .cover-card, .shelf-book').forEach((node) => {
        const rect = node.getBoundingClientRect()
        if (rect.height === 0 && rect.width === 0) return
        if (rect.bottom > box.bottom + 1 || rect.right > box.right + 1 || rect.left < box.left - 1) {
          escapees.push(node.className)
        }
      })
      return { crashed, escapees: escapees.slice(0, 3), escaped: escapees.length }
    })

  let checked = 0
  for (const ratio of ratios) {
    await page.click(`button[data-ratio="${ratio}"]`)
    await sleep(120)
    for (const template of templates) {
      await page.click(`[data-template-id="${template}"]`)
      await sleep(120)

      const result = await inspect()

      checked += 1
      if (result.missing) problems.push({ kind: 'layout', text: `${template} × ${ratio}: 没有渲染出海报` })
      if (result.crashed) problems.push({ kind: 'layout', text: `${template} × ${ratio}: 触发了错误兜底` })
      if (result.escaped) {
        problems.push({
          kind: 'layout',
          text: `${template} × ${ratio}: ${result.escaped} 个条目越界（${result.escapees.join(', ')}）`,
        })
      }
    }
  }

  // 导出链路：切到 4:5 + 1× + PNG，检查下载到的文件尺寸与画布一致
  await page.click('button[data-ratio="4:5"]')
  await page.selectOption('select[aria-label="导出格式"]', 'png')
  await page.selectOption('select[aria-label="导出倍率"]', '1')
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60000 }),
    page.click('button:has-text("下载 PNG")'),
  ])
  const filePath = await download.path()
  const header = readFileSync(filePath)
  const pngWidth = header.readUInt32BE(16)
  const pngHeight = header.readUInt32BE(20)
  if (pngWidth !== 1600 || pngHeight !== 2000) {
    problems.push({
      kind: 'export',
      text: `4:5 1× 导出尺寸为 ${pngWidth}×${pngHeight}，应为 1600×2000`,
    })
  } else {
    console.log(`导出校验：4:5 1× PNG = ${pngWidth}×${pngHeight}`)
  }

  // 名录是内容类型，不再出现在风格列表里：载入示例后单独按画幅检查一轮
  await page.click('[data-tab="content"]')
  await sleep(150)
  await page.click('.content-type-card[data-content-kind="creators"] button')
  await sleep(900)
  for (const ratio of ratios) {
    await page.click(`button[data-ratio="${ratio}"]`)
    await sleep(150)
    const result = await inspect()
    checked += 1
    if (result.missing) problems.push({ kind: 'layout', text: `index × ${ratio}: 没有渲染出海报` })
    if (result.crashed) problems.push({ kind: 'layout', text: `index × ${ratio}: 触发了错误兜底` })
    if (result.escaped) {
      problems.push({
        kind: 'layout',
        text: `index × ${ratio}: ${result.escaped} 个条目越界（${result.escapees.join(', ')}）`,
      })
    }
  }

  // 榜单：第三种内容类型，使用专用分档版式，再按画幅检查一轮
  await page.click('[data-tab="content"]')
  await sleep(150)
  await page.click('.content-type-card[data-content-kind="tier"] button')
  await sleep(900)
  for (const ratio of ratios) {
    await page.click(`button[data-ratio="${ratio}"]`)
    await sleep(150)
    const result = await inspect()
    const bands = await page.$$eval('.tier-band', (nodes) => nodes.length)
    checked += 1
    if (result.missing) problems.push({ kind: 'layout', text: `tier × ${ratio}: 没有渲染出海报` })
    if (result.crashed) problems.push({ kind: 'layout', text: `tier × ${ratio}: 触发了错误兜底` })
    if (bands !== 4) problems.push({ kind: 'layout', text: `tier × ${ratio}: 档位数为 ${bands}，应为 4` })
    if (result.escaped) {
      problems.push({
        kind: 'layout',
        text: `tier × ${ratio}: ${result.escaped} 个条目越界（${result.escapees.join(', ')}）`,
      })
    }
  }

  // 清单：第四种内容类型，默认待办便签，检查勾选框与各画幅
  await page.click('[data-tab="content"]')
  await sleep(150)
  await page.click('.content-type-card[data-content-kind="list"] button')
  await sleep(900)
  for (const ratio of ratios) {
    await page.click(`button[data-ratio="${ratio}"]`)
    await sleep(150)
    const result = await inspect()
    const boxes = await page.$$eval('.todo-box', (nodes) => nodes.length)
    checked += 1
    if (result.missing) problems.push({ kind: 'layout', text: `list × ${ratio}: 没有渲染出海报` })
    if (result.crashed) problems.push({ kind: 'layout', text: `list × ${ratio}: 触发了错误兜底` })
    if (boxes !== 8) problems.push({ kind: 'layout', text: `list × ${ratio}: 勾选框为 ${boxes}，应为 8` })
    if (result.escaped) {
      problems.push({
        kind: 'layout',
        text: `list × ${ratio}: ${result.escaped} 个条目越界（${result.escapees.join(', ')}）`,
      })
    }
  }

  // 热敏小票：同一份清单换风格，检查纸卷排版与撕裂边
  await page.click('[data-tab="style"]')
  await sleep(200)
  await page.click('[data-template-id="receipt"]')
  await sleep(600)
  for (const ratio of ratios) {
    await page.click(`button[data-ratio="${ratio}"]`)
    await sleep(150)
    const result = await inspect()
    checked += 1
    if (result.missing) problems.push({ kind: 'layout', text: `receipt × ${ratio}: 没有渲染出海报` })
    if (result.crashed) problems.push({ kind: 'layout', text: `receipt × ${ratio}: 触发了错误兜底` })
    if (result.escaped) {
      problems.push({
        kind: 'layout',
        text: `receipt × ${ratio}: ${result.escaped} 个条目越界（${result.escapees.join(', ')}）`,
      })
    }
  }

  // 作品类：片单 / 书单 / 音乐，各载入一次示例，检查封面格与书脊是否越界
  for (const [kind, selector, expected, label] of [
    ['films', '.cover-card', 12, '片单'],
    ['books', '.shelf-book', 30, '书单'],
    ['music', '.cover-card', 12, '音乐'],
  ]) {
    await page.click('[data-tab="content"]')
    await sleep(150)
    await page.click(`.content-type-card[data-content-kind="${kind}"] button`)
    await sleep(900)
    for (const ratio of ratios) {
      await page.click(`button[data-ratio="${ratio}"]`)
      await sleep(150)
      const result = await inspect()
      const count = await page.$$eval(selector, (nodes) => nodes.length)
      checked += 1
      if (result.missing) problems.push({ kind: 'layout', text: `${kind} × ${ratio}: 没有渲染出海报` })
      if (result.crashed) problems.push({ kind: 'layout', text: `${kind} × ${ratio}: 触发了错误兜底` })
      if (count !== expected) {
        problems.push({ kind: 'layout', text: `${kind} × ${ratio}: ${label}条目为 ${count}，应为 ${expected}` })
      }
      if (result.escaped) {
        problems.push({
          kind: 'layout',
          text: `${kind} × ${ratio}: ${result.escaped} 个条目越界（${result.escapees.join(', ')}）`,
        })
      }
    }
  }

  // 移动端预览：390px 下放大到 2× 后应可滚动查看，且不能撑出横向页面。
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  mobile.on('console', (message) => {
    if (message.type() === 'error') problems.push({ kind: 'console', text: `mobile: ${message.text()}` })
  })
  mobile.on('pageerror', (error) => problems.push({ kind: 'pageerror', text: `mobile: ${error.message}` }))
  await mobile.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' })
  await mobile.waitForSelector('nav[aria-label="编辑面板"]')
  await mobile.click('button[data-ratio="4:5"]')
  await sleep(400)

  const measurePreview = (target) =>
    target.evaluate(() => {
      const frame = document.querySelector('.preview-frame')?.getBoundingClientRect()
      const area = document.querySelector('.preview-area')
      if (!frame || !area) return null
      return {
        width: frame.width,
        scrollWidth: area.scrollWidth,
        clientWidth: area.clientWidth,
        scrollHeight: area.scrollHeight,
        clientHeight: area.clientHeight,
      }
    })

  const beforeZoom = await measurePreview(mobile)
  const zoomButton = mobile.getByRole('button', { name: '放大预览，便于精细查看和拖动' })
  if (!(await zoomButton.isVisible())) {
    problems.push({ kind: 'mobile', text: '390px 下没有显示放大预览按钮' })
  } else {
    await zoomButton.click()
    await sleep(300)
    const afterZoom = await measurePreview(mobile)
    if (!beforeZoom || !afterZoom) {
      problems.push({ kind: 'mobile', text: '移动端预览节点缺失' })
    } else {
      const scale = afterZoom.width / beforeZoom.width
      if (scale < 1.8 || scale > 2.2) {
        problems.push({ kind: 'mobile', text: `移动端放大比例为 ${scale.toFixed(2)}×，应为 2×` })
      }
      if (afterZoom.scrollHeight <= afterZoom.clientHeight) {
        problems.push({ kind: 'mobile', text: '移动端放大后纵向不可滚动' })
      }
      const pageOverflow = await mobile.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      )
      if (pageOverflow) problems.push({ kind: 'mobile', text: '移动端放大后出现横向页面溢出' })
      await mobile.getByRole('button', { name: '恢复适应窗口预览' }).click()
      await sleep(250)
      const restored = await measurePreview(mobile)
      if (restored && Math.abs(restored.width - beforeZoom.width) > 4) {
        problems.push({ kind: 'mobile', text: '移动端恢复适应窗口后宽度未还原' })
      }
    }
  }
  await mobile.close()
  console.log('移动端预览放大 2× 校验通过')

  await browser.close()
  console.log(`已检查 ${checked} 个「模板 × 画幅」组合`)
} finally {
  stopChild(server)
}

if (problems.length) {
  console.error(`\n发现 ${problems.length} 个问题：`)
  for (const problem of problems.slice(0, 40)) console.error(`- [${problem.kind}] ${problem.text}`)
  process.exit(1)
}

console.log('排版校验通过：没有越界、没有渲染崩溃、控制台无报错。')
