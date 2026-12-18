import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAiIndexDoc } from '../src/data/aiIndex'
import { BACKGROUNDS } from '../src/data/backgrounds'
import { createDefaultDoc } from '../src/data/defaultProject'
import { getLayoutBounds } from '../src/data/ratios'
import { getTemplate } from '../src/data/templates'
import type { PosterDoc } from '../src/types'

// store 走 zustand persist + IndexedDB，单测里换成内存实现，避免依赖浏览器环境
vi.mock('../src/lib/storage', () => {
  const memory = new Map<string, string>()
  return {
    idbStorage: {
      getItem: async (key: string) => memory.get(key) ?? null,
      setItem: async (key: string, value: string) => {
        memory.set(key, value)
      },
      removeItem: async (key: string) => {
        memory.delete(key)
      },
    },
    getSaveState: () => 'idle',
    subscribeSaveState: () => () => {},
    flushStorage: () => {},
    isAiRenderPage: () => false,
    memoryStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
  }
})

const { usePosterStore } = await import('../src/store/posterStore')

const store = () => usePosterStore.getState()

function reset() {
  usePosterStore.setState({
    doc: createDefaultDoc(),
    past: [],
    future: [],
    lastKey: null,
    lastAt: 0,
  })
}

describe('撤销栈', () => {
  beforeEach(reset)

  it('同一个 historyKey 在合并窗口内只压一条历史', () => {
    store().setField('title', '年', 'title')
    store().setField('title', '年度', 'title')
    store().setField('title', '年度软', 'title')
    expect(store().doc.title).toBe('年度软')
    expect(store().past).toHaveLength(1)
  })

  it('换一个 historyKey 就会新压一条历史', () => {
    store().setField('title', '年度', 'title')
    store().setField('dim', 20, 'dim')
    expect(store().past).toHaveLength(2)
  })

  it('undo 能回退，redo 能再前进', () => {
    const original = store().doc.title
    store().setField('title', '改过的标题', 'title')
    store().undo()
    expect(store().doc.title).toBe(original)
    store().redo()
    expect(store().doc.title).toBe('改过的标题')
  })

  it('超出合并窗口后不会继续并入同一步', () => {
    store().setField('title', '第一步', 'title')
    usePosterStore.setState({ lastAt: Date.now() - 5000 })
    store().setField('title', '第二步', 'title')
    expect(store().past).toHaveLength(2)
  })
})

describe('条目移动', () => {
  beforeEach(reset)

  it('跨分类拖放会把条目从源分类移到目标分类', () => {
    const [first, second] = store().doc.categories
    const moving = first.apps[0]
    const beforeSecond = second.apps.length

    store().moveAppTo(first.id, moving.id, second.id, 0)

    const categories = store().doc.categories
    expect(categories[0].apps.find((app) => app.id === moving.id)).toBeUndefined()
    expect(categories[1].apps[0].id).toBe(moving.id)
    expect(categories[1].apps).toHaveLength(beforeSecond + 1)
    expect(store().doc.categories[0].apps).toHaveLength(first.apps.length - 1)
  })

  it('同分类内拖放按目标位置重排', () => {
    const category = store().doc.categories[0]
    const [a, b, c] = category.apps
    store().moveAppTo(category.id, a.id, category.id, 3)
    expect(store().doc.categories[0].apps.map((app) => app.id).slice(0, 3)).toEqual([b.id, c.id, a.id])
  })

  it('目标分类不存在时不做任何修改', () => {
    const category = store().doc.categories[0]
    const app = category.apps[0]
    store().moveAppTo(category.id, app.id, 'not-exist', 0)
    expect(store().doc.categories[0].apps[0].id).toBe(app.id)
    expect(store().past).toHaveLength(0)
  })

  it('移动后可以撤销', () => {
    const before = store().doc
    const [first, second] = before.categories
    store().moveAppTo(first.id, first.apps[0].id, second.id, 0)
    store().undo()
    expect(store().doc.categories[0].apps).toHaveLength(first.apps.length)
    expect(store().doc.categories[1].apps).toHaveLength(second.apps.length)
  })
})

describe('分类操作', () => {
  beforeEach(reset)

  it('只剩一个分类时拒绝删除', () => {
    const only = store().doc.categories[0]
    usePosterStore.setState({
      doc: { ...store().doc, categories: [only] },
      past: [],
      future: [],
      lastKey: null,
      lastAt: 0,
    })
    store().removeCategory(only.id)
    expect(store().doc.categories).toHaveLength(1)
  })

  it('删除分类会同时移除它的条目', () => {
    const target = store().doc.categories[1]
    store().removeCategory(target.id)
    expect(store().doc.categories.find((category) => category.id === target.id)).toBeUndefined()
  })

  it('新增分类追加在末尾', () => {
    const before = store().doc.categories.length
    store().addCategory()
    expect(store().doc.categories).toHaveLength(before + 1)
    expect(store().doc.categories.at(-1)?.apps).toHaveLength(0)
  })
})

describe('模板与画幅', () => {
  beforeEach(reset)

  it('载入 AI 名录会把 67 条示例和名录模板一起写入', () => {
    store().loadAiIndex()
    const doc = store().doc
    expect(doc.templateId).toBe('index')
    expect(doc.categories.flatMap((category) => category.apps)).toHaveLength(67)
  })

  it('切换画幅后排版参数仍在合法范围内', () => {
    for (const ratio of ['16:9', '4:5', '3:4', '1:1', '9:16', '2:3'] as const) {
      store().setRatio(ratio)
      const doc = store().doc
      const bounds = getLayoutBounds(ratio)
      expect(doc.ratio).toBe(ratio)
      expect(doc.columns).toBeGreaterThanOrEqual(bounds.columns[0])
      expect(doc.columns).toBeLessThanOrEqual(bounds.columns[1])
      expect(doc.gapY).toBeLessThanOrEqual(bounds.gapY[1])
      expect(doc.startY).toBeLessThanOrEqual(bounds.startY[1])
    }
  })

  it('切换模板保留标题与条目，只改模板与排版', () => {
    const title = store().doc.title
    const apps = store().doc.categories.flatMap((category) => category.apps).length
    store().applyTemplate('pixel')
    expect(store().doc.templateId).toBe('pixel')
    expect(store().doc.title).toBe(title)
    expect(store().doc.categories.flatMap((category) => category.apps)).toHaveLength(apps)
  })

  it('切换模板会回到该模板的默认字体搭配', () => {
    store().setFontPairing('gumo-print')
    expect(store().doc.fontPairing).toBe('gumo-print')
    store().applyTemplate('newspaper')
    expect(store().doc.fontPairing).toBe('newspaper-print')
  })

  it('换字体搭配只改字体字段，撤销可回退', () => {
    store().applyTemplate('magazine')
    store().setFontPairing('huiwen-editorial')
    expect(store().doc.fontPairing).toBe('huiwen-editorial')
    const title = store().doc.title
    store().undo()
    expect(store().doc.fontPairing).toBe('magazine-serif')
    expect(store().doc.title).toBe(title)
  })

  it('其他模板的字体搭配也可以直接选', () => {
    const before = store().doc.fontPairing
    store().setFontPairing('pixel-arcade')
    expect(store().doc.fontPairing).toBe('pixel-arcade')
    expect(store().doc.fontPairing).not.toBe(before)
  })

  it('单独改字体字段会生成自定义配置，撤销与切模板都能回退', () => {
    store().applyTemplate('elegant')
    store().setFontField('titleCjk', 'smiley')
    expect(store().doc.fonts?.titleCjk).toBe('smiley')
    expect(store().doc.fonts?.categoryCjk).toBe('huiwen')
    store().setFontField('titleLatin', 'anton')
    expect(store().doc.fonts?.titleLatin).toBe('anton')
    store().undo()
    expect(store().doc.fonts).toBeUndefined()
    store().applyTemplate('pixel')
    expect(store().doc.fonts).toBeUndefined()
  })

  it('纸面模板换深色背景时不会把文字翻成白色', () => {
    store().applyTemplate('magazine')
    const before = store().doc.color
    store().setBackground('bg_night')
    expect(store().doc.color).toBe(before)
  })

  it('按内容类型载入榜单示例与空白榜单', () => {
    store().loadKindSample('tier')
    expect(store().doc.kind).toBe('tier')
    expect(store().doc.categories.map((category) => category.name)).toEqual(['S', 'A', 'B', 'C'])
    expect(store().doc.categories.flatMap((category) => category.apps)).toHaveLength(12)

    store().loadKindBlank('tier')
    expect(store().doc.kind).toBe('tier')
    expect(store().doc.categories.every((category) => category.apps.length === 0)).toBe(true)

    store().undo()
    expect(store().doc.categories.flatMap((category) => category.apps)).toHaveLength(12)
  })

  it('载入书单示例得到 30 本书与货架版式', () => {
    store().loadKindSample('books')
    expect(store().doc.kind).toBe('books')
    expect(store().doc.templateId).toBe('shelf')
    expect(store().doc.categories.map((category) => category.name)).toEqual(['文学', '传记', '社科'])
    expect(store().doc.categories.flatMap((category) => category.apps)).toHaveLength(30)
  })

  it('清单示例可勾选，撤销能回退完成状态', () => {
    store().loadKindSample('list')
    expect(store().doc.kind).toBe('list')
    expect(store().doc.templateId).toBe('todo')
    const category = store().doc.categories[0]
    const target = category.apps[1]
    expect(target.done).toBe(true)
    store().updateAppMeta(category.id, target.id, { done: false }, 'done-test')
    expect(store().doc.categories[0].apps[1].done).toBe(false)
    store().undo()
    expect(store().doc.categories[0].apps[1].done).toBe(true)
  })
})

describe('导入导出', () => {
  beforeEach(reset)

  it('导入是一次可撤销、可重做的整体替换', () => {
    store().setField('title', '临时', 'title')
    const before = store().doc
    store().importDoc(createAiIndexDoc())
    store().undo()
    expect(store().doc).toEqual(before)
    store().redo()
    expect(store().future).toHaveLength(0)
    expect(store().doc.categories).toHaveLength(8)
  })

  it('导入损坏文档时保留当前内容不崩溃', () => {
    const title = store().doc.title
    store().importDoc(null as unknown as never)
    expect(store().doc.title).toBe(title)
  })
})

describe('外观与模板（审查报告 P0-1 / P0-2）', () => {
  beforeEach(reset)

  const appearance = (doc: PosterDoc) => ({ color: doc.color, dim: doc.dim, shadow: doc.shadow })

  it('切换画幅 / 导出预设 / 自动适配都不动文字色、压暗与阴影', () => {
    store().setField('color', '#c9fff3', 'color')
    store().setField('dim', 37, 'dim')
    store().setField('shadow', true, 'shadow')
    const before = appearance(store().doc)

    store().setRatio('9:16')
    expect(appearance(store().doc)).toEqual(before)
    store().applyExportPreset('4:5', 2, 'jpg')
    expect(appearance(store().doc)).toEqual(before)
    store().fitCurrent()
    expect(appearance(store().doc)).toEqual(before)
  })

  it('切换风格才套用该模板的默认外观', () => {
    store().setField('color', '#c9fff3', 'color')
    store().applyTemplate('magazine')
    const defaults = getTemplate('magazine').defaults
    expect(appearance(store().doc)).toEqual({
      color: defaults.color,
      dim: defaults.dim,
      shadow: defaults.shadow,
    })
  })

  it('换背景不再改写文字色（护栏在渲染层派生）', () => {
    const light = BACKGROUNDS.find((item) => item.light)
    const dark = BACKGROUNDS.find((item) => !item.light)
    if (!light || !dark) throw new Error('背景库里应同时有浅底和深底')

    store().applyTemplate('cyber')
    const before = store().doc.color
    store().setBackground(light.id)
    expect(store().doc.color).toBe(before)
    store().setBackground(dark.id)
    expect(store().doc.color).toBe(before)
  })

  it('导入 creators 内容 + 非名录模板时不再被改写成 index', () => {
    const ok = store().importDoc({ ...createAiIndexDoc(), templateId: 'magazine' })
    expect(ok).toBe(true)
    expect(store().doc.kind).toBe('creators')
    expect(store().doc.templateId).toBe('magazine')
  })
})


describe('自动搭配背景', () => {
  beforeEach(reset)
  it('首开按风格配图，手选后固定，重新开启可整步撤销', () => {
    store().applyTemplate('film')
    expect(store().doc.bg).toBe('studio-tide')
    store().setBackground('bay')
    store().applyTemplate('pixel')
    expect(store().doc.bg).toBe('bay')
    store().followBackground(true)
    expect(store().doc.bg).toBe('studio-orbit')
    store().undo()
    expect(store().doc).toMatchObject({ bg: 'bay', followTemplateBg: false })
  })
  it('上传背景和旧文档不会因切换风格换图', () => {
    store().applyCustomBackground('data:image/png;base64,iVBORw0KGgo=')
    store().applyTemplate('film')
    expect(store().doc.bg).toBe('custom')
    usePosterStore.setState({ doc: { ...createDefaultDoc(), bg: 'portrait', followTemplateBg: undefined } })
    store().applyTemplate('magazine')
    expect(store().doc.bg).toBe('portrait')
  })
})
