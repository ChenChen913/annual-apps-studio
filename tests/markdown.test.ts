import { describe, expect, it } from 'vitest'
import { createDefaultCategories, createDefaultDoc } from '../src/data/defaultProject'
import { createListDoc } from '../src/data/listSample'
import { createFilmsDoc, createMusicDoc } from '../src/data/workSample'
import type { Category, ContentKind, PosterDoc } from '../src/types'
import {
  buildMarkdown,
  buildPlainText,
  markdownFileName,
  ratingStars,
} from '../src/lib/markdown'

const generatedAt = new Date('2026-12-01T12:00:00+08:00')

function docWith(kind: ContentKind, categories: Category[], extra: Partial<PosterDoc> = {}): PosterDoc {
  return { ...createDefaultDoc(), kind, categories, ...extra }
}

describe('Markdown 导出', () => {
  it('frontmatter、标题与表格按内容类型输出', () => {
    const md = buildMarkdown(docWith('apps', createDefaultCategories()), { generatedAt })
    expect(md).toContain('title: "')
    expect(md).toContain('kind: apps')
    expect(md).toContain('year: 2026')
    const stamp = md.match(/generated: (\S+)/)?.[1]
    expect(stamp).toBeTruthy()
    expect(new Date(stamp!).getTime()).toBe(generatedAt.getTime())
    expect(md).toContain(`count: ${createDefaultCategories().flatMap((category) => category.apps).length}`)
    expect(md).toContain('# ')
    expect(md).toMatch(/\| # \| 名称 \|/)
  })

  it('评分转星，空列整列省略', () => {
    const bare: Category[] = [
      { id: 'c1', name: '工具', apps: [{ id: 'a1', name: 'Cursor', libraryId: null, iconSrc: null, note: '', rating: 4, tags: [] }] },
      { id: 'c2', name: '浏览器', apps: [{ id: 'a2', name: 'Arc', libraryId: null, iconSrc: null, note: '', rating: 0, tags: [] }] },
    ]
    const md = buildMarkdown(docWith('apps', bare), { generatedAt })
    expect(md).toContain('| # | 名称 | 评分 |')
    expect(md).toContain('| 1 | Cursor | ★★★★☆ |')
    expect(md).toContain('| 1 | Arc | — |')
    expect(md).not.toContain('备注')
    expect(md).not.toContain('标签')

    const plain: Category[] = [
      { id: 'c1', name: '工具', apps: [{ id: 'a1', name: 'Cursor', libraryId: null, iconSrc: null, note: '', rating: 0, tags: [] }] },
    ]
    const noRating = buildMarkdown(docWith('apps', plain), { generatedAt })
    expect(noRating).toContain('| # | 名称 |')
    expect(noRating).not.toContain('评分')
    expect(noRating).not.toContain('备注')
  })

  it('榜单用「理由」列，备注为空时只保留名称', () => {
    const tier = docWith('tier', [
      {
        id: 'c1',
        name: 'S',
        apps: [{ id: 'a1', name: 'ChatGPT', libraryId: null, iconSrc: null, note: '默认入口', rating: 0, tags: [] }],
      },
    ])
    const md = buildMarkdown(tier, { generatedAt })
    expect(md).toContain('| # | 名称 | 理由 |')
    expect(md).toContain('| 1 | ChatGPT | 默认入口 |')
    expect(md).toContain('## S')
  })

  it('作品类导出导演 / 作者 / 歌手列', () => {
    const film = createFilmsDoc()
    const md = buildMarkdown(film, { generatedAt })
    expect(md).toContain('| # | 名称 | 导演 | 评分 | 一句话推荐 |')
    expect(md).toContain('| 1 | 沙丘：第二部 | 丹尼斯·维伦纽瓦 | ★★★★★ |')

    const music = createMusicDoc()
    const musicMd = buildMarkdown(music, { generatedAt })
    expect(musicMd).toContain('| # | 名称 | 歌手 | 一句话推荐 |')
    expect(musicMd).not.toContain('评分')
  })

  it('清单输出任务列表，保留勾选状态且不受评分影响', () => {
    const md = buildMarkdown(createListDoc(), { generatedAt })
    expect(md).toContain('## 数码')
    expect(md).toContain('- [x] 键盘 —— 换了静音的，手感一般')
    expect(md).toContain('- [ ] 显示器 —— 等 27 寸 5K 降价，现在的色准不够修图')
    expect(md).not.toContain('| # |')
  })

  it('没有条目时给出空状态而不是空表格', () => {
    const md = buildMarkdown(docWith('apps', []), { generatedAt })
    expect(md).toContain('_还没有条目。_')
    expect(md).not.toContain('| # |')
  })

  it('评分星与文件名规则', () => {
    expect(ratingStars(0)).toBe('')
    expect(ratingStars(3)).toBe('★★★☆☆')
    expect(ratingStars(5)).toBe('★★★★★')
    const doc = { ...createDefaultDoc(), title: '我的软件 / 实验' }
    expect(markdownFileName(doc)).toBe('2026-我的软件-实验-apps.md')
    expect(markdownFileName(doc, 'txt')).toMatch(/\.txt$/)
    const yearTitle = { ...createDefaultDoc(), title: '2026 想换的设备与想做的事' }
    expect(markdownFileName(yearTitle)).toBe('2026-想换的设备与想做的事-apps.md')
  })

  it('纯文本按分组输出任务列表', () => {
    const text = buildPlainText(createListDoc())
    expect(text).toContain('【数码】')
    expect(text).toContain('- [x] 键盘')
    expect(text).toContain('- [ ] 显示器')
  })
})
