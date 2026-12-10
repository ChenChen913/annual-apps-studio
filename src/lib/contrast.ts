/**
 * 对比度护栏（L1 · SPEC docs/spec/style-consistency.md §3.1）。
 *
 * 解决的问题：界面里换背景时不会重新评估文字与背景的对比度，而 AI 链路里
 * 有一份「浅底配深字 / 深底配浅字」的翻转逻辑——两条路径不一致，同内容在
 * AI 出图好看、手动点出来难看。
 *
 * 这里把「表面亮度 → 文字色」的判断收敛成一份纯函数实现，UI 与 AI 共用：
 *  - 只做**渲染层派生**，不改 `doc.color`（否则每次换背景都进撤销栈）；
 *  - 对比度按 WCAG 2.1 相对亮度计算，阈值 4.5:1（AA 正文）；
 *  - 表面亮度来源优先级：纸色 > 自定义背景采样 > 内置背景 light 标记 > 兜底。
 */

/** 浅色底上的默认深字。与既有 AI 链路的取值保持一致，避免出图观感跳变。 */
export const DARK_INK = '#232a25'
/** 深色底上的默认浅字。 */
export const LIGHT_INK = '#ffffff'
/** WCAG AA 正文对比度阈值。 */
export const MIN_CONTRAST = 4.5

const HEX6 = /^#[0-9a-f]{6}$/i

function clampByte(value: number) {
  return Math.max(0, Math.min(255, value))
}

/** 把 #abc / #aabbcc 统一成小写 6 位；无法解析时返回 null，由调用方兜底。 */
export function normalizeHex(hex: string): string | null {
  if (typeof hex !== 'string') return null
  const value = hex.trim()
  if (HEX6.test(value)) return value.toLowerCase()
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    const [r, g, b] = value.slice(1).split('')
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase()
  }
  return null
}

function srgbChannel(value: number) {
  const c = clampByte(value) / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** WCAG 2.1 相对亮度，0（纯黑）–1（纯白）。非法色值按黑色处理。 */
export function relativeLuminance(hex: string): number {
  const normalized = normalizeHex(hex)
  if (!normalized) return 0
  const r = Number.parseInt(normalized.slice(1, 3), 16)
  const g = Number.parseInt(normalized.slice(3, 5), 16)
  const b = Number.parseInt(normalized.slice(5, 7), 16)
  return 0.2126 * srgbChannel(r) + 0.7152 * srgbChannel(g) + 0.0722 * srgbChannel(b)
}

/** 两个颜色之间的对比度，1–21。 */
export function contrastRatio(a: string, b: string): number {
  return ratioFromLuminance(relativeLuminance(a), relativeLuminance(b))
}

/** 已知亮度时的对比度，避免为灰度表面反推颜色。 */
export function ratioFromLuminance(a: number, b: number): number {
  const hi = Math.max(a, b)
  const lo = Math.min(a, b)
  return (hi + 0.05) / (lo + 0.05)
}

export type InkSource = {
  /** 纸面类风格的纸色：纸面不透明后，背景不再影响文字对比度 */
  paper?: string
  /** 内置背景注册表里的 light 标记 */
  bgLight?: boolean
  /** 压暗强度 0–100 */
  dim?: number
  /** 自定义背景的平均亮度 0–1（见 sampleImageLuminance） */
  sample?: number
}

export type InkDecision = {
  /** 实际用于渲染的文字色（十六进制） */
  color: string
  /** 与 doc.color 不同则为 true，用于面板提示「已自动调整文字颜色」 */
  flipped: boolean
  /** 亮度来源，便于调试与单测 */
  source: 'paper' | 'sample' | 'flag' | 'fallback'
  /** 推算出的表面亮度 0–1 */
  surfaceLuminance: number
  /** 是否达到 4.5:1（中灰底可能两边都不够） */
  adequate: boolean
}

function dimFactor(dim: number | undefined) {
  const value = Number.isFinite(dim) ? Number(dim) : 0
  return 1 - Math.max(0, Math.min(100, value)) / 100
}

/** 表面亮度来源优先级：纸色 > 采样 > light 标记 > 兜底（按深底处理）。 */
export function surfaceOf(source: InkSource): { luminance: number; kind: InkDecision['source'] } {
  if (source.paper && normalizeHex(source.paper)) {
    return { luminance: relativeLuminance(source.paper), kind: 'paper' }
  }
  if (typeof source.sample === 'number' && Number.isFinite(source.sample)) {
    const sampled = Math.max(0, Math.min(1, source.sample))
    // 采样已经包含了图片本身的明暗；dim 是叠加在图片上的黑色遮罩
    return { luminance: sampled * dimFactor(source.dim), kind: 'sample' }
  }
  if (typeof source.bgLight === 'boolean') {
    const base = source.bgLight ? 0.84 : 0.05
    return { luminance: base * dimFactor(source.dim), kind: 'flag' }
  }
  return { luminance: 0.05, kind: 'fallback' }
}

/**
 * 决定最终文字色。
 *
 * 优先尊重用户/模板给的颜色；只有当它与表面亮度对比度不足 4.5:1 时，
 * 才在两极（深字 / 浅字）里取对比更高的那个。中灰底两边都不达标时
 * 仍返回更优的一极，并通过 `adequate: false` 让调用方决定是否加底板。
 */
export function pickInk(preferred: string, source: InkSource = {}): InkDecision {
  const normalizedPreferred = normalizeHex(preferred) ?? LIGHT_INK
  const { luminance, kind } = surfaceOf(source)
  const preferredRatio = ratioFromLuminance(relativeLuminance(normalizedPreferred), luminance)
  if (preferredRatio >= MIN_CONTRAST) {
    return {
      color: normalizedPreferred,
      flipped: false,
      source: kind,
      surfaceLuminance: luminance,
      adequate: true,
    }
  }
  const darkRatio = ratioFromLuminance(relativeLuminance(DARK_INK), luminance)
  const lightRatio = ratioFromLuminance(relativeLuminance(LIGHT_INK), luminance)
  const useDark = darkRatio >= lightRatio
  const color = useDark ? DARK_INK : LIGHT_INK
  const best = useDark ? darkRatio : lightRatio
  return {
    color,
    flipped: color !== normalizedPreferred,
    source: kind,
    surfaceLuminance: luminance,
    adequate: best >= MIN_CONTRAST,
  }
}

const SAMPLE_CACHE = new Map<string, number>()
const SAMPLE_CACHE_LIMIT = 8

function cacheKey(dataUrl: string) {
  return `${dataUrl.length}:${dataUrl.slice(0, 40)}:${dataUrl.slice(-40)}`
}

/**
 * 采样自定义背景的平均亮度（0 = 全黑，1 = 全白）。
 *
 * 只在浏览器里可用；jsdom / 解码失败 / CORS 失败时返回 undefined，
 * 由 pickInk 退回「light 标记 + dim」路径。
 */
export async function sampleImageLuminance(dataUrl: string): Promise<number | undefined> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return undefined
  const key = cacheKey(dataUrl)
  const cached = SAMPLE_CACHE.get(key)
  if (typeof cached === 'number') return cached
  try {
    const image = new Image()
    image.src = dataUrl
    if (typeof image.decode === 'function') await image.decode()
    const size = 16
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (!context) return undefined
    context.drawImage(image, 0, 0, size, size)
    const { data } = context.getImageData(0, 0, size, size)
    let total = 0
    let count = 0
    for (let index = 0; index + 3 < data.length; index += 4) {
      const alpha = data[index + 3] / 255
      if (alpha === 0) continue
      total +=
        (0.2126 * srgbChannel(data[index]) +
          0.7152 * srgbChannel(data[index + 1]) +
          0.0722 * srgbChannel(data[index + 2])) *
        alpha
      count += 1
    }
    if (!count) return undefined
    const luminance = total / count
    if (SAMPLE_CACHE.size >= SAMPLE_CACHE_LIMIT) {
      const oldest = SAMPLE_CACHE.keys().next().value
      if (oldest !== undefined) SAMPLE_CACHE.delete(oldest)
    }
    SAMPLE_CACHE.set(key, luminance)
    return luminance
  } catch {
    return undefined
  }
}
