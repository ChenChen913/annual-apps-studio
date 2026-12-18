import { BACKGROUND_MAP } from '../data/backgrounds'
import { getCanvas, getLayoutBounds } from '../data/ratios'
import { getTemplate, TEMPLATES } from '../data/templates'
import { createDefaultDoc } from '../data/defaultProject'
import { getFontPairing, sanitizeFontPairing, sanitizePosterFonts } from '../data/fonts'
import { uid } from './id'
import { assertProjectAssets, assertProjectFileSize } from './limits'
import type {
  AppItem,
  Category,
  ContentKind,
  ExportFormat,
  PosterDoc,
  PosterFooter,
  PosterProject,
  TemplateId,
} from '../types'

// 从模板注册表派生，新增风格（如 receipt / todo）时不用再改这里
const TEMPLATE_IDS: TemplateId[] = TEMPLATES.map((template) => template.id)

function clampNumber(value: unknown, fallback: number, min: number, max: number) {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

function text(value: unknown, fallback: string) {
  return typeof value === 'string' ? value : fallback
}

function hexColor(value: unknown, fallback: string) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback
}

/** 年份只接受 1970–2999，越界或非数字回落到当前年。 */
function sanitizeYear(value: unknown, fallback: number) {
  const parsed = clampNumber(value, fallback, 1970, 2999)
  return Math.round(parsed)
}

function sanitizeFooter(input: unknown, fallback: PosterFooter): PosterFooter {
  const raw = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  return {
    note: text(raw.note, fallback.note),
    credit: text(raw.credit, fallback.credit),
    promo: text(raw.promo, fallback.promo),
    promoName: text(raw.promoName, fallback.promoName),
  }
}

function sanitizeApp(input: unknown): AppItem | null {
  if (!input || typeof input !== 'object') return null
  const app = input as Record<string, unknown>
  const name = text(app.name, '')
  const libraryId = typeof app.libraryId === 'string' ? app.libraryId : null
  const iconSrc = typeof app.iconSrc === 'string' && app.iconSrc.startsWith('data:image/') ? app.iconSrc : null
  const tags = Array.isArray(app.tags)
    ? app.tags
        .filter((tag): tag is string => typeof tag === 'string')
        .map((tag) => tag.trim().slice(0, 12))
        .filter(Boolean)
        .slice(0, 3)
    : []
  const rating = clampNumber(app.rating, 0, 0, 5)
  if (!name && !libraryId && !iconSrc) return null
  return {
    id: typeof app.id === 'string' && app.id ? app.id : uid('app'),
    name: name || '未命名',
    libraryId,
    iconSrc,
    note: text(app.note, ''),
    rating: Math.round(rating),
    tags,
    subtitle: text(app.subtitle, ''),
    year:
      typeof app.year === 'number' && Number.isFinite(app.year)
        ? Math.round(clampNumber(app.year, 0, 0, 2999)) || null
        : null,
    focusX: Math.round(clampNumber(app.focusX, 50, 0, 100)),
    focusY: Math.round(clampNumber(app.focusY, 50, 0, 100)),
    done: app.done === true,
  }
}

function sanitizeCategory(input: unknown): Category | null {
  if (!input || typeof input !== 'object') return null
  const category = input as Record<string, unknown>
  const apps = Array.isArray(category.apps)
    ? category.apps.map(sanitizeApp).filter((app): app is AppItem => app !== null)
    : []
  return {
    id: typeof category.id === 'string' && category.id ? category.id : uid('cat'),
    name: text(category.name, '未命名分类'),
    apps,
  }
}

/**
 * 把任意来源的数据（本地缓存、草稿、导入文件）整理成合法的海报文档。
 *
 * 排版参数的上下限按当前画幅推导（见 getLayoutBounds），而不是用一套固定数值，
 * 否则竖版画幅的默认 gapY / startY 会在刷新或导入后被压回 16:9 的范围。
 * v2 项目文件缺少背景位置等字段，这里补默认值，旧数据不会丢。
 */
export function sanitizeDoc(input: unknown): PosterDoc {
  if (!input || typeof input !== 'object') throw new Error('项目文件内容为空或格式不正确')
  let raw = input as Record<string, unknown>

  if (typeof raw.schemaVersion === 'number' && raw.schemaVersion > 4) throw new Error('请使用更高版本的编辑器打开此项目')
  // v4 项目文件：从 pages 里取当前页
  if (Array.isArray(raw.pages)) {
    const pages = raw.pages.filter((page): page is Record<string, unknown> =>
      Boolean(page) && typeof page === 'object',
    )
    const active =
      pages.find((page) => page.id === raw.activePageId) ?? pages[0]
    const pageDoc = active && typeof active === 'object' ? active.doc : null
    if (!pageDoc || typeof pageDoc !== 'object') throw new Error('项目文件里没有可用的海报页')
    raw = pageDoc as Record<string, unknown>
  } else if (raw.kind === 'annual-apps-project' && raw.doc && typeof raw.doc === 'object') {
    raw = raw.doc as Record<string, unknown>
  } else if (raw.doc && typeof raw.doc === 'object' && !Array.isArray(raw.categories)) {
    raw = raw.doc as Record<string, unknown>
  }

  if (!Array.isArray(raw.categories)) throw new Error('项目文件缺少分类数据')

  const categories = raw.categories
    .map(sanitizeCategory)
    .filter((category): category is Category => category !== null)

  if (!categories.length) throw new Error('项目文件里没有可用的分类')

  const defaults = createDefaultDoc()
  const baseTemplateId = TEMPLATE_IDS.includes(raw.templateId as TemplateId)
    ? (raw.templateId as TemplateId)
    : 'elegant'
  // v3 及更早的文档没有 kind：名录按 templateId === 'index' 推导，其余都是软件
  const declaredKind: ContentKind | null =
    raw.kind === 'apps' ||
    raw.kind === 'creators' ||
    raw.kind === 'tier' ||
    raw.kind === 'list' ||
    raw.kind === 'films' ||
    raw.kind === 'books' ||
    raw.kind === 'music'
      ? (raw.kind as ContentKind)
      : null
  const kind: ContentKind = declaredKind ?? (baseTemplateId === 'index' ? 'creators' : 'apps')
  // 审查报告 P0-2：打开项目文件不再按 kind 改写模板。
  // 内容类型与模板的适配关系由 `TEMPLATE_CHROME[templateId].kinds` 声明，
  // 风格面板会标「适配 / 降级」；AI brief 的模板替换走 `resolveTemplateRequest`，是显式且有提示的。
  const templateId: TemplateId = baseTemplateId
  const template = getTemplate(templateId)
  const fallback = template.defaults
  const fontScope = kind === 'tier' ? 'tier' : templateId
  const fontPairing = sanitizeFontPairing(raw.fontPairing, fontScope)
  const fonts = sanitizePosterFonts(raw.fonts, getFontPairing(fontPairing, fontScope).fonts)

  const color = hexColor(raw.color, fallback.color)
  const ratio = getCanvas(typeof raw.ratio === 'string' ? (raw.ratio as never) : '16:9').id
  const exportFormat: ExportFormat =
    raw.exportFormat === 'jpg' || raw.exportFormat === 'webp' ? raw.exportFormat : 'png'
  const bounds = getLayoutBounds(ratio)
  const bgId = typeof raw.bg === 'string' ? raw.bg : defaults.bg
  const bg = bgId === 'custom' || BACKGROUND_MAP.has(bgId) ? bgId : defaults.bg
  // 清单版式固定单列，行距不参与网格排版，不能按常见模板的上下限压回去
  const compact = templateId === 'receipt' || templateId === 'todo'

  return {
    schemaVersion: 4,
    kind,
    title: text(raw.title, defaults.title),
    year: sanitizeYear(raw.year, defaults.year),
    footer: sanitizeFooter(raw.footer, defaults.footer),
    templateId,
    fontPairing,
    ...(fonts ? { fonts } : {}),
    ratio,
    exportFormat,
    bg,
    followTemplateBg: kind === 'apps' && raw.followTemplateBg === true && bg !== 'custom',
    customBg:
      typeof raw.customBg === 'string' && raw.customBg.startsWith('data:image/') ? raw.customBg : null,
    dim: clampNumber(raw.dim, fallback.dim, 0, 65),
    bgZoom: clampNumber(raw.bgZoom, 100, 100, 220),
    bgX: clampNumber(raw.bgX, 50, 0, 100),
    bgY: clampNumber(raw.bgY, 50, 0, 100),
    bgBlur: clampNumber(raw.bgBlur, 0, 0, 32),
    bgOpacity: clampNumber(raw.bgOpacity, 100, 0, 100),
    bgTint: hexColor(raw.bgTint, defaults.bgTint),
    bgTintOpacity: clampNumber(raw.bgTintOpacity, 0, 0, 100),
    color,
    names: typeof raw.names === 'boolean' ? raw.names : true,
    shadow: typeof raw.shadow === 'boolean' ? raw.shadow : fallback.shadow,
    showMeta: typeof raw.showMeta === 'boolean' ? raw.showMeta : false,
    iconShape: raw.iconShape === 'circle' ? 'circle' : 'squircle',
    columns: compact
      ? 1
      : Math.round(clampNumber(raw.columns, fallback.columns, bounds.columns[0], bounds.columns[1])),
    iconSize: compact
      ? Math.max(16, Math.round(Number(raw.iconSize) || fallback.iconSize))
      : Math.round(clampNumber(raw.iconSize, fallback.iconSize, bounds.iconSize[0], bounds.iconSize[1])),
    gapX: Math.round(clampNumber(raw.gapX, fallback.gapX, bounds.gapX[0], bounds.gapX[1])),
    gapY: Math.round(
      compact
        ? clampNumber(raw.gapY, fallback.gapY, 0, bounds.gapY[1])
        : clampNumber(raw.gapY, fallback.gapY, bounds.gapY[0], bounds.gapY[1]),
    ),
    startX: Math.round(clampNumber(raw.startX, fallback.startX, bounds.startX[0], bounds.startX[1])),
    startY: Math.round(clampNumber(raw.startY, fallback.startY, bounds.startY[0], bounds.startY[1])),
    titleSize: Math.round(
      clampNumber(raw.titleSize, fallback.titleSize, bounds.titleSize[0], bounds.titleSize[1]),
    ),
    catSize: Math.round(clampNumber(raw.catSize, fallback.catSize, bounds.catSize[0], bounds.catSize[1])),
    nameSize: Math.round(
      clampNumber(raw.nameSize, fallback.nameSize, bounds.nameSize[0], bounds.nameSize[1]),
    ),
    exportScale: raw.exportScale === 1 || raw.exportScale === 3 ? raw.exportScale : 2,
    categories,
  }
}

/** 把文档包成 v4 项目文件：单页结构，P4 多页时再扩 pages。 */
export function createProjectFile(doc: PosterDoc): PosterProject {
  const pageId = 'page-1'
  return {
    kind: 'annual-apps-project',
    schemaVersion: 4,
    savedAt: new Date().toISOString(),
    pages: [{ id: pageId, doc }],
    activePageId: pageId,
  }
}

/**
 * 读入任意版本的项目数据：
 * - v4 `{ pages: [{ id, doc }], activePageId }`
 * - v3 `{ kind, schemaVersion, doc }`
 * - 更早的裸文档（直接是 PosterDoc）
 * 统一返回「项目 + 当前页文档」，当前 UI 只渲染当前页。
 */
export function sanitizeProject(input: unknown): { project: PosterProject; doc: PosterDoc } {
  const doc = sanitizeDoc(input)
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const sourcePages = Array.isArray(raw.pages) ? raw.pages : []
  const pages = sourcePages
    .filter((page): page is Record<string, unknown> => Boolean(page) && typeof page === 'object')
    .map((page, index) => ({
      id: typeof page.id === 'string' && page.id ? page.id : `page-${index + 1}`,
      doc: sanitizeDoc(page.doc ?? page),
    }))
  if (!pages.length) pages.push({ id: 'page-1', doc })
  const activePageId =
    typeof raw.activePageId === 'string' && pages.some((page) => page.id === raw.activePageId)
      ? raw.activePageId
      : pages[0].id
  return {
    project: {
      kind: 'annual-apps-project',
      schemaVersion: 4,
      savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString(),
      pages,
      activePageId,
    },
    doc,
  }
}

export function projectFileName(doc: PosterDoc) {
  const safe = (doc.title || '我的年度软件').replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, '-').slice(0, 40)
  return `${safe}-${doc.year}.yearapps`
}

export function downloadProjectFile(doc: PosterDoc) {
  const project = createProjectFile(doc)
  assertProjectAssets(project, '导出')
  const content = JSON.stringify(project, null, 2)
  const blob = new Blob([content], {
    type: 'application/json',
  })
  assertProjectFileSize(blob.size, '导出')
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = projectFileName(doc)
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function readProjectData(data: unknown): PosterDoc {
  const { project, doc } = sanitizeProject(data)
  // 当前 UI 只渲染单页。多页文件如果只取 activePage，其他页会被静默丢掉；
  // 在真正支持多页之前直接拒绝，并明确告诉用户原因。
  if (project.pages.length > 1) {
    throw new Error(
      `当前版本只支持单页项目，文件包含 ${project.pages.length} 页；已取消导入，避免丢失其他页面`,
    )
  }
  assertProjectAssets(project)
  return doc
}

export async function readProjectFile(file: File): Promise<PosterDoc> {
  assertProjectFileSize(file.size)
  const content = await file.text()
  let data: unknown
  try {
    data = JSON.parse(content)
  } catch {
    throw new Error('文件不是有效的 JSON，可能已损坏')
  }
  return readProjectData(data)
}
