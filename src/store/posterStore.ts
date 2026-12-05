import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { BACKGROUND_MAP } from '../data/backgrounds'
import { createDefaultDoc } from '../data/defaultProject'
import { defaultFontPairing, fontPairingScope, getPosterFonts, sanitizeFontPairing } from '../data/fonts'
import { CONTENT_KINDS } from '../data/contentKinds'
import { getTemplate, resolveTemplateLayout } from '../data/templates'
import { getCanvas, type RatioId } from '../data/ratios'
import { isDarkColor } from '../lib/color'
import { uid } from '../lib/id'
import { matchLibraryIcon } from '../lib/iconMatch'
import { sanitizeDoc } from '../lib/project'
import type { BatchGroup } from '../lib/batchImport'
import { idbStorage, isAiRenderPage, memoryStorage } from '../lib/storage'
import type {
  AppItem,
  Category,
  ContentKind,
  ExportFormat,
  FontPairingId,
  PosterDoc,
  PosterFonts,
  TemplateId,
} from '../types'

const HISTORY_LIMIT = 50
const MERGE_WINDOW = 700

type AppIconPatch = { libraryId: string | null; iconSrc: string | null }

type PosterStore = {
  doc: PosterDoc
  past: PosterDoc[]
  future: PosterDoc[]
  lastKey: string | null
  lastAt: number
  setField: <K extends keyof PosterDoc>(key: K, value: PosterDoc[K], historyKey?: string) => void
  setBackground: (id: string) => void
  applyCustomBackground: (dataUrl: string) => void
  useCustomBackground: () => void
  renameCategory: (id: string, name: string) => void
  addCategory: () => void
  removeCategory: (id: string) => void
  moveCategory: (id: string, direction: -1 | 1) => void
  addApp: (categoryId: string, app: { name: string } & AppIconPatch) => void
  /** 批量粘贴导入：同名分组复用已有分类，一次进撤销栈 */
  batchAddApps: (groups: BatchGroup[]) => void
  renameApp: (categoryId: string, appId: string, name: string) => void
  removeApp: (categoryId: string, appId: string) => void
  setAppIcon: (categoryId: string, appId: string, icon: AppIconPatch) => void
  updateAppMeta: (
    categoryId: string,
    appId: string,
    patch: Partial<Pick<AppItem, 'note' | 'rating' | 'tags' | 'done' | 'subtitle' | 'focusX' | 'focusY'>>,
    historyKey?: string,
  ) => void
  moveApp: (categoryId: string, appId: string, direction: -1 | 1) => void
  moveAppTo: (
    categoryId: string,
    appId: string,
    targetCategoryId: string,
    targetIndex: number,
    historyKey?: string | null,
  ) => void
  moveAppToCategory: (categoryId: string, appId: string, targetCategoryId: string) => void
  applyTemplate: (id: TemplateId) => void
  /** 只换标题 / 分类字体，正文保持模板自己的排版 */
  setFontPairing: (id: FontPairingId) => void
  /** 单独改一个字体角色；第一次修改时从当前搭配派生完整自定义配置 */
  setFontField: <K extends keyof PosterFonts>(field: K, value: PosterFonts[K]) => void
  /** 按内容类型载入示例（软件 / 名录 / 榜单） */
  loadKindSample: (kind: ContentKind) => void
  /** 按内容类型载入空白文档，保留该类型的基本骨架 */
  loadKindBlank: (kind: ContentKind) => void
  /** 载入 67 条 AI 创作者 / 官号 / 老师 / 播客 / 信息源示例，并切换到「名录」模板 */
  loadAiIndex: () => void
  /** 载入空白名录，分类与条目由用户自行添加 */
  loadBlankIndex: () => void
  setRatio: (ratio: RatioId) => void
  /** 按当前软件数量重新计算编号/行距/图标大小，解决内容过多时的溢出 */
  fitCurrent: () => void
  resetBgAdjustments: () => void
  applyExportPreset: (ratio: RatioId, scale: 1 | 2 | 3, format: ExportFormat) => void
  undo: () => void
  redo: () => void
  /** 导入文档；校验失败时保持当前内容不动，并返回 false */
  importDoc: (doc: PosterDoc) => boolean
  resetAll: () => void
}

function withHistory(
  state: Pick<PosterStore, 'doc' | 'past' | 'future' | 'lastKey' | 'lastAt'>,
  next: PosterDoc,
  key: string | null,
): Partial<PosterStore> {
  if (next === state.doc) return {}
  const now = Date.now()
  const merge = key !== null && key === state.lastKey && now - state.lastAt < MERGE_WINDOW
  return {
    doc: next,
    past: merge ? state.past : [...state.past, state.doc].slice(-HISTORY_LIMIT),
    future: [],
    lastKey: key,
    lastAt: now,
  }
}

function mapCategory(doc: PosterDoc, id: string, update: (category: Category) => Category): PosterDoc {
  return {
    ...doc,
    categories: doc.categories.map((category) => (category.id === id ? update(category) : category)),
  }
}

export const usePosterStore = create<PosterStore>()(
  persist(
    (set) => ({
      doc: createDefaultDoc(),
      past: [],
      future: [],
      lastKey: null,
      lastAt: 0,

      setField: (key, value, historyKey) =>
        set((state) => {
          if (state.doc[key] === value) return {}
          return withHistory(state, { ...state.doc, [key]: value }, historyKey ?? String(key))
        }),

      setBackground: (id) =>
        set((state) => {
          const background = BACKGROUND_MAP.get(id)
          // 纸面模板自带纸张底色，不跟随背景明暗翻转文字颜色
          const paperTemplate = getTemplate(state.doc.templateId).chrome.paper
          let color = state.doc.color
          let dim = state.doc.dim
          if (background) {
            if (!paperTemplate) {
              if (background.light && !isDarkColor(color)) color = '#232a25'
              if (!background.light && isDarkColor(color)) color = '#ffffff'
            }
            if (background.light) dim = Math.min(dim, 12)
          }
          return withHistory(state, { ...state.doc, bg: id, color, dim }, 'bg')
        }),

      useCustomBackground: () => set((state) => withHistory(state, { ...state.doc, bg: 'custom' }, 'bg')),

      applyCustomBackground: (dataUrl) =>
        set((state) => withHistory(state, { ...state.doc, customBg: dataUrl, bg: 'custom' }, 'custom-bg')),

      renameCategory: (id, name) =>
        set((state) =>
          withHistory(state, mapCategory(state.doc, id, (category) => ({ ...category, name })), `cat-${id}`),
        ),

      addCategory: () =>
        set((state) =>
          withHistory(
            state,
            {
              ...state.doc,
              categories: [...state.doc.categories, { id: uid('cat'), name: '新分类', apps: [] }],
            },
            'add-category',
          ),
        ),

      removeCategory: (id) =>
        set((state) => {
          if (state.doc.categories.length <= 1) return {}
          return withHistory(
            state,
            { ...state.doc, categories: state.doc.categories.filter((category) => category.id !== id) },
            'remove-category',
          )
        }),

      moveCategory: (id, direction) =>
        set((state) => {
          const index = state.doc.categories.findIndex((category) => category.id === id)
          const target = index + direction
          if (index < 0 || target < 0 || target >= state.doc.categories.length) return {}
          const categories = [...state.doc.categories]
          ;[categories[index], categories[target]] = [categories[target], categories[index]]
          return withHistory(state, { ...state.doc, categories }, 'move-category')
        }),

      addApp: (categoryId, app) =>
        set((state) =>
          withHistory(
            state,
            mapCategory(state.doc, categoryId, (category) => ({
              ...category,
              apps: [
                ...category.apps,
                {
                  id: uid('app'),
                  name: app.name.trim() || '未命名',
                  libraryId: app.libraryId,
                  iconSrc: app.iconSrc,
                  note: '',
                  rating: 0,
                  tags: [],
                  subtitle: '',
                  focusX: 50,
                  focusY: 50,
                },
              ],
            })),
            'add-app',
          ),
        ),

      batchAddApps: (groups) =>
        set((state) => {
          const categories = state.doc.categories.map((category) => ({
            ...category,
            apps: [...category.apps],
          }))
          for (const group of groups) {
            const name = group.name.trim() || '新分类'
            let target = categories.find((category) => category.name.trim() === name)
            if (!target) {
              target = { id: uid('cat'), name, apps: [] }
              categories.push(target)
            }
            for (const entry of group.entries) {
              target.apps.push({
                id: uid('app'),
                name: entry.name,
                libraryId: matchLibraryIcon(entry.name),
                iconSrc: null,
                note: entry.note,
                rating: 0,
                tags: [],
                subtitle: entry.subtitle ?? '',
                focusX: 50,
                focusY: 50,
              })
            }
          }
          return withHistory(state, { ...state.doc, categories }, 'batch-add')
        }),

      renameApp: (categoryId, appId, name) =>
        set((state) =>
          withHistory(
            state,
            mapCategory(state.doc, categoryId, (category) => ({
              ...category,
              apps: category.apps.map((app) => (app.id === appId ? { ...app, name } : app)),
            })),
            `app-${appId}`,
          ),
        ),

      removeApp: (categoryId, appId) =>
        set((state) =>
          withHistory(
            state,
            mapCategory(state.doc, categoryId, (category) => ({
              ...category,
              apps: category.apps.filter((app) => app.id !== appId),
            })),
            'remove-app',
          ),
        ),

      setAppIcon: (categoryId, appId, icon) =>
        set((state) =>
          withHistory(
            state,
            mapCategory(state.doc, categoryId, (category) => ({
              ...category,
              apps: category.apps.map((app) =>
                app.id === appId ? { ...app, libraryId: icon.libraryId, iconSrc: icon.iconSrc } : app,
              ),
            })),
            'set-icon',
          ),
        ),

      moveApp: (categoryId, appId, direction) =>
        set((state) =>
          withHistory(
            state,
            mapCategory(state.doc, categoryId, (category) => {
              const index = category.apps.findIndex((app) => app.id === appId)
              const target = index + direction
              if (index < 0 || target < 0 || target >= category.apps.length) return category
              const apps = [...category.apps]
              ;[apps[index], apps[target]] = [apps[target], apps[index]]
              return { ...category, apps }
            }),
            'move-app',
          ),
        ),

      updateAppMeta: (categoryId, appId, patch, historyKey) =>
        set((state) =>
          withHistory(
            state,
            mapCategory(state.doc, categoryId, (category) => ({
              ...category,
              apps: category.apps.map((app) => (app.id === appId ? { ...app, ...patch } : app)),
            })),
            historyKey ?? `meta-${appId}`,
          ),
        ),

      moveAppTo: (categoryId, appId, targetCategoryId, targetIndex, historyKey = 'move-app-drag') =>
        set((state) => {
          const source = state.doc.categories.find((category) => category.id === categoryId)
          const app = source?.apps.find((item) => item.id === appId)
          if (!source || !app) return {}
          if (!state.doc.categories.some((category) => category.id === targetCategoryId)) return {}
          if (categoryId === targetCategoryId) {
            const sourceIndex = source.apps.findIndex((item) => item.id === appId)
            if (sourceIndex === targetIndex) return {}
            const same = [...source.apps]
            same.splice(sourceIndex, 1)
            const insertIndex = sourceIndex < targetIndex ? targetIndex - 1 : targetIndex
            same.splice(Math.min(insertIndex, same.length), 0, app)
            return withHistory(
              state,
              mapCategory(state.doc, categoryId, (category) => ({ ...category, apps: same })),
              historyKey,
            )
          }
          const categories = state.doc.categories.map((category) => {
            if (category.id === categoryId) {
              return { ...category, apps: category.apps.filter((item) => item.id !== appId) }
            }
            if (category.id === targetCategoryId) {
              const apps = [...category.apps]
              const index = Math.max(0, Math.min(targetIndex, apps.length))
              apps.splice(index, 0, app)
              return { ...category, apps }
            }
            return category
          })
          return withHistory(state, { ...state.doc, categories }, historyKey)
        }),

      moveAppToCategory: (categoryId, appId, targetCategoryId) =>
        set((state) => {
          if (categoryId === targetCategoryId) return {}
          const source = state.doc.categories.find((category) => category.id === categoryId)
          const app = source?.apps.find((item) => item.id === appId)
          if (!app) return {}
          return withHistory(
            state,
            {
              ...state.doc,
              categories: state.doc.categories.map((category) => {
                if (category.id === categoryId) {
                  return { ...category, apps: category.apps.filter((item) => item.id !== appId) }
                }
                if (category.id === targetCategoryId) {
                  return { ...category, apps: [...category.apps, app] }
                }
                return category
              }),
            },
            'move-app-category',
          )
        }),

      applyTemplate: (id) =>
        set((state) => {
          const layout = resolveTemplateLayout(id, state.doc.ratio, state.doc.categories)
          return withHistory(
            state,
            {
              ...state.doc,
              templateId: id,
              ...layout,
              fontPairing: state.doc.kind === 'tier' ? defaultFontPairing('tier') : defaultFontPairing(id),
              fonts: undefined,
            },
            'template',
          )
        }),

      setFontPairing: (id) =>
        set((state) => {
          const fontPairing = sanitizeFontPairing(id, fontPairingScope(state.doc))
          if (state.doc.fontPairing === fontPairing && !state.doc.fonts) return {}
          return withHistory(state, { ...state.doc, fontPairing, fonts: undefined }, 'font-pairing')
        }),

      setFontField: (field, value) =>
        set((state) => {
          const current = getPosterFonts(state.doc)
          if (current[field] === value && state.doc.fonts) return {}
          const fonts = { ...current, [field]: value }
          return withHistory(state, { ...state.doc, fonts }, 'font-pairing')
        }),

      loadKindSample: (kind) =>
        set((state) =>
          withHistory(state, CONTENT_KINDS[kind].createSample(), `load-${kind}`),
        ),

      loadKindBlank: (kind) =>
        set((state) =>
          withHistory(state, CONTENT_KINDS[kind].createBlank(), `load-blank-${kind}`),
        ),

      loadAiIndex: () =>
        set((state) =>
          withHistory(state, CONTENT_KINDS.creators.createSample(), 'load-ai-index'),
        ),

      loadBlankIndex: () =>
        set((state) =>
          withHistory(state, CONTENT_KINDS.creators.createBlank(), 'load-blank-index'),
        ),

      setRatio: (ratio) =>
        set((state) => {
          getCanvas(ratio)
          const layout = resolveTemplateLayout(state.doc.templateId, ratio, state.doc.categories)
          return withHistory(state, { ...state.doc, ratio, ...layout }, 'ratio')
        }),

      fitCurrent: () =>
        set((state) => {
          const layout = resolveTemplateLayout(state.doc.templateId, state.doc.ratio, state.doc.categories)
          return withHistory(state, { ...state.doc, ...layout }, 'fit')
        }),

      resetBgAdjustments: () =>
        set((state) =>
          withHistory(
            state,
            {
              ...state.doc,
              bgZoom: 100,
              bgX: 50,
              bgY: 50,
              bgBlur: 0,
              bgOpacity: 100,
              bgTintOpacity: 0,
            },
            'bg-reset',
          ),
        ),

      applyExportPreset: (ratio, scale, format) =>
        set((state) => {
          const layout = resolveTemplateLayout(state.doc.templateId, ratio, state.doc.categories)
          return withHistory(
            state,
            { ...state.doc, ratio, ...layout, exportScale: scale, exportFormat: format },
            'preset',
          )
        }),

      undo: () =>
        set((state) => {
          if (!state.past.length) return {}
          const previous = state.past[state.past.length - 1]
          return {
            doc: previous,
            past: state.past.slice(0, -1),
            future: [state.doc, ...state.future].slice(0, HISTORY_LIMIT),
            lastKey: null,
            lastAt: 0,
          }
        }),

      redo: () =>
        set((state) => {
          if (!state.future.length) return {}
          const [next, ...rest] = state.future
          return {
            doc: next,
            past: [...state.past, state.doc].slice(-HISTORY_LIMIT),
            future: rest,
            lastKey: null,
            lastAt: 0,
          }
        }),

      importDoc: (doc) => {
        // 草稿、项目文件、旧版本数据都可能缺字段，统一过一遍校验再落地。
        // 校验失败时保持当前内容不动——之前的写法会把原始脏数据直接写进 doc，
        // 一个损坏的导入文件就能把整个编辑器变成 null。
        let next: PosterDoc
        try {
          next = sanitizeDoc(doc)
        } catch {
          return false
        }
        set({ doc: next, past: [], future: [], lastKey: null, lastAt: 0 })
        return true
      },

      resetAll: () => set({ doc: createDefaultDoc(), past: [], future: [], lastKey: null, lastAt: 0 }),
    }),
    {
      name: 'annual-apps-studio-v2',
      version: 4,
      migrate: (persisted) => {
        const state = persisted as { doc?: Partial<PosterDoc> }
        if (state?.doc) {
          state.doc.ratio = getCanvas((state.doc.ratio as RatioId) ?? '16:9').id
          state.doc.exportFormat =
            state.doc.exportFormat === 'jpg' || state.doc.exportFormat === 'webp'
              ? state.doc.exportFormat
              : 'png'
        }
        return state
      },
      storage: createJSONStorage(() =>
        typeof window !== 'undefined' && isAiRenderPage(window.location.search)
          ? memoryStorage
          : idbStorage,
      ),
      merge: (persisted, current) => {
        try {
          const doc = sanitizeDoc((persisted as { doc?: unknown })?.doc)
          return { ...current, doc }
        } catch {
          return current
        }
      },
      partialize: (state) => ({ doc: state.doc }),
    },
  ),
)
