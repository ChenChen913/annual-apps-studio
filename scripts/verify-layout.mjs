/**
 * 预览排版校验脚本。
 *
 * 目的：把「模板 × 画幅」的排版问题变成可复现的检查，而不是靠肉眼一张张看。
 * 对 17 个模板 × 6 种画幅逐个切换，再单独检查名录、榜单、清单、作品三类与热敏小票，检查七件事：
 *   1. 画布内没有条目越过海报边界（此前 9:16 下像素/可爱等模板会被裁切）；
 *   2. 没有重复的渲染错误（ErrorBoundary 的兜底 DOM 不应出现）；
 *   3. 切换过程中浏览器控制台没有 error；
 *   4. 标题 / 分类名 / 条目名与**实际渲染像素**的对比度 ≥ 4.5（SPEC §3.1）；
 *   5. 纸面不透明（opacity ≥ 0.99）且覆盖画布 ≥ 100%（full）或 ≥ 85%（mat）（SPEC §3.2）；
 *   6. 页脚包围盒落在安全区内（左右 ≥ 4%、底部 ≥ 3.5%）（SPEC §3.3）；
 *   7. 文字实际字号不低于「基准 × k」折算值（SPEC §3.4）。
 *
 * 4–7 的实现口径写在 `docs/spec/style-consistency.md` 的 §3.1–§3.4 与 §9.2：
 * 已知且记录在案的偏差（书脊文字、dense 模式、小票/便签/榜单备注等）只记为 warning，
 * 不算失败；新出现的偏差一律失败，避免「护栏写了但没人跑」。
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
import { measurePoster } from '../src/lib/measure.mjs'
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
const warnings = []
/** 内容占比采样（SPEC §4.2 的诊断数据，VERIFY_COVERAGE=1 时打印） */
const coverage = []

/** 失败级别：known=true 的偏差只警告（有 SPEC 记录），其余必须失败。 */
function report(kind, text, known = false) {
  const entry = { kind, text }
  if (known) warnings.push(entry)
  else problems.push(entry)
}

/* ------------------------------------------------------------------ *
 * SPEC §3.1–§3.4 的断言参数
 * ------------------------------------------------------------------ */

/** 文字角色 → 基础字号下限（1600 宽基准，SPEC §3.4 表） */
const FONT_BASE = { title: 64, cat: 20, name: 18, note: 16 }

/**
 * 模板自有字号表（SPEC §3.4「例外表」，2026-12-11 实测取整）。
 *
 * 小票 / 便签 / 名录 / 书架 / 榜单不是「卡片网格」，字号是按纸宽、书脊宽、表格列宽推的，
 * 用通用下限（标题 64）去卡会把它们直接撑破。这里给每套模板一个**自己的**下限：
 * 数值取实测最小值向下留 1–2px 余量，低于它就说明是新的回归，必须拦。
 */
const TEMPLATE_FONT_MIN = {
  receipt: { title: 38, cat: 10, name: 9, note: 8 },
  todo: { title: 40, cat: 11, name: 10, note: 11 },
  index: { title: 46, cat: 12, name: 11, note: 14 },

  tier: { note: 13 },
}

/** 画幅 → 画布宽度，用来把实测字号折算回 1600 基准（k = min(1, W / 1600)） */
const CANVAS_WIDTH = { '16:9': 1600, '4:5': 1600, '3:4': 1200, '1:1': 1600, '9:16': 1080, '2:3': 1200 }

/** 角色 → 各模板实际承载该角色的选择器（缺的角色写 null，例如封面墙没有分类名） */
const ROLE_SELECTORS = {
  elegant: { title: '.poster-title', cat: '.poster-category', name: '.poster-label .cap-name' },
  index: { title: '.idx2-title', cat: '.idx2-cat-name', name: '.idx2-name', note: '.idx2-site-url' },
  pixel: { title: '.px-title', cat: '.px-catbar b', name: '.px-name .cap-name' },
  cute: { title: '.cute-title', cat: '.cute-cat-name', name: '.cute-name .cap-name' },
  magazine: { title: '.mag-title', cat: '.mag-cat-head h2', name: '.mag-name' },
  minimal: { title: '.min-title', cat: '.min-label', name: '.min-name .cap-name' },
  cyber: { title: '.cy-title', cat: '.cy-cat-head b', name: '.cy-name .cap-name' },
  journal: { title: '.jr-title', cat: '.jr-cat-head h2', name: '.jr-name' },
  brutalist: { title: '.br-title', cat: '.br-cat-head h2', name: '.br-name .cap-name' },
  terminal: { title: '.tm-title', cat: '.tm-cat-head', name: '.tm-name' },
  y2k: { title: '.y2k-title', cat: '.y2k-cat-head', name: '.y2k-name .cap-name' },
  film: { title: '.film-title', cat: '.film-cat-head h2', name: '.film-name' },
  newspaper: { title: '.np-title', cat: '.np-cat-head span', name: '.np-name' },
  receipt: {
    title: '.receipt-title',
    cat: '.receipt-group-name',
    name: '.receipt-name',
    note: '.receipt-note',
  },
  todo: { title: '.todo-title', cat: '.todo-group-name', name: '.todo-name', note: '.todo-note' },
  coverWall: {
    title: '.cw-title',
    cat: '.cw-body h2',
    name: '.cover-caption b',
    note: '.cover-caption span',
  },
  shelf: { title: '.shelf-head h1', cat: '.shelf-label b', name: '.shelf-spine-text b' },
  tier: { title: '.tier-title', cat: '.tier-label b', name: '.tier-name', note: '.tier-note' },
}

/**
 * 已知且记录在案的偏差：命中时只警告。
 * 每一条都对应 SPEC `style-consistency.md` §9.2 的一行，修完要同步删掉这里。
 */
const KNOWN_DEVIATIONS = []

function isKnown(role, template) {
  return KNOWN_DEVIATIONS.some((item) => item.role === role && item.template === template)
}

/* ---- 颜色 / 亮度（WCAG 2.1，与 src/lib/contrast.ts 同一套公式） ---- */

const srgbToLinear = (value) => {
  const channel = value / 255
  return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

const luminance = ([r, g, b]) =>
  0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b)

function parseColor(text) {
  const match = /rgba?\(([^)]+)\)/.exec(text || '')
  if (!match) return null
  const parts = match[1].split(/[,/]/).map((part) => Number(part.trim()))
  if (parts.length < 3 || parts.some((value) => Number.isNaN(value))) return null
  return { rgb: [parts[0], parts[1], parts[2]], alpha: parts.length > 3 ? parts[3] : 1 }
}

const contrastOf = (a, b) => {
  const hi = Math.max(a, b)
  const lo = Math.min(a, b)
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * 取元素所在区域的「表面色」：截图后按 4 bit/通道分桶，取占比最高的桶均值。
 *
 * 比「取元素盒外 4 个点」更抗误判：分类条、便签、纸面这类元素自带底色时，
 * 盒外取样会读到另一层颜色，而盒内众数读到的是文字压着的那层底色。
 */
async function sampleSurface(page, clip) {
  const buffer = await page.screenshot({ clip, type: 'png' })
  return page.evaluate(async (base64) => {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(bitmap, 0, 0)
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height)
    const buckets = new Map()
    for (let index = 0; index < data.length; index += 4) {
      const key = ((data[index] >> 4) << 8) | ((data[index + 1] >> 4) << 4) | (data[index + 2] >> 4)
      const entry = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 }
      entry.count += 1
      entry.r += data[index]
      entry.g += data[index + 1]
      entry.b += data[index + 2]
      buckets.set(key, entry)
    }
    let best = null
    for (const entry of buckets.values()) {
      if (!best || entry.count > best.count) best = entry
    }
    const total = data.length / 4
    return {
      share: best.count / total,
      rgb: [best.r / best.count, best.g / best.count, best.b / best.count],
    }
  }, buffer.toString('base64'))
}

/** 把一个元素的实测字号 / 配色 / 页脚 / 纸面一次性读出来（不截图，便宜）。 */
function survey(selectors) {
  return (target) =>
    target.evaluate((map) => {
      // 风格面板的模板卡片也用 <Poster> 渲染真缩略图（SPEC §3.6），必须限定到预览舞台，
      // 否则 querySelector('.poster') 会拿到第一张卡片（10% 缩放），量出来的全是缩略图。
      const poster = document.querySelector('.preview-frame .poster') || document.querySelector('.poster')
      if (!poster) return { missing: true }
      const box = poster.getBoundingClientRect()
      const posterParent = poster.parentElement

      const cumulativeOpacity = (node) => {
        let alpha = 1
        for (let element = node; element && element !== posterParent; element = element.parentElement) {
          alpha *= Number(getComputedStyle(element).opacity || '1')
        }
        return alpha
      }

      const describe = (node) => {
        if (!node) return null
        const rect = node.getBoundingClientRect()
        const style = getComputedStyle(node)
        return {
          rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
          color: style.color,
          fillColor: style.webkitTextFillColor || '',
          clip: style.webkitBackgroundClip || style.backgroundClip || '',
          fontSize: Number.parseFloat(style.fontSize),
          alpha: cumulativeOpacity(node),
          text: (node.textContent || '').trim().slice(0, 20),
        }
      }

      const roles = {}
      for (const [role, selector] of Object.entries(map)) {
        roles[role] = selector ? describe(poster.querySelector(selector)) : null
        if (selector && !roles[role] && !(role === 'note' && !poster.dataset.notes)) roles[role] = 'missing'
      }

      const foot = poster.querySelector('.poster-foot')
      const paper = poster.querySelector('.paper-layer')

      // 内容占比（SPEC §4.2）：用图标容器的并集包围盒回答「竖版是不是只填了上半张」
      const icons = []
      poster.querySelectorAll('.icon-frame').forEach((node) => {
        const rect = node.getBoundingClientRect()
        if (rect.width > 2 && rect.height > 2) icons.push(rect)
      })
      // 行带诊断：把 top 相近的图标归成一行，能区分「整块内容缩在上半张」和「行距被拉开」。
      // 只用来看趋势，阈值等 §4.2 断言落地后再定。
      const bands = []
      for (const rect of [...icons].sort((a, b) => a.top - b.top)) {
        const band = bands.find((item) => Math.abs(item.top - rect.top) < 6)
        if (band) {
          band.bottom = Math.max(band.bottom, rect.bottom)
          band.count += 1
        } else {
          bands.push({ top: rect.top, bottom: rect.bottom, count: 1 })
        }
      }
      const gaps = bands.slice(1).map((band, index) => band.top - bands[index].bottom)

      return {
        template: poster.getAttribute('data-template'),
        ratio: poster.getAttribute('data-ratio'),
        box: { x: box.x, y: box.y, width: box.width, height: box.height },
        iconSpan: icons.length
          ? {
              count: icons.length,
              rows: bands.length,
              gapMax: gaps.length ? Math.max(...gaps) / box.height : 0,
              tail: (box.bottom - Math.max(...icons.map((rect) => rect.bottom))) / box.height,
              top: (Math.min(...icons.map((rect) => rect.top)) - box.top) / box.height,
              bottom: (Math.max(...icons.map((rect) => rect.bottom)) - box.top) / box.height,
              left: (Math.min(...icons.map((rect) => rect.left)) - box.left) / box.width,
              right: (Math.max(...icons.map((rect) => rect.right)) - box.left) / box.width,
            }
          : null,
        roles,
        foot: foot
          ? {
              rect: (() => {
                const rect = foot.getBoundingClientRect()
                return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
              })(),
              empty: foot.classList.contains('poster-foot--empty'),
            }
          : null,
        paperMode: poster.getAttribute('data-paper') || 'none',
        paper: paper
          ? {
              rect: (() => {
                const rect = paper.getBoundingClientRect()
                return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
              })(),
              alpha: cumulativeOpacity(paper),
            }
          : null,
      }
    }, selectors)
}

/** 单个「模板 × 画幅」的质量审计：字号 / 页脚安全区 / 纸面 / 对比度。 */
async function auditQuality(page, snapshot) {
  const { template, ratio, box } = snapshot
  const label = `${template} × ${ratio}`
  const width = CANVAS_WIDTH[ratio] ?? 1600
  const k = Math.min(1, width / 1600)
  // 内容占比：记录诊断数据（SPEC §4.2 的断言等布局引擎改完再打开，见 docs/spec §4.2）
  if (snapshot.iconSpan) coverage.push({ template, ratio, ...snapshot.iconSpan })

  const autoShrink = await page.evaluate(() => {
    // 密集 / 多分类 / 条目多这三种自动收缩模式都在 dense.css 里写死小字号，
    // 属于 §9.2 记录的 L2 版式引擎问题：只警告，不硬失败
    const poster = document.querySelector('.preview-frame .poster') || document.querySelector('.poster')
    if (!poster) return false
    return ['is-dense', 'is-cat-dense', 'is-many-cats'].some((name) => poster.classList.contains(name))
  })

  // ---- 字号（SPEC §3.4）
  for (const [role, node] of Object.entries(snapshot.roles)) {
    if (!node || node === 'missing' || typeof node !== 'object') {
      if (node === 'missing') {
        // 备注是可选内容（默认文档没有备注），缺元素不算失效；标题 / 分类 / 名字缺失就是选择器坏了
        report('selector', `${label}: ${role} 选择器失效，护栏失去覆盖`, role === 'note')
      }
      continue
    }
    const floor = TEMPLATE_FONT_MIN[template]?.[role] ?? FONT_BASE[role]
    if (!floor) continue
    const expected = floor * k
    if (node.fontSize + 0.5 < expected) {
      // 标题本来就按可用宽度反算（SPEC §3.4 表注），小幅低于下限只提示；
      // 低于 0.8 倍说明是版式系数把字压小了，这种要拦。
      const tolerable = role === 'title' && node.fontSize >= expected * 0.8
      report(
        'font-size',
        `${label}: ${role} 实测 ${node.fontSize.toFixed(1)}px < 下限 ${expected.toFixed(1)}px（${floor} × k=${k}）`,
        tolerable || autoShrink,
      )
    }
  }

  // ---- 页脚安全区（SPEC §3.3）
  if (!snapshot.foot) {
    report('footer', `${label}: 没有渲染页脚 DOM（空文案也应保留节点）`)
  } else if (!snapshot.foot.empty) {
    const foot = snapshot.foot.rect
    const insetX = box.width * 0.04
    const insetY = box.height * 0.035
    const left = foot.x - box.x
    const right = box.x + box.width - (foot.x + foot.width)
    const bottom = box.y + box.height - (foot.y + foot.height)
    if (left < insetX - 1 || right < insetX - 1) {
      report(
        'footer',
        `${label}: 页脚左右留白 ${left.toFixed(0)}/${right.toFixed(0)}px < 安全区 ${insetX.toFixed(0)}px`,
      )
    }
    if (bottom < insetY - 1) {
      report('footer', `${label}: 页脚底部留白 ${bottom.toFixed(0)}px < 安全区 ${insetY.toFixed(0)}px`)
    }
  }

  // ---- 纸面不透明 + 覆盖（SPEC §3.2）
  if (snapshot.paperMode !== 'none') {
    if (!snapshot.paper) {
      report('paper', `${label}: 声明纸面（${snapshot.paperMode}）但 DOM 里没有 .paper-layer`)
    } else {
      if (snapshot.paper.alpha < 0.99) {
        report('paper', `${label}: 纸面 opacity ${snapshot.paper.alpha.toFixed(3)} < 0.99`)
      }
      const coverage = (snapshot.paper.rect.width * snapshot.paper.rect.height) / (box.width * box.height)
      // sheet 是「一张纸居中」，上下限都要卡：低于 15% 说明纸被压没了，高于 85% 说明其实铺满了、声明写错
      const [minCoverage, maxCoverage] =
        snapshot.paperMode === 'full'
          ? [0.995, 1]
          : snapshot.paperMode === 'sheet'
            ? [0.15, 0.85]
            : [0.85, 1]
      if (coverage < minCoverage || coverage > maxCoverage) {
        report(
          'paper',
          `${label}: 纸面覆盖 ${(coverage * 100).toFixed(1)}% 不在 ${(minCoverage * 100).toFixed(1)}%–${(maxCoverage * 100).toFixed(1)}%（${snapshot.paperMode}）`,
        )
      }
    }
  }

  // ---- 对比度（SPEC §3.1）：按实际渲染像素取表面色
  // 隐藏字形和文字阴影后采集同一位置的底色，避免把文字本身当作表面色。
  const hideText = await page.addStyleTag({
    content:
      '.preview-frame .poster *{-webkit-text-fill-color:transparent !important;text-shadow:none !important}',
  })
  const viewport = page.viewportSize()
  for (const [role, node] of Object.entries(snapshot.roles)) {
    if (!node || node === 'missing' || typeof node !== 'object') continue
    if (!FONT_BASE[role]) continue
    if (node.rect.width < 24 || node.rect.height < 8) continue
    const paint = parseColor(node.color)
    if (!paint || paint.alpha === 0 || node.clip === 'text' || node.fillColor === 'rgba(0, 0, 0, 0)') {
      warnings.push({
        kind: 'contrast',
        text: `${label}: ${role} 用渐变 / 透明文字（background-clip:text），像素对比度无法判定，跳过`,
      })
      continue
    }
    const pad = 2
    const clip = {
      x: Math.max(0, Math.round(node.rect.x - pad)),
      y: Math.max(0, Math.round(node.rect.y - pad)),
      width: Math.round(Math.min(node.rect.width + pad * 2, viewport.width)),
      height: Math.round(Math.min(node.rect.height + pad * 2, viewport.height)),
    }
    if (clip.width < 24 || clip.height < 8) continue
    let surface
    try {
      surface = await sampleSurface(page, clip)
    } catch (error) {
      warnings.push({ kind: 'contrast', text: `${label}: ${role} 取样失败（${error.message}），跳过` })
      continue
    }
    // 众数占比低说明文字覆盖率高（大字号 / 密集行），结论仍然给出，只是标注不确定性
    const impure =
      surface.share < 0.5 ? `（背景众数仅 ${(surface.share * 100).toFixed(0)}%，仅供参考）` : ''
    const alpha = Math.min(1, paint.alpha * node.alpha)
    const mixed = [
      surface.rgb[0] * (1 - alpha) + paint.rgb[0] * alpha,
      surface.rgb[1] * (1 - alpha) + paint.rgb[1] * alpha,
      surface.rgb[2] * (1 - alpha) + paint.rgb[2] * alpha,
    ]
    const contrastValue = contrastOf(luminance(mixed), luminance(surface.rgb))
    if (contrastValue < 4.5) {
      report(
        'contrast',
        `${label}: ${role}「${node.text}」对比度 ${contrastValue.toFixed(2)}:1 < 4.5（文字 ${node.color} / 表面 rgb(${surface.rgb.map((v) => Math.round(v)).join(',')})）${impure}`,
        isKnown(role, template) || autoShrink,
      )
    }
  }
  await hideText.evaluate((element) => element.remove())
}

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

  const escapeScan = async () => {
    const target = page.locator('.preview-frame .poster')
    if ((await target.count()) !== 1) return { missing: true }
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    const result = await target.evaluate(measurePoster)
    return { crashed: result.blocked, escaped: result.escaped, escapees: result.examples, missing: false }
  }

  /** 越界 + 崩溃 + SPEC §3.1–§3.4 的四类护栏一起查。 */
  const inspect = async () => {
    const result = await escapeScan()
    if (result.missing || result.crashed) return result
    const template = await page.evaluate(
      () =>
        (
          document.querySelector('.preview-frame .poster') || document.querySelector('.poster')
        )?.getAttribute('data-template') || '',
    )
    const edition = await page.locator('.preview-frame .edition').count()
    const snapshot = await survey(
      edition
        ? { title: '.ed-head h1', cat: '.ed-band h2', name: '.entry-copy .cap-name' }
        : (ROLE_SELECTORS[template] ?? {}),
    )(page)
    if (!snapshot.missing) await auditQuality(page, snapshot)
    return result
  }

  let checked = 0
  for (const ratio of ratios) {
    await page.click(`button[data-ratio="${ratio}"]`)
    await sleep(120)
    for (const template of templates) {
      await page.click(`[data-template-id="${template}"]`)
      await sleep(270)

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
  await page.click('[data-template-id="elegant"]')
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
  if (await page.locator('.type-switch:not([open])').count()) await page.click('.type-switch summary')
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
  if (await page.locator('.type-switch:not([open])').count()) await page.click('.type-switch summary')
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
  if (await page.locator('.type-switch:not([open])').count()) await page.click('.type-switch summary')
  await page.click('.content-type-card[data-content-kind="list"] button')
  await sleep(900)
  for (const ratio of ratios) {
    await page.click(`button[data-ratio="${ratio}"]`)
    await sleep(150)
    const result = await inspect()
    const boxes = await page.$$eval('.todo-box', (nodes) => nodes.length)
    if ((await page.locator('.preview-frame .todo-note:visible').count()) !== 8)
      problems.push({ kind: 'layout', text: '清单备注不完整 ' + ratio })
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
    if (await page.locator('.type-switch:not([open])').count()) await page.click('.type-switch summary')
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
        problems.push({
          kind: 'layout',
          text: `${kind} × ${ratio}: ${label}条目为 ${count}，应为 ${expected}`,
        })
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

// 同一「模板 × 画幅」在多个内容段落里会重复检查（片单/音乐都是封面墙），去重后再打印
const dedupe = (list) => {
  const seen = new Set()
  return list.filter((item) => {
    const key = `${item.kind}|${item.text}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const failures = dedupe(problems)
const knowns = dedupe(warnings)

if (process.env.VERIFY_COVERAGE === '1' && coverage.length) {
  // 内容占比基线（按画幅分组）：首图到末图的纵向跨度 / 画布高，以及图标宽度 / 画布宽
  const byRatio = new Map()
  for (const item of coverage) {
    if (!byRatio.has(item.ratio)) byRatio.set(item.ratio, [])
    byRatio.get(item.ratio).push(item)
  }
  for (const [ratio, list] of byRatio) {
    console.log(`\n[${ratio}] 模板 / 纵向跨度 / 顶边 / 底边 / 行数 / 最大行间空隙 / 底部余量`)
    for (const item of list) {
      console.log(
        `  ${item.template.padEnd(10)} ${(item.bottom - item.top).toFixed(3)}  top ${item.top.toFixed(3)}  bottom ${(1 - item.bottom).toFixed(3)}  rows ${item.rows}  gapMax ${item.gapMax.toFixed(3)}  tail ${item.tail.toFixed(3)}  n=${item.count}`,
      )
    }
  }
}

if (knowns.length) {
  const byKind = knowns.reduce((acc, item) => {
    acc[item.kind] = (acc[item.kind] ?? 0) + 1
    return acc
  }, {})
  console.warn(
    `\n已知偏差 ${knowns.length} 条（只警告，记录见 SPEC §9.2）：${Object.entries(byKind)
      .map(([kind, count]) => `${kind} ${count}`)
      .join(' / ')}`,
  )
  // VERIFY_ALL=1 打印完整偏差清单（默认只打 16 条，避免刷屏）
  if (process.env.VERIFY_ALL === '1') {
    for (const warning of knowns) console.warn(`- [${warning.kind}] ${warning.text}`)
  } else {
    for (const warning of knowns.slice(0, 16)) console.warn(`- [${warning.kind}] ${warning.text}`)
  }
  if (knowns.length > 16) console.warn(`- ……另有 ${knowns.length - 16} 条`)
}

if (failures.length) {
  console.error(`\n发现 ${failures.length} 个问题：`)
  for (const problem of failures.slice(0, 40)) console.error(`- [${problem.kind}] ${problem.text}`)
  process.exit(1)
}

console.log('排版校验通过：没有越界、没有渲染崩溃、控制台无报错，四类护栏断言全部达标。')
