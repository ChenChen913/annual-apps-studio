import {
  CONTENT_KINDS,
  type ContentKindSpec,
  type ContentLayoutId,
} from '../data/contentKinds'
import { TEMPLATES, getTemplate } from '../data/templates'
import type { ContentKind, TemplateId } from '../types'

/**
 * 内容 × 模板的兼容契约。
 *
 * 这里只表达「设计上是否为这类内容准备过」，不阻止任何组合：
 * - native：该内容的默认版式；
 * - recommended：该内容明确推荐的风格；
 * - fallback：可以渲染，但字段或版式会降级，需要手动微调；
 * - coerced：AI 请求的模板被结构性规则替换成了别的模板。
 *
 * UI 用 templateCompatibility() 给卡片打「适配 / 需微调」，
 * AI 用 resolveTemplateRequest() 得到 requested → applied 的显式解释。
 */
export type TemplateFitLevel = 'native' | 'recommended' | 'fallback' | 'coerced'

export type TemplateCompatibility = {
  templateId: TemplateId
  level: TemplateFitLevel
  label: '原生' | '适配' | '需微调' | '已替换'
  reason: string
  adjustments: string[]
}

export type TemplateResolution = TemplateCompatibility & {
  requested: string | null
  applied: TemplateId
  appliedName: string
  changed: boolean
}

export const TEMPLATE_LAYOUT: Record<TemplateId, ContentLayoutId> = {
  elegant: 'grid',
  index: 'index',
  pixel: 'grid',
  cute: 'grid',
  magazine: 'grid',
  minimal: 'grid',
  cyber: 'grid',
  journal: 'grid',
  brutalist: 'grid',
  terminal: 'grid',
  y2k: 'grid',
  film: 'grid',
  newspaper: 'grid',
  receipt: 'list',
  todo: 'list',
  coverWall: 'coverWall',
  shelf: 'shelf',
}

export const LAYOUT_LABEL: Record<ContentLayoutId, string> = {
  grid: '图标网格',
  index: '索引网格',
  tier: '分档榜单',
  list: '清单行式',
  coverWall: '封面墙',
  shelf: '书脊货架',
}

const KIND_LAYOUT_LOSS: Partial<Record<ContentKind, string>> = {
  creators: '网址不再单列，头像会按图标网格重排',
  list: '勾选框与完成进度不再显示',
  films: '2:3 封面会被裁成方形图标',
  books: '书脊会被摊平成方形图标',
  music: '专辑封面会被裁成方形图标',
}

const TEMPLATE_ID_SET = new Set<string>(TEMPLATES.map((template) => template.id))

function recommendedNames(spec: ContentKindSpec): string {
  return spec.recommendedThemes.map((id) => getTemplate(id).name).join(' / ')
}

function layoutNames(spec: ContentKindSpec): string {
  return spec.layouts.map((id) => LAYOUT_LABEL[id]).join(' / ')
}

/** 当前已应用模板的兼容等级；不判断 AI 的 requested → applied。 */
export function templateCompatibility(kind: ContentKind, templateId: TemplateId): TemplateCompatibility {
  const spec = CONTENT_KINDS[kind]
  const template = getTemplate(templateId)
  const base = spec.defaultTemplate

  if (templateId === base) {
    return {
      templateId,
      level: 'native',
      label: '原生',
      reason:
        kind === 'tier'
          ? '榜单由专用分档版式渲染，templateId 只作为合法占位，不参与外观。'
          : `这是「${spec.name}」的默认版式。`,
      adjustments: [],
    }
  }

  if (spec.recommendedThemes.includes(templateId)) {
    return {
      templateId,
      level: 'recommended',
      label: '适配',
      reason: `「${template.name}」是为「${spec.name}」明确推荐的风格。`,
      adjustments: [],
    }
  }

  const layout = TEMPLATE_LAYOUT[templateId]
  const declared = spec.layouts.includes(layout)
  const loss = KIND_LAYOUT_LOSS[kind]
  const reason = declared
    ? `「${template.name}」是${LAYOUT_LABEL[layout]}版式，不在「${spec.name}」的推荐风格里；${loss ?? '字段会按当前版式重排'}。`
    : `「${template.name}」是${LAYOUT_LABEL[layout]}版式，而「${spec.name}」声明的是${layoutNames(spec)}；字段可能对不上，需要手动微调。`

  return {
    templateId,
    level: 'fallback',
    label: '需微调',
    reason,
    adjustments: [
      `优先使用 ${recommendedNames(spec)}`,
      loss ?? `检查「${spec.entryLabel}」的字段是否完整展示`,
    ],
  }
}

/** AI brief 的模板解析：保留原有的结构性替换规则，但把替换原因显式返回。 */
export function resolveTemplateRequest(kind: ContentKind, requested: unknown): TemplateResolution {
  const spec = CONTENT_KINDS[kind]
  const requestedId =
    typeof requested === 'string' && TEMPLATE_ID_SET.has(requested)
      ? (requested as TemplateId)
      : null
  const requestedLabel = typeof requested === 'string' ? requested : null
  const base = spec.defaultTemplate
  let applied: TemplateId

  if (kind === 'tier') {
    applied = base
  } else if (kind === 'creators') {
    // 名录专用索引排版；其他风格不参与 AI 的默认入口，手动 UI 仍可选。
    applied = 'index'
  } else {
    applied = requestedId ?? base
    if (applied === 'index') applied = base
    if (kind === 'list') applied = applied === 'receipt' ? 'receipt' : 'todo'
  }

  const compatibility = templateCompatibility(kind, applied)
  const changed = Boolean(requestedLabel && requestedLabel !== applied)
  const invalid = Boolean(requestedLabel && !requestedId)

  if (changed || invalid) {
    const requestedName = requestedId ? getTemplate(requestedId).name : requestedLabel
    return {
      ...compatibility,
      level: 'coerced',
      label: '已替换',
      requested: requestedLabel,
      applied,
      appliedName: getTemplate(applied).name,
      changed: true,
      reason: invalid
        ? `template「${requestedName}」不在可用模板里；已用「${getTemplate(applied).name}」。`
        : `请求的「${requestedName}」不适用于「${spec.name}」；已用「${getTemplate(applied).name}」。`,
      adjustments: [
        `如果要指定风格，请使用：${recommendedNames(spec)}`,
        ...compatibility.adjustments,
      ],
    }
  }

  return {
    ...compatibility,
    requested: requestedLabel,
    applied,
    appliedName: getTemplate(applied).name,
    changed: false,
  }
}

/** 当前内容可推荐的全部模板；给 schema / 调试面板共用。 */
export function recommendedThemes(kind: ContentKind): TemplateId[] {
  return CONTENT_KINDS[kind].recommendedThemes
}

/** 给 AI schema 用的紧凑矩阵，不展开 17 × 7 条长文案。 */
export function templateRules(kind: ContentKind) {
  const spec = CONTENT_KINDS[kind]
  return {
    kind,
    layouts: spec.layouts,
    defaultTemplate: spec.defaultTemplate,
    recommendedThemes: spec.recommendedThemes,
    nonRecommendedThemes: TEMPLATES.map((template) => template.id).filter(
      (id) => !spec.recommendedThemes.includes(id) && id !== 'index',
    ),
  }
}
