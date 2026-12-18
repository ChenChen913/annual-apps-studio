/**
 * 可访问性回归：面板 tab 语义 / 键盘切换 / aria-pressed / 模态焦点陷阱 / 对比度。
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const port = 5191
const baseUrl = `http://127.0.0.1:${port}/`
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

const failures = []
let checks = 0
const check = (condition, message) => {
  checks += 1
  if (!condition) failures.push(message)
}

const server = spawn(process.execPath, [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  cwd: root,
  stdio: ['ignore', 'pipe', 'pipe'],
})
const serverLog = []
server.stdout.on('data', (chunk) => serverLog.push(String(chunk)))
server.stderr.on('data', (chunk) => serverLog.push(String(chunk)))

let browser
try {
  await waitForServer(baseUrl, 20_000, serverLog)
  browser = await chromium.launch({ executablePath, headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block', reducedMotion: 'reduce' })
  page.on('pageerror', (error) => failures.push(`页面异常：${error.message}`))
  await page.goto(baseUrl, { waitUntil: 'networkidle' })

  const tabs = await page.evaluate(() =>
    [...document.querySelectorAll('.panel-tabs [role="tab"]')].map((el) => ({
      text: el.textContent?.trim(),
      selected: el.getAttribute('aria-selected'),
      tabIndex: el.getAttribute('tabindex'),
      controls: el.getAttribute('aria-controls'),
    })),
  )
  check(tabs.length === 4, `面板 tab 数量应为 4，实际 ${tabs.length}`)
  check(tabs.every((tab) => tab.selected !== null), '每个面板 tab 都应有 aria-selected')
  check(tabs.filter((tab) => tab.controls).length === 1, '只有当前面板 tab 应指向存在的 tabpanel')
  check(tabs.filter((tab) => tab.selected === 'true').length === 1, '应只有一个面板 tab 被选中')
  check(tabs.filter((tab) => tab.tabIndex === '0').length === 1, '面板 tab 应使用 roving tabindex')

  await page.locator('.panel-tabs [role="tab"]').first().focus()
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(100)
  const arrow = await page.evaluate(() => ({
    active: document.activeElement?.textContent?.trim(),
    selected: document.querySelector('.panel-tabs [aria-selected="true"]')?.textContent?.trim(),
    panel: document.querySelector('[role="tabpanel"]')?.id,
  }))
  check(arrow.active === '风格' && arrow.selected === '风格' && arrow.panel === 'panel-style', '右方向键应切到「风格」并移动焦点')
  await page.keyboard.press('End')
  await page.waitForTimeout(100)
  const end = await page.evaluate(() => document.querySelector('[role="tabpanel"]')?.id)
  check(end === 'panel-project', 'End 键应切到最后一个面板')

  const ratioPressed = await page.evaluate(() =>
    [...document.querySelectorAll('.ratio-switch [data-ratio]')].map((el) => el.getAttribute('aria-pressed')),
  )
  check(ratioPressed.length === 6 && ratioPressed.every((value) => value === 'true' || value === 'false'), '画幅按钮应全部带 aria-pressed')

  await page.click('[data-tab="style"]')
  await page.waitForTimeout(200)
  const styleCards = await page.evaluate(() =>
    [...document.querySelectorAll('.template-grid .template-select')].map((el) => ({
      label: el.getAttribute('aria-label') ?? '',
      thumbHidden: el.querySelector('.template-thumb')?.getAttribute('aria-hidden') === 'true',
    })),
  )
  // 面板按内容类型过滤（默认 apps 类），17 套里只显示 16 张，这里只保证「卡片都在」而不是固定 17
  check(styleCards.length >= 14, `风格卡片数量异常，实际 ${styleCards.length}`)
  check(styleCards.every((card) => card.thumbHidden), '风格卡片缩略图应 aria-hidden（否则读屏会念出整张海报）')
  check(
    styleCards.every((card) => /风格/.test(card.label) && /(适配|需微调)/.test(card.label)),
    `风格卡片 aria-label 应包含风格名与适配状态，缺失：${styleCards
      .filter((card) => !/风格/.test(card.label) || !/(适配|需微调)/.test(card.label))
      .map((card) => card.label || '(空)')
      .join(' / ')}`,
  )

  await page.click('[data-tab="background"]')
  await page.waitForTimeout(150)
  const bgPressed = await page.evaluate(() =>
    [...document.querySelectorAll('.bg-card')].every((el) => el.hasAttribute('aria-pressed')),
  )
  check(bgPressed, '背景卡片应带 aria-pressed')

  const strip = page.locator('.style-strip')
  const film = strip.locator('.strip-option').filter({ hasText: '电影' })
  await film.focus()
  await page.keyboard.press('Enter')
  check((await film.getAttribute('aria-pressed')) === 'true', '键盘选择风格后，速选栏应同步选中')
  const chosen = page.locator('.bg-card[aria-pressed="true"]')
  check((await chosen.innerText()).includes('暮色归帆'), '电影风格自动搭配暮色归帆')
  await page.locator('.bg-card').filter({ hasText: '杉林入暮' }).click()
  await page.waitForSelector('.bg-card[aria-pressed="true"]:has-text("杉林入暮")')
  await strip.locator('.strip-option').filter({ hasText: '像素' }).click()
  check((await chosen.innerText()).includes('杉林入暮'), '手选背景后切换风格应保留')
  await page.click('[data-tab="style"]')
  await page.getByRole('checkbox', { name: '自动搭配' }).check()
  await page.click('[data-tab="background"]')
  check((await chosen.innerText()).includes('月下小町'), '重新开启自动搭配后背景应同步')
  await page.click('.stage-expand')
  await page.waitForSelector('.fullscreen-preview')
  check(await page.evaluate(() => document.querySelector('.fullscreen-preview')?.contains(document.activeElement)), '全屏预览打开后焦点应进入对话框')
  for (let index = 0; index < 5; index += 1) await page.keyboard.press('Tab')
  check(await page.evaluate(() => document.querySelector('.fullscreen-preview')?.contains(document.activeElement)), '全屏预览 Tab 焦点应被限制在对话框内')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(100)
  check(await page.evaluate(() => document.activeElement?.classList.contains('stage-expand')), '关闭全屏后焦点应回到触发的按钮')

  await page.click('[data-tab="content"]')
  await page.locator('button[aria-label^="替换 "]').first().click()
  await page.waitForSelector('.icon-modal')
  check(await page.evaluate(() => document.querySelector('.icon-modal')?.contains(document.activeElement)), '图标选择器打开后焦点应进入对话框')
  for (let index = 0; index < 10; index += 1) await page.keyboard.press('Tab')
  check(await page.evaluate(() => document.querySelector('.icon-modal')?.contains(document.activeElement)), '图标选择器 Tab 焦点应被限制在对话框内')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(100)

  await page.keyboard.press('Tab')
  const focusRing = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement)
    return { style: style.outlineStyle, width: style.outlineWidth }
  })
  check(focusRing.style !== 'none' && parseFloat(focusRing.width) >= 2, `键盘焦点应显示 2px 轮廓，实际 ${focusRing.style} ${focusRing.width}`)

  const contrast = await page.evaluate(() => {
    const rootStyle = getComputedStyle(document.documentElement)
    const paper = rootStyle.getPropertyValue('--paper').trim()
    const tokens = ['--muted', '--muted-weak', '--signal', '--accent']
    const luminance = (hex) => {
      const rgb = hex.slice(1)
      const expanded = rgb.length === 3 ? [...rgb].map(c=>c+c).join('') : rgb
      const parts = expanded.match(/../g).map((part) => parseInt(part, 16) / 255)
      const [r, g, b] = parts.map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    return tokens.map((token) => {
      const color = rootStyle.getPropertyValue(token).trim()
      const a = luminance(color)
      const b = luminance(paper)
      return { token, color, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) }
    })
  })
  for (const item of contrast) {
    check(item.ratio >= 4.5, `${item.token} ${item.color} 对比度 ${item.ratio.toFixed(2)}，应 ≥ 4.5`)
  }
} finally {
  await browser?.close()
  server.kill()
}

console.log(JSON.stringify({ checks, failures }, null, 2))
if (failures.length) process.exitCode = 1
else console.log(`可访问性回归通过：${checks} 项`)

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
