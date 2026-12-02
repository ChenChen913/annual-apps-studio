import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BATCH_MAX_ENTRIES, countBatchEntries, parseBatchInput } from '../src/lib/batchImport'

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
  }
})

const { createDefaultDoc } = await import('../src/data/defaultProject')
const { usePosterStore } = await import('../src/store/posterStore')
const store = () => usePosterStore.getState()

describe('批量粘贴解析', () => {
  it('一行一个，默认落到当前分组', () => {
    const groups = parseBatchInput('Obsidian\nTypora\n飞书', { defaultGroup: '效率' })
    expect(groups).toHaveLength(1)
    expect(groups[0].name).toBe('效率')
    expect(groups[0].entries.map((entry) => entry.name)).toEqual(['Obsidian', 'Typora', '飞书'])
  })

  it('# 另起分组，竖线拆备注', () => {
    const groups = parseBatchInput('Obsidian\nTypora | 写作主力\n# 效率\n飞书｜团队文档', {
      defaultGroup: '默认',
    })
    expect(groups.map((group) => group.name)).toEqual(['默认', '效率'])
    expect(groups[0].entries[1]).toEqual({ name: 'Typora', note: '写作主力', subtitle: undefined })
    expect(groups[1].entries[0].note).toBe('团队文档')
  })

  it('作品类支持三列：名称 | 导演 / 作者 | 备注', () => {
    const [group] = parseBatchInput('沙丘 2 | 维伦纽瓦 | 声音设计值得再进影院', {
      defaultGroup: '电影',
      allowSubtitle: true,
    })
    expect(group.entries[0]).toEqual({
      name: '沙丘 2',
      subtitle: '维伦纽瓦',
      note: '声音设计值得再进影院',
    })
  })

  it('去掉列表符号、空行与重复项', () => {
    const groups = parseBatchInput('- 微信\n1. Chrome\n  2、Chrome\n\n· 飞书', {
      defaultGroup: '其他',
    })
    expect(groups[0].entries.map((entry) => entry.name)).toEqual(['微信', 'Chrome', '飞书'])
  })

  it(`单次最多 ${BATCH_MAX_ENTRIES} 条`, () => {
    const text = Array.from({ length: BATCH_MAX_ENTRIES + 20 }, (_, index) => `软件${index}`).join('\n')
    expect(countBatchEntries(parseBatchInput(text, { defaultGroup: '批量' }))).toBe(BATCH_MAX_ENTRIES)
  })
})

describe('批量导入入库', () => {
  beforeEach(() => {
    usePosterStore.setState({
      doc: createDefaultDoc(),
      past: [],
      future: [],
      lastKey: null,
      lastAt: 0,
    })
  })

  it('同名分组复用分类，新分组自动创建，整批只占一步撤销', () => {
    store().batchAddApps([
      { name: '效率', entries: [{ name: 'Obsidian', note: '写作' }] },
      { name: '新组', entries: [{ name: 'Typora', note: '' }] },
    ])

    const doc = store().doc
    const efficiency = doc.categories.find((category) => category.name === '效率')
    const added = efficiency?.apps.find((app) => app.name === 'Obsidian')
    expect(added?.libraryId).toBe('obsidian')
    expect(added?.note).toBe('写作')
    expect(doc.categories.find((category) => category.name === '新组')?.apps[0].name).toBe('Typora')
    expect(store().past).toHaveLength(1)
  })
})
