import { describe, expect, it, vi } from 'vitest'

// aiBridge 会间接创建 posterStore；单测里用内存存储，避免 Node 环境没有 indexedDB 时
// 触发 read-error 日志，也避免测试之间共享持久化状态。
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

import { buildAiDoc, getAiSchema, type AiBrief } from '../src/lib/aiBridge'
import { IMAGE_LIMITS } from '../src/lib/limits'

const COVER = 'data:image/png;base64,iVBORw0KGgo='

describe('AI brief → 海报文档', () => {
  it('超出交互编辑的字段限制时明确报错', () => {
    expect(() =>
      buildAiDoc({
        kind: 'apps',
        title: '题'.repeat(61),
        groups: [{ name: '示例', items: [{ name: '软件' }] }],
      }),
    ).toThrow(/标题超过 60/)
    expect(() =>
      buildAiDoc({ kind: 'apps', groups: [{ name: '示例', items: [{ name: '名'.repeat(31) }] }] }),
    ).toThrow(/条目名称超过 30/)
  })
  it('把书单 brief 转成 shelf 文档', () => {
    const doc = buildAiDoc({
      kind: 'books',
      title: '我的年度书单',
      year: 2026,
      ratio: '4:5',
      groups: [
        {
          name: '文学',
          items: [
            { name: '百年孤独', subtitle: '马尔克斯', rating: 5, note: '值得重读' },
            { name: '长日将尽', subtitle: '石黑一雄', rating: 4 },
          ],
        },
      ],
    })

    expect(doc.kind).toBe('books')
    expect(doc.templateId).toBe('shelf')
    expect(doc.ratio).toBe('4:5')
    expect(doc.title).toBe('我的年度书单')
    expect(doc.categories[0].name).toBe('文学')
    expect(doc.categories[0].apps[0]).toMatchObject({
      name: '百年孤独',
      subtitle: '马尔克斯',
      rating: 5,
      note: '值得重读',
    })
  })

  it('作品类没给封面时自动生成 data URL 抽象封面', () => {
    const doc = buildAiDoc({
      kind: 'music',
      items: [{ name: 'Blonde', subtitle: 'Frank Ocean' }],
    })

    expect(doc.categories[0].apps[0].iconSrc).toMatch(/^data:image\/svg\+xml,/)
  })

  it('创作者没给头像时自动生成首字渐变头像', () => {
    const doc = buildAiDoc({
      kind: 'creators',
      items: [{ name: 'Example Channel', note: 'B站' }],
    })
    expect(doc.categories[0].apps[0].iconSrc).toMatch(/^data:image\/svg\+xml,/)
  })

  it('年度软件 / 榜单按名称匹配内置图标，Notion AI 也能命中 Notion', () => {
    const apps = buildAiDoc({
      kind: 'apps',
      items: [{ name: 'ChatGPT' }, { name: 'Notion AI' }],
    })
    expect(apps.categories[0].apps[0].libraryId).toBe('chatgpt')
    expect(apps.categories[0].apps[1].libraryId).toBe('notion')

    const tier = buildAiDoc({
      kind: 'tier',
      groups: [{ name: 'S', items: [{ name: 'Claude Code' }] }],
    })
    expect(tier.categories[0].apps[0].libraryId).toBe('claude_code')
  })

  it('显式封面优先于自动封面，autoCover false 时保持空封面', () => {
    const withCover = buildAiDoc({
      kind: 'films',
      items: [{ name: '奥德赛', cover: COVER }],
    })
    expect(withCover.categories[0].apps[0].iconSrc).toBe(COVER)

    const withoutCover = buildAiDoc({
      kind: 'films',
      autoCover: false,
      items: [{ name: '奥德赛' }],
    })
    expect(withoutCover.categories[0].apps[0].iconSrc).toBeNull()
  })

  it('creators 固定 index，清单固定 receipt / todo，榜单不暴露假风格', () => {
    const creators = buildAiDoc({
      kind: 'creators',
      template: 'magazine',
      items: [{ name: '某个信息源', note: 'www.example.com' }],
    })
    expect(creators.templateId).toBe('index')

    const list = buildAiDoc({
      kind: 'list',
      template: 'magazine',
      items: [{ name: '买牛奶', done: true }],
    })
    expect(list.templateId).toBe('todo')
    expect(list.categories[0].apps[0].done).toBe(true)

    const tier = buildAiDoc({
      kind: 'tier',
      groups: [{ name: 'S', items: [{ name: 'Claude Code', note: '改稿不乱动结构' }] }],
    })
    expect(tier.kind).toBe('tier')
    expect(tier.templateId).toBe('minimal')
  })

  it('接受 groups 别名 categories，以及单组 items 快捷写法', () => {
    const categories = buildAiDoc({
      kind: 'apps',
      categories: [{ name: '效率', items: [{ name: 'LocalSend' }] }],
    })
    expect(categories.categories[0].name).toBe('效率')

    const single = buildAiDoc({
      kind: 'list',
      groupName: '本周',
      items: [{ name: '整理桌面' }],
    })
    expect(single.categories[0].name).toBe('本周')
  })

  it('浅色背景自动改用深色文字，避免 AI 选背景后看不清', () => {
    const doc = buildAiDoc({
      kind: 'music',
      background: 'paper',
      items: [{ name: 'Blonde' }],
    })
    expect(doc.bg).toBe('paper')
    expect(doc.color).toBe('#232a25')
  })

  it('拒绝未知内容类型与超量条目', () => {
    expect(() => buildAiDoc({ kind: 'nope' } as unknown as AiBrief)).toThrow(/kind/)
    const items = Array.from({ length: 121 }, (_, index) => ({ name: `条目 ${index}` }))
    expect(() => buildAiDoc({ kind: 'list', items })).toThrow(/120/)
  })

  it('拒绝超限的显式封面与背景 data URL', () => {
    const prefix = 'data:image/png;base64,'
    const oversizedCover = `${prefix}${'A'.repeat(IMAGE_LIMITS.cover.dataUrlChars)}`
    expect(() => buildAiDoc({ kind: 'films', items: [{ name: '奥德赛', cover: oversizedCover }] })).toThrow(
      /封面数据超过 5MB/,
    )

    const oversizedBackground = `${prefix}${'A'.repeat(IMAGE_LIMITS.background.dataUrlChars)}`
    expect(() =>
      buildAiDoc({ kind: 'books', backgroundImage: oversizedBackground, items: [{ name: '一本书' }] }),
    ).toThrow(/背景图片数据超过 20MB/)
  })
})

describe('AI schema', () => {
  it('覆盖七类内容、17 个模板、6 种画幅与 34 张精选背景', () => {
    const schema = getAiSchema()

    expect(schema.version).toBe(1)
    expect(schema.contentKinds.map((kind) => kind.id)).toEqual([
      'apps',
      'creators',
      'tier',
      'list',
      'films',
      'books',
      'music',
    ])
    expect(schema.templates).toHaveLength(17)
    expect(schema.ratios).toHaveLength(6)
    expect(schema.backgrounds).toHaveLength(34)
    expect(schema.examples.length).toBeGreaterThanOrEqual(2)
    expect(schema.templateMatrix).toHaveLength(7)

    const films = schema.contentKinds.find((kind) => kind.id === 'films')
    expect(films?.layouts).toEqual(['coverWall', 'grid'])
    expect(films?.recommendedThemes).toEqual(['coverWall'])
    expect(films?.suggestedTemplates).toEqual(films?.recommendedThemes)

    const creators = schema.contentKinds.find((kind) => kind.id === 'creators')
    expect(creators?.recommendedThemes).toEqual(['index'])
  })
})


it('年度软件使用对应风格的默认背景和外观，显式旧背景仍可用', () => {
  const doc = buildAiDoc({ kind: 'apps', template: 'pixel', items: [{ name: 'A' }] })
  expect(doc.bg).toBe('studio-orbit')
  expect(doc.followTemplateBg).toBe(true)
  const archived = buildAiDoc({
    kind: 'apps',
    template: 'pixel',
    items: [{ name: 'A' }],
    background: 'portrait',
    dim: 24,
  })
  expect(archived).toMatchObject({ bg: 'portrait', dim: 24, followTemplateBg: false })
})
