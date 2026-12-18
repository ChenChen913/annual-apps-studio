import { defaultFontPairing } from '../data/fonts'
import { BACKGROUNDS, BACKGROUND_MAP } from '../data/backgrounds'
import {
  CONTENT_KINDS,
  CONTENT_KIND_LIST,
  type ContentKindSpec,
  type ContentLayoutId,
} from '../data/contentKinds'
import { RATIOS, getCanvas, type RatioId } from '../data/ratios'
import { TEMPLATES, getTemplate, resolveTemplateLayout } from '../data/templates'
import type {
  AppItem,
  Category,
  ContentKind,
  ExportFormat,
  PosterDoc,
  PosterFooter,
  TemplateId,
} from '../types'
import { renderPosterDataUrl } from './export'
import { pickInk } from './contrast'
import { uid } from './id'
import { assertDataImageSize } from './limits'
import { matchLibraryIcon } from './iconMatch'
import { diagnoseLayout, inspectPosterOverflow, type AiLayoutDiagnostics } from './layoutDiagnostics'
import { sanitizeDoc } from './project'
import { resolveTemplateRequest, templateRules, type TemplateResolution } from './templateCompatibility'
import { usePosterStore } from '../store/posterStore'

/**
 * AI 接口的输入是「简化 brief」，不是完整的 PosterDoc。
 *
 * 调用方（外部 AI Agent）只需要决定讲什么、有哪些条目、大概要什么风格；
 * 布局、字号、行列、校验都交给项目本身。这样 AI 不必理解 30 多个排版字段，
 * 也不会因为漏字段把海报弄坏。
 */
export type AiItem = {
  name: string
  /** 一句话备注 / 推荐语；榜单里是「一句话理由」 */
  note?: string
  /** 作者 / 导演 / 歌手 */
  subtitle?: string
  /** 0–5，作品类与软件类可用 */
  rating?: number
  /** 封面或图标，必须是 data:image/...；也接受 icon / iconSrc 别名 */
  cover?: string
  icon?: string
  iconSrc?: string
  /** 内置图标 id，仅年度软件 / 名录常用 */
  libraryId?: string
  /** 作品发布年 */
  year?: number
  /** 封面裁切焦点 0–100 */
  focusX?: number
  focusY?: number
  /** 清单是否已完成 */
  done?: boolean
  /** 最多 3 个短标签 */
  tags?: string[]
}

export type AiGroup = {
  name?: string
  items?: AiItem[]
  /** 项目内部字段名，作为 items 的别名 */
  apps?: AiItem[]
}

export type AiBrief = {
  strictLayout?: boolean
  /** 七类内容之一 */
  kind: ContentKind
  title?: string
  year?: number
  /** 风格 id；不传则用该内容类型的默认版式 */
  template?: TemplateId
  /** template 的别名 */
  style?: TemplateId
  ratio?: RatioId
  groups?: AiGroup[]
  /** groups 的别名 */
  categories?: AiGroup[]
  /** 只有一组时的快捷写法 */
  items?: AiItem[]
  groupName?: string
  footer?: Partial<PosterFooter>
  /** 背景 id，例如 forest / paper / midnight */
  background?: string
  /** 自定义背景图，必须是 data:image/... */
  backgroundImage?: string
  /** 作品类没给封面时，是否自动生成抽象封面；默认 true */
  autoCover?: boolean
  dim?: number
  color?: string
  names?: boolean
  showMeta?: boolean
  shadow?: boolean
  iconShape?: 'squircle' | 'circle'
}

export type AiRenderOptions = {
  format?: ExportFormat
  /** 1–3 倍，默认 1；2 倍适合高清分享 */
  scale?: 1 | 2 | 3
}

export type AiRenderResult = {
  dataUrl: string
  width: number
  height: number
  scale: number
  capped: boolean
  doc: PosterDoc
  /** requested → applied 的模板结果，以及布局告警；不阻断渲染 */
  diagnostics: AiDiagnostics
}

export type AiDiagnostics = {
  template: TemplateResolution
  layout: AiLayoutDiagnostics
  warnings: string[]
}

const MAX_GROUPS = 24
const MAX_ITEMS = 120

const RATIO_IDS = new Set<string>(RATIOS.map((ratio) => ratio.id))

function dataImage(value: unknown, kind: 'icon' | 'cover' | 'background' = 'icon'): string | null {
  if (typeof value !== 'string' || !value.startsWith('data:image/')) return null
  assertDataImageSize(value, kind)
  return value
}

const COVER_PALETTES: [string, string, string][] = [
  ['#101d2b', '#2f5d62', '#e9c46a'],
  ['#2b1b1f', '#6d2e46', '#f2cc8f'],
  ['#0b1320', '#1d3f6e', '#7bdff2'],
  ['#1d2a20', '#4f6d4a', '#e8b4b8'],
  ['#221a12', '#7a4e2d', '#f2e8cf'],
  ['#141414', '#3d3d3d', '#e63946'],
]

function hashText(value: string): number {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  return hash
}

/**
 * AI 没给封面时，用标题确定一张抽象封面。
 * 不引入外部图片、不伪造真实封面，只让空封面墙不至于只剩一个字。
 */
function autoCover(name: string): string {
  const hash = hashText(name || 'untitled')
  const [deep, mid, accent] = COVER_PALETTES[hash % COVER_PALETTES.length]
  const cx = 90 + (hash % 220)
  const cy = 120 + (hash % 260)
  const radius = 90 + (hash % 110)
  const bandY = 300 + (hash % 170)
  const lean = (hash % 2 ? 1 : -1) * (30 + (hash % 70))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="${deep}"/><stop offset="1" stop-color="${mid}"/>
</linearGradient>
<linearGradient id="a" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="${accent}" stop-opacity="0.95"/><stop offset="1" stop-color="${accent}" stop-opacity="0.12"/>
</linearGradient>
</defs>
<rect width="400" height="600" fill="url(#g)"/>
<circle cx="${cx}" cy="${cy}" r="${radius}" fill="url(#a)" opacity="0.9"/>
<rect x="${-40 + lean}" y="${bandY}" width="480" height="${26 + (hash % 26)}" fill="${accent}" opacity="0.55" transform="rotate(${lean / 6} 200 ${bandY})"/>
<rect x="0" y="520" width="400" height="80" fill="${deep}" opacity="0.55"/>
<circle cx="330" cy="80" r="4" fill="${accent}" opacity="0.9"/>
<circle cx="350" cy="104" r="4" fill="${accent}" opacity="0.6"/>
<circle cx="310" cy="104" r="4" fill="${accent}" opacity="0.4"/>
</svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (char) => {
    const entities: Record<string, string> = {
      '<': '&lt;',
      '>': '&gt;',
      '&': '&amp;',
      '"': '&quot;',
      "'": '&apos;',
    }
    return entities[char]
  })
}

/** 创作者没给头像时，用名字首字做一张渐变头像，比灰色空圆更容易辨认。 */
function autoAvatar(name: string): string {
  const hash = hashText(name || 'untitled')
  const [deep, mid, accent] = COVER_PALETTES[hash % COVER_PALETTES.length]
  const initial = escapeXml((name.trim() || '?').slice(0, 1).toUpperCase())
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="${deep}"/><stop offset="1" stop-color="${mid}"/>
</linearGradient>
</defs>
<rect width="400" height="400" fill="url(#g)"/>
<circle cx="${80 + (hash % 240)}" cy="${80 + (hash % 180)}" r="${100 + (hash % 90)}" fill="${accent}" opacity="0.32"/>
<circle cx="${280 - (hash % 120)}" cy="${300 - (hash % 80)}" r="${70 + (hash % 60)}" fill="#ffffff" opacity="0.08"/>
<text x="200" y="252" text-anchor="middle" font-family="Arial, 'Microsoft YaHei', sans-serif" font-size="168" font-weight="700" fill="#ffffff" opacity="0.92">${initial}</text>
</svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

function textValue(value: unknown, max: number, field: string): string {
  if (typeof value !== 'string') return ''
  if (value.length > max) throw new Error(field + '超过 ' + max + ' 字，请缩短后再渲染')
  return value
}

function numberValue(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

function buildItem(input: AiItem, kind: ContentKind, allowAutoCover: boolean): AppItem | null {
  if (!input || typeof input !== 'object') return null
  const name = textValue(input.name, 30, '条目名称').trim()
  const explicitLibraryId = typeof input.libraryId === 'string' ? input.libraryId : null
  const explicitIcon =
    dataImage(input.cover, 'cover') ?? dataImage(input.icon, 'icon') ?? dataImage(input.iconSrc, 'icon')
  const isWork = kind === 'films' || kind === 'books' || kind === 'music'
  const iconSrc =
    explicitIcon ??
    (allowAutoCover && isWork && name
      ? autoCover(name)
      : allowAutoCover && kind === 'creators' && name
        ? autoAvatar(name)
        : null)
  const libraryId =
    explicitLibraryId ??
    (allowAutoCover && !explicitIcon && (kind === 'apps' || kind === 'tier') && name
      ? matchLibraryIcon(name)
      : null)
  if (!name && !libraryId && !iconSrc) return null

  const tags = Array.isArray(input.tags)
    ? input.tags
        .filter((tag): tag is string => typeof tag === 'string')
        .map((tag) => textValue(tag.trim(), 12, '标签'))
        .filter(Boolean)
    : []
  if (tags.length > 3) throw new Error('每项最多 3 个标签')

  const rawYear = typeof input.year === 'number' ? input.year : Number(input.year)
  const year = Number.isFinite(rawYear) && rawYear > 0 ? Math.min(2999, Math.round(rawYear)) : null

  return {
    id: uid('app'),
    name: name || '未命名',
    libraryId: kind === 'apps' || kind === 'creators' || kind === 'tier' ? libraryId : null,
    iconSrc,
    note: textValue(input.note, CONTENT_KINDS[kind].noteMax, '备注'),
    rating: Math.round(numberValue(input.rating, 0, 0, 5)),
    tags,
    subtitle: textValue(input.subtitle, 30, '副标题'),
    year,
    focusX: Math.round(numberValue(input.focusX, 50, 0, 100)),
    focusY: Math.round(numberValue(input.focusY, 50, 0, 100)),
    done: input.done === true,
  }
}

function buildCategories(brief: AiBrief, base: PosterDoc): Category[] {
  const groups = Array.isArray(brief.groups)
    ? brief.groups
    : Array.isArray(brief.categories)
      ? brief.categories
      : Array.isArray(brief.items) && brief.items.length
        ? [{ name: brief.groupName || '精选', items: brief.items }]
        : null

  if (!groups || !groups.length) return base.categories
  if (groups.length > MAX_GROUPS) throw new Error(`分组最多 ${MAX_GROUPS} 个`)

  let total = 0
  const categories = groups.map((group, index) => {
    if (!group || typeof group !== 'object') {
      return { id: uid('cat'), name: `第 ${index + 1} 组`, apps: [] }
    }
    const items = Array.isArray(group.items) ? group.items : Array.isArray(group.apps) ? group.apps : []
    total += items.length
    const apps = items
      .map((item) => buildItem(item, brief.kind, brief.autoCover !== false))
      .filter((item): item is AppItem => item !== null)
    return {
      id: uid('cat'),
      name: textValue(group.name, 20, '分类名称').trim() || `第 ${index + 1} 组`,
      apps,
    }
  })

  if (total > MAX_ITEMS) throw new Error(`条目最多 ${MAX_ITEMS} 条`)
  return categories
}

/**
 * 把 AI 的简化 brief 归一化成项目内部可直接导入的 PosterDoc。
 * 这里会主动调用 sanitizeDoc，保证 AI 漏字段 / 传错类型时仍能生成合法海报。
 */
function createAiDoc(brief: AiBrief): { doc: PosterDoc; template: TemplateResolution } {
  if (!brief || typeof brief !== 'object') throw new Error('brief 必须是 JSON 对象')
  if (!brief.kind || !Object.prototype.hasOwnProperty.call(CONTENT_KINDS, brief.kind)) {
    throw new Error(`kind 必须是：${CONTENT_KIND_LIST.map((kind) => kind.id).join(' / ')}`)
  }

  const base = CONTENT_KINDS[brief.kind].createBlank()
  const template = resolveTemplateRequest(brief.kind, brief.template ?? brief.style)
  const templateId = template.applied
  const ratio: RatioId =
    typeof brief.ratio === 'string' && RATIO_IDS.has(brief.ratio) ? brief.ratio : base.ratio
  const categories = buildCategories(brief, base)
  const layout = resolveTemplateLayout(templateId, ratio, categories)

  const footerInput = brief.footer && typeof brief.footer === 'object' ? brief.footer : undefined
  const backgroundImage = dataImage(brief.backgroundImage, 'background')
  const templateDef = getTemplate(templateId)
  const appearance = brief.kind === 'apps' ? templateDef.defaults : base
  const background =
    typeof brief.background === 'string' && BACKGROUND_MAP.has(brief.background)
      ? brief.background
      : brief.kind === 'apps'
        ? templateDef.recommendBg
        : base.bg
  const pickedBackground = BACKGROUND_MAP.get(background)
  const dim = numberValue(
    brief.dim,
    pickedBackground?.light ? Math.min(appearance.dim, templateDef.chrome.paper ? 0 : 12) : appearance.dim,
    0,
    65,
  )
  // 背景亮暗和文字颜色不匹配时自动翻转；与界面共用 lib/contrast 的同一份实现，
  // 避免「AI 出图好看、界面点出来难看」（SPEC §3.1）。
  const inkDecision = pickInk(appearance.color, {
    paper: templateDef.chrome.paper ? templateDef.chrome.paperColor : undefined,
    bgLight: backgroundImage ? undefined : pickedBackground?.light,
    dim,
  })
  const color = inkDecision.color

  const doc: PosterDoc = {
    ...base,
    ...layout,
    kind: brief.kind,
    title: typeof brief.title === 'string' ? textValue(brief.title, 60, '标题') : base.title,
    year:
      typeof brief.year === 'number' && Number.isFinite(brief.year)
        ? Math.min(2999, Math.max(1970, Math.round(brief.year)))
        : base.year,
    footer: { ...base.footer, ...footerInput },
    templateId,
    ratio,
    exportFormat: 'png',
    categories,
    bg: backgroundImage ? 'custom' : background,
    fontPairing: brief.kind === 'apps' ? defaultFontPairing(templateId) : base.fontPairing,
    followTemplateBg: brief.kind === 'apps' && !brief.background && !backgroundImage,
    customBg: backgroundImage,
    color: typeof brief.color === 'string' ? brief.color : color,
    dim,
    names: typeof brief.names === 'boolean' ? brief.names : base.names,
    shadow: typeof brief.shadow === 'boolean' ? brief.shadow : appearance.shadow,
    showMeta: typeof brief.showMeta === 'boolean' ? brief.showMeta : base.showMeta,
    iconShape: brief.iconShape === 'circle' ? 'circle' : base.iconShape,
  }

  return { doc: sanitizeDoc(doc), template }
}

export function buildAiDoc(brief: AiBrief): PosterDoc {
  return createAiDoc(brief).doc
}

function diagnosticWarnings(template: TemplateResolution, layout: AiLayoutDiagnostics): string[] {
  const warnings: string[] = []
  if (template.level === 'fallback' || template.level === 'coerced') {
    warnings.push(template.reason)
  }
  warnings.push(...layout.reasons)
  return Array.from(new Set(warnings))
}

/** 和渲染同源的诊断：模板替换原因 + 布局溢出 / 收缩 / 密集原因。 */
export function buildAiPoster(brief: AiBrief): {
  doc: PosterDoc
  diagnostics: AiDiagnostics
} {
  const { doc, template } = createAiDoc(brief)
  const layout = diagnoseLayout(doc)
  return {
    doc,
    diagnostics: {
      template,
      layout,
      warnings: diagnosticWarnings(template, layout),
    },
  }
}

/** 把 brief 导入页面、等 React 渲染完，再把海报 DOM 栅格化成 data URL。 */
export async function renderAiPoster(
  brief: AiBrief,
  options: AiRenderOptions = {},
): Promise<AiRenderResult> {
  const built = buildAiPoster(brief)
  const doc = built.doc
  const imported = usePosterStore.getState().importDoc(doc)
  if (!imported) throw new Error('海报文档校验失败，请检查 brief')

  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setTimeout(resolve, 40))
    })
  })
  await document.fonts.ready

  const node = document.querySelector<HTMLElement>('.preview-frame .poster')
  if (!node) throw new Error('页面上找不到海报节点')

  await Promise.all(Array.from(node.querySelectorAll('img'), (image) => image.decode().catch(() => null)))
  const measured = inspectPosterOverflow(node)
  if (measured.blocked || (brief.strictLayout && measured.message))
    throw new Error(measured.message || '海报未就绪')
  const layout = diagnoseLayout(doc, measured)
  const diagnostics: AiDiagnostics = {
    template: built.diagnostics.template,
    layout,
    warnings: diagnosticWarnings(built.diagnostics.template, layout),
  }

  const current = usePosterStore.getState().doc
  const canvas = getCanvas(current.ratio)
  const format: ExportFormat =
    options.format === 'jpg' || options.format === 'webp' ? options.format : 'png'
  const requestedScale = options.scale === 2 || options.scale === 3 ? options.scale : 1
  const poster = await renderPosterDataUrl(node, {
    scale: requestedScale,
    width: canvas.width,
    height: canvas.height,
    format,
  })

  return {
    dataUrl: poster.dataUrl,
    width: Math.round(canvas.width * poster.scale),
    height: Math.round(canvas.height * poster.scale),
    scale: poster.scale,
    capped: poster.capped,
    doc: current,
    diagnostics,
  }
}

export type AiSchema = {
  name: string
  version: number
  endpoint: string
  description: string
  briefFields: Record<string, string>
  itemFields: Record<string, string>
  renderOptions: Record<string, string>
  contentKinds: Array<{
    id: ContentKind
    name: string
    summary: string
    sectionLabel: string
    entryLabel: string
    noteLabel: string
    noteMax: number
    showRating: boolean
    showCover: boolean
    showSubtitle: boolean
    showChecklist: boolean
    defaultTemplate: TemplateId
    layouts: ContentLayoutId[]
    recommendedThemes: TemplateId[]
    /** 兼容旧字段：与 recommendedThemes 相同 */
    suggestedTemplates: TemplateId[]
  }>
  templateMatrix: Array<{
    kind: ContentKind
    layouts: ContentLayoutId[]
    defaultTemplate: TemplateId
    recommendedThemes: TemplateId[]
    nonRecommendedThemes: TemplateId[]
  }>
  templates: Array<{ id: TemplateId; name: string; description: string; tags: string[] }>
  ratios: Array<{ id: RatioId; name: string; width: number; height: number; hint: string }>
  backgrounds: Array<{ id: string; name: string; family: string; light: boolean }>
  limits: Record<string, number>
  examples: AiBrief[]
}

function kindInfo(spec: ContentKindSpec) {
  return {
    id: spec.id,
    name: spec.name,
    summary: spec.summary,
    sectionLabel: spec.sectionLabel,
    entryLabel: spec.entryLabel,
    noteLabel: spec.noteLabel,
    noteMax: spec.noteMax,
    showRating: spec.showRating,
    showCover: spec.showCover,
    showSubtitle: spec.showSubtitle,
    showChecklist: spec.showChecklist,
    defaultTemplate: spec.defaultTemplate,
    layouts: spec.layouts,
    recommendedThemes: spec.recommendedThemes,
    suggestedTemplates: spec.recommendedThemes,
  }
}

const BOOKS_EXAMPLE: AiBrief = {
  kind: 'books',
  title: '2026 年我最喜欢的书',
  year: 2026,
  template: 'shelf',
  ratio: '4:5',
  groups: [
    {
      name: '文学',
      items: [
        {
          name: '百年孤独',
          subtitle: '加西亚·马尔克斯',
          rating: 5,
          note: '多年以后，仍然会想起那个下午。',
        },
        { name: '献给阿尔吉侬的花束', subtitle: '丹尼尔·凯斯', rating: 5, note: '聪明以后，才看懂温柔。' },
        { name: '长日将尽', subtitle: '石黑一雄', rating: 4, note: '克制比告白更响。' },
      ],
    },
    {
      name: '非虚构',
      items: [
        { name: '置身事内', subtitle: '兰小欢', rating: 5, note: '把宏大叙事拆成账本。' },
        {
          name: '也许你该找个人聊聊',
          subtitle: '洛莉·戈特利布',
          rating: 4,
          note: '咨询室里的每个人都像自己。',
        },
        { name: '人类简史', subtitle: '尤瓦尔·赫拉利', rating: 4, note: '重新看一遍习以为常的秩序。' },
      ],
    },
  ],
}

const MUSIC_EXAMPLE: AiBrief = {
  kind: 'music',
  title: '2026 年我反复播放的专辑',
  year: 2026,
  template: 'coverWall',
  ratio: '4:5',
  groups: [
    {
      name: '华语',
      items: [
        { name: '冀西南林路行', subtitle: '万能青年旅店', note: '适合在北方冬天的长途车上听。' },
        { name: '丑奴儿', subtitle: '草东没有派对', note: '把不甘心唱得很整齐。' },
        { name: '爱的呼唤', subtitle: '郭顶', note: '一张适合整张循环的唱片。' },
      ],
    },
    {
      name: '欧美',
      items: [
        { name: 'Random Access Memories', subtitle: 'Daft Punk', note: '十年后仍然像来自未来。' },
        { name: 'Blonde', subtitle: 'Frank Ocean', note: '深夜、耳机、不要说话。' },
        { name: 'In Rainbows', subtitle: 'Radiohead', note: '每一层音色都值得再听一遍。' },
      ],
    },
  ],
}

const TIER_EXAMPLE: AiBrief = {
  kind: 'tier',
  title: '2026 年我的 AI 工具榜单',
  year: 2026,
  groups: [
    {
      name: 'S',
      items: [
        { name: 'Claude Code', note: '改稿不乱动结构' },
        { name: 'ChatGPT', note: '日常问题第一入口' },
      ],
    },
    {
      name: 'A',
      items: [
        { name: 'Cursor', note: '补全和重构都稳' },
        { name: '豆包', note: '中文资料整理快' },
      ],
    },
    {
      name: 'B',
      items: [{ name: 'Notion AI', note: '适合已有工作流' }],
    },
  ],
}

export const AI_EXAMPLES: AiBrief[] = [BOOKS_EXAMPLE, MUSIC_EXAMPLE, TIER_EXAMPLE]

export function getAiSchema(): AiSchema {
  return {
    name: 'annual-apps-studio',
    version: 1,
    endpoint: 'POST /api/render',
    description: '把一份简化 brief 渲染成年海报。调用方负责理解用户意图，项目负责排版、配色、字体与导出。',
    briefFields: {
      kind: '必填。七类内容之一，见 contentKinds。',
      strictLayout: 'true 时拒绝文字截断、遮挡或越界的结果。',
      title: '海报标题，最多 60 字。',
      year: '年份，1970–2999。',
      template: '风格 id，见 templates；不传则用该内容类型的默认版式。',
      style: 'template 的别名。',
      ratio: '画幅 id，见 ratios。',
      groups: '分组数组，每组 { name, items }；最多 24 组。',
      categories: 'groups 的别名。',
      items: '只有一组时的快捷写法。',
      groupName: '只有一组且未写 groups 时的组名。',
      footer: '页脚文案，可覆盖 note / credit / promo / promoName。',
      background: '背景 id，见 backgrounds。',
      backgroundImage: '自定义背景图，必须是 data:image/...。',
      autoCover: '作品类 / 创作者没给图时，是否自动生成抽象封面或首字头像；默认 true。',
      dim: '背景压暗 0–65。',
      color: '文字颜色，#rrggbb。',
      names: '是否显示条目名称。',
      showMeta: '是否显示评分等元信息。',
      shadow: '是否给文字加阴影。',
      iconShape: 'squircle 或 circle。',
    },
    itemFields: {
      name: '条目名，最多 30 字。',
      note: '一句话备注 / 推荐语；上限见 contentKinds.noteMax，榜单为 30 字。',
      subtitle: '作者 / 导演 / 歌手，最多 30 字。',
      rating: '0–5，作品类与软件类可用。',
      cover: '封面或图标，必须是 data:image/...；也可用 icon / iconSrc。',
      libraryId: '内置图标 id，仅年度软件 / 名录 / 榜单常用。',
      year: '作品发布年。',
      focusX: '封面裁切焦点 0–100。',
      focusY: '封面裁切焦点 0–100。',
      done: '清单条目是否已完成。',
      tags: '最多 3 个短标签。',
    },
    renderOptions: {
      format: 'png / jpg / webp，默认 png。',
      scale: '1 / 2 / 3，默认 1；2 倍适合高清分享。',
    },
    contentKinds: CONTENT_KIND_LIST.map(kindInfo),
    templateMatrix: CONTENT_KIND_LIST.map((kind) => templateRules(kind.id)),
    templates: TEMPLATES.map((template) => ({
      id: template.id,
      name: template.name,
      description: template.description,
      tags: template.tags,
    })),
    ratios: RATIOS.map((ratio) => ({
      id: ratio.id,
      name: ratio.name,
      width: ratio.width,
      height: ratio.height,
      hint: ratio.hint,
    })),
    backgrounds: BACKGROUNDS.map((background) => ({
      id: background.id,
      name: background.name,
      family: background.family,
      light: background.light,
    })),
    limits: {
      groups: MAX_GROUPS,
      items: MAX_ITEMS,
      titleChars: 60,
      nameChars: 30,
      noteChars: 90,
      subtitleChars: 30,
      tags: 3,
    },
    examples: AI_EXAMPLES,
  }
}

/** 让外部页面 / Node 脚本能检查当前版本，避免接口变更后静默失败。 */
export const AI_BRIDGE_VERSION = 1

export type AnnualAiBridge = {
  version: number
  ready: true
  schema: () => AiSchema
  render: (brief: AiBrief, options?: AiRenderOptions) => Promise<AiRenderResult>
}

declare global {
  interface Window {
    __annualAI?: AnnualAiBridge
  }
}
