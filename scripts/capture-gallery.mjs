/**
 * 生成 README 用的截图：16 风格拼图 + 编辑器截图 + 「换内容 → 换风格 → 导出」GIF。
 *
 * 用法：
 *   npm run build && node scripts/capture-gallery.mjs
 * 需要本机有 Chrome / Edge，以及 ffmpeg（GIF 合成）。产物写入 docs/assets/。
 */
import { preview } from 'vite'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'

const PORT = 4179
const OUT = 'docs/assets'
const TMP = '.cache/gallery'
const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)
const executablePath = CANDIDATES.find((path) => existsSync(path))
if (!executablePath) throw new Error('找不到 Chrome / Edge，可设置 CHROME_PATH。')

mkdirSync(OUT, { recursive: true })
mkdirSync(join(TMP, 'frames'), { recursive: true })
mkdirSync(join(TMP, 'posters'), { recursive: true })

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'error' })

async function waitForServer(url, timeout = 20000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      // 还没起来
    }
    await sleep(200)
  }
  throw new Error('预览服务器未启动')
}

/** 12 套通用风格 + 2 套清单 + 2 套作品；顺序即拼图顺序 */
const GROUPS = [
  {
    kind: 'apps',
    label: '年度软件',
    themes: [
      ['elegant', '雅致 ELEGANT'],
      ['pixel', '像素 PIXEL'],
      ['cute', '可爱 CUTE'],
      ['magazine', '杂志 MAGAZINE'],
      ['minimal', '极简 MINIMAL'],
      ['cyber', '赛博 CYBER'],
      ['journal', '手账 JOURNAL'],
      ['brutalist', '新粗野 BRUTAL'],
      ['terminal', '终端 TERMINAL'],
      ['y2k', 'Y2K'],
      ['film', '电影 FILM'],
      ['newspaper', '报纸 PRESS'],
    ],
  },
  {
    kind: 'list',
    label: '清单 / 待办',
    themes: [
      ['receipt', '热敏小票 RECEIPT'],
      ['todo', '待办便签 TODO'],
    ],
  },
  {
    kind: 'films',
    label: '年度片单',
    themes: [['coverWall', '封面墙 COVER WALL']],
  },
  {
    kind: 'books',
    label: '年度书单',
    themes: [['shelf', '书脊货架 SHELF']],
  },
]

const browser = await chromium.launch({ executablePath, headless: true })

try {
  await waitForServer(`http://localhost:${PORT}/`)
  const page = await browser.newPage({
    viewport: { width: 2000, height: 1300 },
    deviceScaleFactor: 2,
  })
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' })
  await sleep(300)

  const shots = []
  for (const group of GROUPS) {
    await page.click('[data-tab="content"]')
    await sleep(150)
    if (group.kind !== 'apps') {
      if (await page.locator('.type-switch:not([open])').count()) await page.click('.type-switch summary')
      await page.click(`.content-type-card[data-content-kind="${group.kind}"] button`)
      await sleep(900)
    }
    await page.click('[data-tab="style"]')
    await sleep(200)

    for (const [id, label] of group.themes) {
      await page.click(`[data-template-id="${id}"]`)
      await sleep(200)
      // 载入内容 / 切换模板可能自动套用推荐画幅，统一拉回 16:9 保证拼图整齐
      await page.click('button[data-ratio="16:9"]')
      await sleep(200)
      // 让每张图带上模板推荐背景，拼图才不会全是同一张底图
      const recommend = page.locator('.recommend-row button.chip').first()
      if (await recommend.count()) {
        await recommend.click()
        await sleep(220)
      }
      const file = join(TMP, 'posters', `${id}.png`)
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.querySelectorAll('.preview-frame img')].map((img) => img.decode()))
      })
      await page.locator('.preview-frame .poster').screenshot({ path: file })
      shots.push({ id, label, file })
      console.log(`已截图 ${id}`)
    }
  }

  // 拼图：4 × 4，每格 480 × 270（16:9 是海报的默认画幅，也是各模板最完整的版式）
  const cells = shots
    .map((shot) => {
      const base64 = readFileSync(shot.file).toString('base64')
      return `<figure><img src="data:image/png;base64,${base64}" alt="${shot.label}"><figcaption>${shot.label}</figcaption></figure>`
    })
    .join('')
  const poster = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  await poster.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0 }
    body { background: #0d1110; }
    main { display: grid; grid-template-columns: repeat(4, 480px); }
    figure { position: relative; width: 480px; height: 270px; overflow: hidden }
    img { display: block; width: 100%; height: 100%; object-fit: cover }
    figcaption {
      position: absolute; left: 0; right: 0; bottom: 0; padding: 36px 16px 12px;
      background: linear-gradient(transparent, rgba(0, 0, 0, .78));
      color: #fff; font: 500 15px/1.2 "PingFang SC", "Microsoft YaHei", sans-serif;
      letter-spacing: .04em;
    }
  </style></head><body><main>${cells}</main></body></html>`)
  await poster.waitForTimeout(500)
  await poster.screenshot({ path: join(OUT, 'styles.jpg'), type: 'jpeg', quality: 90, fullPage: true })
  await poster.close()
  console.log('已生成 docs/assets/styles.jpg')

  // 编辑器截图
  const editor = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
  await editor.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' })
  await editor.click('[data-tab="style"]')
  await editor.click('[data-template-id="magazine"]')
  await sleep(600)
  await editor.screenshot({ path: join(OUT, 'editor.jpg'), type: 'jpeg', quality: 92 })
  await editor.close()
  console.log('已生成 docs/assets/editor.jpg')

  // GIF：换内容 → 换风格 → 换画幅 → 换背景 → 导出
  const gif = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await gif.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' })
  await sleep(600)

  let index = 0
  const frame = async (hold = 1) => {
    index += 1
    const path = join(TMP, 'frames', `${String(index).padStart(3, '0')}.png`)
    await gif.screenshot({ path })
    return { path, hold }
  }
  const frames = []
  frames.push(await frame(2))
  await gif.click('[data-tab="content"]')
  frames.push(await frame())
  if (await gif.locator('.type-switch:not([open])').count()) await gif.click('.type-switch summary')
  await gif.click('.content-type-card[data-content-kind="tier"] button')
  await sleep(1200)
  frames.push(await frame(2))
  await gif.click('[data-tab="style"]')
  await sleep(300)
  frames.push(await frame(2))
  await gif.click('[data-tab="content"]')
  await sleep(200)
  if (await gif.locator('.type-switch:not([open])').count()) await gif.click('.type-switch summary')
  await gif.click('.content-type-card[data-content-kind="apps"] button')
  await sleep(400)
  // 「新建年度软件」是破坏性操作，会弹应用内确认框
  const confirmButton = gif.locator('.confirm-actions .btn-danger, .confirm-actions .btn-primary')
  if (await confirmButton.count()) {
    await confirmButton.first().click()
    await sleep(700)
  }
  await gif.click('[data-tab="style"]')
  await sleep(300)
  await gif.click('[data-template-id="cyber"]')
  await sleep(700)
  frames.push(await frame(2))
  await gif.click('button[data-ratio="4:5"]')
  await sleep(700)
  frames.push(await frame(2))
  await gif.click('[data-tab="background"]')
  await sleep(300)
  frames.push(await frame())
  // 选一张深色背景，赛博风格的浅色文字才立得住
  await gif.locator('.bg-card', { hasText: '城市夜色' }).first().click()
  await sleep(900)
  frames.push(await frame(2))
  const [download] = await Promise.all([
    gif.waitForEvent('download', { timeout: 60000 }),
    gif.click('button:has-text("下载 PNG")'),
  ])
  await download.cancel().catch(() => {})
  await sleep(400)
  frames.push(await frame(3))

  // 用 concat 保留每帧停留时长（路径必须是绝对路径，ffmpeg 按清单文件所在目录解析相对路径）
  const listFile = join(TMP, 'frames.txt')
  const lines = []
  for (const item of frames) {
    lines.push(`file '${resolve(item.path).replace(/\\/g, '/')}'`)
    lines.push(`duration ${(item.hold * 1.1).toFixed(2)}`)
  }
  lines.push(`file '${resolve(frames.at(-1).path).replace(/\\/g, '/')}'`)
  const { writeFileSync } = await import('node:fs')
  writeFileSync(listFile, lines.join('\n'))

  const gifPath = join(OUT, 'demo.gif')
  const result = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      listFile,
      '-vf',
      'scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
      '-loop',
      '0',
      gifPath,
    ],
    { stdio: 'inherit' },
  )
  if (result.status !== 0) throw new Error('ffmpeg 合成 GIF 失败')
  console.log(`已生成 ${gifPath}（${frames.length} 帧）`)
} finally {
  await browser.close()
  await server.close()
}
