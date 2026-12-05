import { computeFit } from './layout'
import type { PosterDoc } from '../types'

export type AiAdjustmentField = 'items' | 'groups' | 'ratio' | 'template' | 'title'

export type AiAdjustment = {
  field: AiAdjustmentField
  label: string
  hint: string
}

export type AiLayoutDiagnostics = {
  ratio: PosterDoc['ratio']
  groups: number
  items: number
  columns: number
  rows: number
  /** 是否超出当前画幅可用高度；包含 DOM 实测越界 */
  overflow: boolean
  /** 是否因内容过多自动缩小图标 */
  shrunk: boolean
  /** 是否启用紧凑排版 */
  dense: boolean
  /** 具体原因，按严重程度排列 */
  reasons: string[]
  /** 可通过 brief 调整的字段，避免只报错不给出路 */
  adjustments: AiAdjustment[]
  /** DOM 实测越过海报边界的条目；没有越界时为 0 */
  escaped: number
  escapedExamples: string[]
}

const ESCAPE_SELECTORS =
  '.app, .tm-app, .idx2-cell, .jp-item, .tier-item, .todo-item, .receipt-row, .cover-card, .shelf-book'

function pushAdjustment(list: AiAdjustment[], adjustment: AiAdjustment) {
  if (!list.some((item) => item.field === adjustment.field)) list.push(adjustment)
}

/** 真实 DOM 越界检测；只在浏览器渲染完成后调用。 */
export function inspectPosterOverflow(node: HTMLElement): { escaped: number; examples: string[] } {
  const box = node.getBoundingClientRect()
  const escaped: string[] = []
  node.querySelectorAll(ESCAPE_SELECTORS).forEach((element) => {
    const rect = element.getBoundingClientRect()
    if (rect.height === 0 && rect.width === 0) return
    if (rect.bottom > box.bottom + 1 || rect.right > box.right + 1 || rect.left < box.left - 1) {
      escaped.push(element.className)
    }
  })
  return { escaped: escaped.length, examples: Array.from(new Set(escaped)).slice(0, 3) }
}

/**
 * 把 computeFit 的结果翻译成 Agent 能行动的诊断。
 * `escaped` 来自 DOM 实测，用来补上 computeFit 对清单 / 封面墙等版式的估算盲区。
 */
export function diagnoseLayout(
  doc: PosterDoc,
  escaped: { escaped: number; examples: string[] } = { escaped: 0, examples: [] },
): AiLayoutDiagnostics {
  const fit = computeFit(doc)
  const groups = doc.categories.length
  const items = doc.categories.reduce((total, category) => total + category.apps.length, 0)
  const hasEscaped = escaped.escaped > 0
  const overflow = fit.overflow || hasEscaped
  const reasons: string[] = []
  const adjustments: AiAdjustment[] = []

  if (fit.overflow) {
    reasons.push(`内容约 ${fit.rows} 行，超出当前画幅的可用高度`)
  }
  if (hasEscaped) {
    reasons.push(`实测有 ${escaped.escaped} 个条目越过海报边界`)
  }
  if (fit.shrunk) {
    reasons.push(`内容较多，图标已自动缩小到 ${fit.iconSize}px`)
  }
  if (fit.dense) {
    reasons.push('已启用紧凑排版，列数、字号或间距被压缩')
  }
  if (items > 30) {
    reasons.push(`当前 ${items} 条，超过 30 条时版面会明显变密`)
  }
  if (groups >= 6 && items >= 16) {
    reasons.push(`当前 ${groups} 组 / ${items} 条，分组标题也占用纵向空间`)
  }
  if (doc.title.length > 24 && fit.titleSize < doc.titleSize) {
    reasons.push(`标题 ${doc.title.length} 字，标题字号已从 ${doc.titleSize} 收到 ${fit.titleSize}`)
  }

  if (overflow || fit.shrunk || fit.dense || items > 30) {
    pushAdjustment(adjustments, {
      field: 'items',
      label: '减少条目',
      hint: `当前 ${items} 条；先减到 30 条以内，或把长尾合并为一组`,
    })
    pushAdjustment(adjustments, {
      field: 'template',
      label: '换更宽松的版式',
      hint: '封面墙 / 书脊 / 清单版式对条目密度的容忍度不同，可先换模板再导一次',
    })
    pushAdjustment(adjustments, {
      field: 'ratio',
      label: '换画幅',
      hint: '条目多时优先试 16:9 或 4:5；9:16 的可用高度更少',
    })
  }
  if (groups >= 6) {
    pushAdjustment(adjustments, {
      field: 'groups',
      label: '合并分组',
      hint: `当前 ${groups} 组；把同义分组合并，或减少分类标题`,
    })
  }
  if (doc.title.length > 24 && fit.titleSize < doc.titleSize) {
    pushAdjustment(adjustments, {
      field: 'title',
      label: '缩短标题',
      hint: `当前 ${doc.title.length} 字；标题控制在 24 字内更稳定`,
    })
  }

  return {
    ratio: doc.ratio,
    groups,
    items,
    columns: fit.columns,
    rows: fit.rows,
    overflow,
    shrunk: fit.shrunk,
    dense: fit.dense,
    reasons,
    adjustments,
    escaped: escaped.escaped,
    escapedExamples: escaped.examples,
  }
}
