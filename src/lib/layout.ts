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
  /** 条目过多时是否启用紧凑排版（列数 / 字号 / 间距一起收） */
  dense: boolean
}

export function countRows(categories: Category[], columns: number): number {
  const safeColumns = Math.max(1, columns)
  return categories.reduce(
    (total, category) => total + Math.max(1, Math.ceil(category.apps.length / safeColumns)),
    0,
  )
}

const MIN_ICON = 42
const DENSE_ICON = 46

/**
 * 清单类版式的字号缩放。
 *
 * 小票 / 便签是单列行式，行高由字号决定：矮画幅（16:9）放 8 条会顶出纸面，
 * 高画幅（9:16）又只剩一小截纸。按画幅高度估算内容总高，得出 0.55–1.5 的
 * 系数，字号与内边距一起缩放，让纸面始终占画幅的大半。
 */
export function listScale(doc: PosterDoc): number {
  const canvas = getCanvas(doc.ratio)
  const total = doc.categories.reduce((sum, category) => sum + category.apps.length, 0)
  const estimate =
    total * doc.nameSize * 2.9 +
    doc.categories.length * doc.catSize * 2.4 +
    doc.titleSize * 2.4 +
    150
  return Math.max(0.55, Math.min(1.5, (canvas.height * 0.8) / Math.max(1, estimate)))
}

export function computeFit(doc: PosterDoc): LayoutFit {
  const canvas = getCanvas(doc.ratio)
  const baseColumns = doc.columns
  const totalApps = doc.categories.reduce((total, category) => total + category.apps.length, 0)
  const isIndex = doc.templateId === 'index'
  const baseRows = isIndex
    ? Math.max(1, Math.ceil(totalApps / Math.max(1, baseColumns)))
    : countRows(doc.categories, baseColumns)
  const frame = RATIO_FRAME[doc.ratio]
  const chrome = templateChrome(doc.templateId)
  const absolute = chrome.layout === 'absolute'
  // 标题按可用宽度收字号，避免 20–30 字的长标题在 16:9 上直接冲出画布
  const titleRoom =
    canvas.width * (doc.ratio === '16:9' ? 0.78 : doc.ratio === '9:16' ? 0.84 : 0.84)
  const fittedTitleSize = Math.max(
    26,
    Math.min(doc.titleSize, Math.floor(titleRoom / Math.max(6, doc.title.length * 0.98))),
  )

  // 清单类与作品版式按自身规则排版，不用图标尺寸推导；行数再多也不做「溢出」提示
  if (
    doc.templateId === 'receipt' ||
    doc.templateId === 'todo' ||
    doc.templateId === 'coverWall' ||
    doc.templateId === 'shelf'
  ) {
    return {
      columns: 1,
      rows: baseRows,
      iconSize: doc.iconSize,
      titleSize: fittedTitleSize,
      catSize: doc.catSize,
      nameSize: doc.nameSize,
      gapY: 0,
      startY: 0,
      overflow: false,
      shrunk: false,
      dense: false,
    }
  }

  if (doc.templateId === 'elegant') {
    const available = Math.max(120, canvas.height - doc.startY - frame.bottom)
    const metricsFor = (columns: number) => {
      const rowCount = Math.max(countRows(doc.categories, columns), 1)
      const perRow = available / rowCount
      // 先按行高反推图标大小，再让每行正好占满可用高度，避免底部越界或中段挤在一起
      const iconSize = Math.max(
        MIN_ICON,
        Math.min(doc.iconSize, Math.round(perRow - doc.nameSize * 2 - 30)),
      )
      const gapY = Math.max(80, Math.min(480, Math.round(perRow)))
      return { rowCount, perRow, iconSize, gapY, used: gapY * rowCount }
    }
    let columns = doc.columns
    let metrics = metricsFor(columns)
    let tight = metrics.perRow < metrics.iconSize + doc.nameSize * 2 + 10
    const maxColumns = canvas.width < 1200 ? 6 : 8
    // 16:9 等矮画幅放 50–60 条时，6 列会被拆成十几行；先加宽到可用列数再评估
    if (tight && columns < maxColumns) {
      columns = maxColumns
      metrics = metricsFor(columns)
      tight = metrics.perRow < metrics.iconSize + doc.nameSize * 2 + 10
    }
    const dense = columns !== doc.columns || tight || metrics.rowCount >= 6
    const safety = doc.ratio === '9:16' && totalApps >= 20 ? 0.82 : 1
    const manyCategories = doc.categories.length >= 6 && totalApps >= 16
    const sparse = totalApps > 0 && totalApps <= 6 && !['index', 'terminal', 'newspaper', 'receipt', 'todo', 'coverWall', 'shelf', 'tier'].includes(doc.templateId)
    const baseIcon = Math.max(
      MIN_ICON,
      Math.min(
        manyCategories ? (totalApps > 30 ? 40 : 56) : Infinity,
        Math.round((dense ? Math.min(metrics.iconSize, DENSE_ICON) : metrics.iconSize) * safety),
      ),
    )
    const sparseCap = 220
    const iconSize = sparse
      ? Math.max(baseIcon, Math.min(sparseCap, Math.round((canvas.width / Math.max(totalApps, 2)) * 0.6)))
      : baseIcon
    return {
      columns,
      rows: metrics.rowCount,
      iconSize,
      titleSize: fittedTitleSize,
      catSize: doc.catSize,
      nameSize: doc.nameSize,
      gapY: metrics.gapY,
      startY: Math.round(doc.startY + Math.max(0, (available - metrics.used) / 2)),
      overflow: tight,
      shrunk: dense || metrics.iconSize < doc.iconSize,
      dense,
    }
  }

  // 名录模板自带一套按画幅缩放的坐标，不能用通用的标题区高度去推
  const top = isIndex ? doc.startY : chrome.top
  const available = Math.max(120, canvas.height - top - chrome.bottom)
  const label = doc.names ? doc.nameSize + chrome.labelGap : 0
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
    // film / y2k 在 9:16 上是「卡片留白」型版式：跨度 0.51 / 0.55、底部余量 0.165，
    // 放大一档把卡片撑起来；上限仍由 room（每行净高）兜住。
    film: 1.8,
    y2k: 1.8,
  }
  const metricsFor = (columns: number, allowBoost: boolean) => {
    const rows = isIndex
      ? Math.max(1, Math.ceil(totalApps / Math.max(1, columns)))
      : countRows(doc.categories, columns)
    const perRow = available / Math.max(rows, 1)
    const room = perRow - label - 14
    const portraitBoost = allowBoost && doc.ratio === '9:16' ? (PORTRAIT_BOOST[doc.templateId] ?? 1) : 1
    const columnCap = Math.round((canvas.width / Math.max(columns, 1)) * 0.68)
    const preferred = Math.min(Math.round(doc.iconSize * portraitBoost), columnCap)
    const iconSize = Math.max(MIN_ICON, Math.min(preferred, Math.round(room)))
    const needHeight = rows * (iconSize + label + 14)
    return { rows, perRow, iconSize, needHeight, overflow: needHeight > available + 12 }
  }

  let columns = doc.columns
  let metrics = metricsFor(columns, true)
  const baseOverflow = metrics.overflow
  const maxColumns = canvas.width < 1200 ? 6 : 8
  // 条目过多时先加宽到可用列数，并取消 9:16 的放大，避免「越高的画幅反而越挤」
  if (metrics.overflow && columns < maxColumns) {
    columns = maxColumns
    metrics = metricsFor(columns, false)
  } else if (metrics.overflow) {
    // 9:16 不加列，但要把「竖版放大」关掉，否则 60 条会被放大到裁切
    metrics = metricsFor(columns, false)
  }
  // 「行数 ≥ 6 就算密集」只对矮画幅成立：9:16 / 3:4 上 7 行是常态，
  // 按这条判会把 film / y2k / cute 的图标一路压到 MIN_ICON（实测 9:16 下 42px = 画布宽 3.9%），
  // 整张海报反而变空。竖版只按真正的溢出（baseOverflow / 加列）判密集。
  const tall = canvas.height > canvas.width * 1.2
  const dense = baseOverflow || columns !== doc.columns || (!tall && metrics.rows >= 6)
  const safety = doc.ratio === '9:16' && totalApps >= 20 ? 0.82 : 1
  const manyCategories = doc.categories.length >= 6 && totalApps >= 16
  const sparse = totalApps > 0 && totalApps <= 6 && !['index', 'terminal', 'newspaper', 'receipt', 'todo', 'coverWall', 'shelf', 'tier'].includes(doc.templateId)
  const baseIcon = Math.max(
    MIN_ICON,
    Math.min(
      manyCategories ? (totalApps > 30 ? 40 : 56) : Infinity,
      Math.round((dense ? Math.min(metrics.iconSize, DENSE_ICON) : metrics.iconSize) * safety),
    ),
  )
  const sparseCap = doc.templateId === 'magazine' ? 120 : 220
  const iconSize = sparse
    ? Math.max(baseIcon, Math.min(sparseCap, Math.round((canvas.width / Math.max(totalApps, 2)) * 0.6)))
    : baseIcon
  return {
    columns,
    rows: metrics.rows,
    iconSize,
    titleSize: fittedTitleSize,
    catSize: doc.catSize,
    nameSize: doc.nameSize,
    gapY: Math.round(metrics.perRow),
    startY: absolute ? doc.startY : chrome.top,
    overflow: metrics.overflow,
    shrunk: dense || metrics.iconSize < doc.iconSize,
    dense,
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





