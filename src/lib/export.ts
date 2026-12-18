import { domToJpeg, domToPng, domToWebp } from 'modern-screenshot'
import type { ExportFormat } from '../types'

type RenderOptions = {
  scale: number
  title: string
  templateName: string
  year: number
  width: number
  height: number
  format: ExportFormat
}

export type PosterImage = {
  dataUrl: string
  /** 实际使用的倍率（可能因浏览器画布上限被降低） */
  scale: number
  capped: boolean
}

function safeFileName(value: string) {
  return value.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, '-').slice(0, 60)
}

/**
 * 单个 canvas 能承受的像素总量因浏览器而异：
 *  - iOS Safari 与桌面 Safari 约 1670 万，超过会返回空白图；
 *  - Chromium / Firefox 可以到 6400 万以上。
 * 导出前按面积做一次保护：超限时等比降低倍率，而不是直接产出废图。
 */
function exportPixelLimit() {
  if (typeof navigator === 'undefined') return 64_000_000
  const ua = navigator.userAgent
  const iOS =
    /iP(hone|ad|od)/.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1)
  const safari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR/.test(ua)
  return iOS || safari ? 16_000_000 : 64_000_000
}

export function resolveExportScale(width: number, height: number, scale: number) {
  const limit = exportPixelLimit()
  const area = width * height * scale * scale
  if (area <= limit) return { scale, capped: false }
  const safe = Math.sqrt(limit / (width * height))
  return { scale: Math.max(1, Math.floor(safe * 10) / 10), capped: true }
}

/** 把预览 DOM 栅格化成 data URL，供下载与打印共用。 */
export async function renderPosterDataUrl(
  node: HTMLElement,
  options: Pick<RenderOptions, 'scale' | 'width' | 'height' | 'format'>,
): Promise<PosterImage> {
  await document.fonts.ready
  const images = Array.from(node.querySelectorAll('img'))
  await Promise.all(
    images.map(async (image) => {
      try {
        await image.decode()
      } catch {
        throw new Error('图片未能加载，请检查素材后重试')
      }
    }),
  )

  const { scale, capped } = resolveExportScale(options.width, options.height, options.scale)
  const common = {
    width: options.width,
    height: options.height,
    scale,
    backgroundColor: '#081014',
    timeout: 30000,
  }

  let dataUrl: string
  if (options.format === 'jpg') {
    dataUrl = await domToJpeg(node, { ...common, quality: 0.94 })
  } else if (options.format === 'webp') {
    dataUrl = await domToWebp(node, { ...common, quality: 0.94 })
  } else {
    dataUrl = await domToPng(node, common)
  }
  return { dataUrl, scale, capped }
}

export async function exportPoster(node: HTMLElement, options: RenderOptions) {
  const { dataUrl } = await renderPosterDataUrl(node, options)
  const link = document.createElement('a')
  const extension = options.format === 'jpg' ? 'jpg' : options.format
  link.download = `${safeFileName(options.title || '我的年度软件')}-${safeFileName(options.templateName)}-${options.year}.${extension}`
  link.href = dataUrl
  link.click()
}
