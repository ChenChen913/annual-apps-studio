import { getCanvas, getLayoutBounds, RATIO_FRAME } from '../data/ratios'
import { templateChrome } from '../data/templateChrome'
import type { Category, PosterDoc, TemplateId } from '../types'

export type LayoutFit = {
  columns: number
  rows: number
  iconSize: number
  titleSize: number
  catSize: number
  nameSize: number
  /** 模板切换时的推荐行距（仅绝对定位模板使用） */
  gapY: number
  /** 模板切换时的推荐首行 Y（仅绝对定位模板使用） */
  startY: number
  /** 内容在当前画幅下是否仍然装不下 */
  overflow: boolean
  /** 是否因为内容过多而自动缩小了图标 */
  shrunk: boolean
}

export function countRows(categories: Category[], columns: number): number {
  const safeColumns = Math.max(1, columns)
  return categories.reduce(
    (total, category) => total + Math.max(1, Math.ceil(category.apps.length / safeColumns)),
    0,
  )
}

const MIN_ICON = 42

export function computeFit(doc: PosterDoc): LayoutFit {
  const canvas = getCanvas(doc.ratio)
  const columns = doc.columns
  const totalApps = doc.categories.reduce((total, category) => total + category.apps.length, 0)
  const isIndex = doc.templateId === 'index'
  const rows = isIndex
    ? Math.max(1, Math.ceil(totalApps / Math.max(1, columns)))
    : countRows(doc.categories, columns)
  const frame = RATIO_FRAME[doc.ratio]
  const chrome = templateChrome(doc.templateId)
  const absolute = chrome.layout === 'absolute'

  if (doc.templateId === 'elegant') {
    const available = Math.max(120, canvas.height - doc.startY - frame.bottom)
    const rowCount = Math.max(rows, 1)
    const perRow = available / rowCount
    // 先按行高反推图标大小，再让每行正好占满可用高度，避免底部越界或中段挤在一起
    const iconSize = Math.max(
      MIN_ICON,
      Math.min(doc.iconSize, Math.round(perRow - doc.nameSize * 2 - 30)),
    )
    const gapY = Math.max(80, Math.min(480, Math.round(perRow)))
    const used = gapY * rowCount
    return {
      columns,
      rows,
      iconSize,
      titleSize: doc.titleSize,
      catSize: doc.catSize,
      nameSize: doc.nameSize,
      gapY,
      startY: Math.round(doc.startY + Math.max(0, (available - used) / 2)),
      overflow: perRow < iconSize + doc.nameSize * 2 + 10,
      shrunk: iconSize < doc.iconSize,
    }
  }

  // 名录模板自带一套按画幅缩放的坐标，不能用通用的标题区高度去推
  const top = isIndex ? doc.startY : chrome.top
  const available = Math.max(120, canvas.height - top - chrome.bottom)
  const label = doc.names ? doc.nameSize + chrome.labelGap : 0
  const perRow = available / Math.max(rows, 1)
  const room = perRow - label - 14
  // 只对已经验证过「放大后仍能装下」的留白模板做 9:16 放大；
  // pixel / film / brutalist 等绝对定位模板保持原尺寸，避免底部分类被裁切。
  const PORTRAIT_BOOST: Partial<Record<TemplateId, number>> = {
    cute: 1.6,
    journal: 1.6,
    magazine: 1.6,
    newspaper: 1.5,
    minimal: 1.6,
    pixel: 1.8,
    cyber: 1.8,
  }
  const portraitBoost = doc.ratio === '9:16' ? (PORTRAIT_BOOST[doc.templateId] ?? 1) : 1
  const columnCap = Math.round((canvas.width / Math.max(columns, 1)) * 0.68)
  const preferred = Math.min(Math.round(doc.iconSize * portraitBoost), columnCap)
  const iconSize = Math.max(MIN_ICON, Math.min(preferred, Math.round(room)))
  const needHeight = rows * (iconSize + label + 14)
  return {
    columns,
    rows,
    iconSize,
    titleSize: doc.titleSize,
    catSize: doc.catSize,
    nameSize: doc.nameSize,
    gapY: Math.round(perRow),
    startY: absolute ? doc.startY : chrome.top,
    overflow: needHeight > available + 12,
    shrunk: iconSize < doc.iconSize,
  }
}

/** 画幅与模板共同决定的面板参数范围。直接复用 sanitizeDoc 的上下限，保证 UI 与数据模型只有一套范围。 */
export function sliderBounds(ratio: PosterDoc['ratio']) {
  const bounds = getLayoutBounds(ratio)
  return {
    columns: { min: bounds.columns[0], max: bounds.columns[1], step: 1 },
    iconSize: { min: bounds.iconSize[0], max: bounds.iconSize[1], step: 1 },
    gapY: { min: bounds.gapY[0], max: bounds.gapY[1], step: 1 },
    startY: { min: bounds.startY[0], max: bounds.startY[1], step: 1 },
    startX: { min: bounds.startX[0], max: bounds.startX[1], step: 1 },
    gapX: { min: bounds.gapX[0], max: bounds.gapX[1], step: 1 },
    titleSize: { min: bounds.titleSize[0], max: bounds.titleSize[1], step: 1 },
    catSize: { min: bounds.catSize[0], max: bounds.catSize[1], step: 1 },
    nameSize: { min: bounds.nameSize[0], max: bounds.nameSize[1], step: 1 },
  }
}

