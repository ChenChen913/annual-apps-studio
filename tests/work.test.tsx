// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { Poster } from '../src/components/Poster'
import { RATIOS } from '../src/data/ratios'
import { createListDoc } from '../src/data/listSample'
import { createBooksDoc, createFilmsDoc, createMusicDoc } from '../src/data/workSample'
import { sanitizeDoc } from '../src/lib/project'
import type { PosterDoc } from '../src/types'

const RATIO_IDS = RATIOS.map((ratio) => ratio.id)

afterEach(cleanup)

function renderPoster(doc: PosterDoc) {
  const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
  return { container, unmount }
}

describe('作品类内容（P3）', () => {
  it('片单 / 书单 / 音乐示例在 6 种画幅下都能渲染', () => {
    const failures: string[] = []
    for (const ratio of RATIO_IDS) {
      const cases: Array<[string, PosterDoc, string, number]> = [
        ['films', createFilmsDoc(), '.cover-card', 12],
        ['books', createBooksDoc(), '.shelf-book', 30],
        ['music', createMusicDoc(), '.cover-card', 12],
      ]
      for (const [name, doc, selector, count] of cases) {
        const { container, unmount } = renderPoster({ ...doc, ratio })
        if (container.querySelector('.poster-crash')) failures.push(`${name}/${ratio}: 落到错误兜底`)
        const found = container.querySelectorAll(selector).length
        if (found !== count) failures.push(`${name}/${ratio}: ${selector} 数量 ${found}，应为 ${count}`)
        unmount()
      }
    }
    expect(failures).toEqual([])
  })

  it.each([1, 5, 12, 13, 41])('片单和音乐各保留 %i 个条目与组名', (count) => {
    for (const doc of [createFilmsDoc(), createMusicDoc()]) {
      const group = doc.categories[0]
      const apps = Array.from({ length: count }, (_, i) => ({ ...group.apps[0], id: 'item-' + i }))
      const { container, unmount } = renderPoster({ ...doc, categories: [{ ...group, apps }] })
      expect(container.querySelector('.cw-body h2')?.textContent).toContain(group.name)
      expect(container.querySelectorAll('.cover-card')).toHaveLength(count)
      expect(container.querySelectorAll('.cover-score')).toHaveLength(doc.kind === 'music' ? 0 : count)
      unmount()
    }
  })

  it('三十本书合到同一组时续架并保留所有作者', () => {
    const doc = createBooksDoc()
    const apps = doc.categories.flatMap((g) => g.apps)
    const { container } = renderPoster({ ...doc, categories: [{ ...doc.categories[0], apps }] })
    expect(container.querySelectorAll('.shelf-row')).toHaveLength(3)
    const rows = Array.from(container.querySelectorAll('.shelf-spine-text'))
    expect(rows.map((r) => r.querySelector('span')?.textContent)).toEqual(apps.map((a) => a.subtitle))
    expect(rows.map((r) => r.querySelector('b')?.textContent)).toEqual(apps.map((a) => a.name))
  })

  it('小票按真实完成数汇总，收起空备注', () => {
    const doc = createListDoc()
    const { container } = renderPoster({ ...doc, templateId: 'receipt' })
    expect(container.querySelector('.receipt-total')?.textContent).toContain('完成 2/8剩余 6')
    expect(container.querySelectorAll('.receipt-note')).toHaveLength(8)
    const categories = doc.categories.map((g) => ({
      ...g,
      apps: g.apps.map((a) => ({ ...a, done: true, note: '' })),
    }))
    const second = renderPoster({ ...doc, templateId: 'receipt', categories }).container
    expect(second.querySelector('.receipt-total')?.textContent).toContain('完成 8/8剩余 0')
    expect(second.querySelectorAll('.receipt-note')).toHaveLength(0)
  })

  it('封面按焦点裁切，缺图时用渐变占位', () => {
    const films = createFilmsDoc()
    const first = films.categories[0].apps[0]
    const focused: PosterDoc = {
      ...films,
      categories: [
        {
          ...films.categories[0],
          apps: [{ ...first, focusX: 0, focusY: 100 }],
        },
      ],
    }
    const { container, unmount } = renderPoster(focused)
    const image = container.querySelector<HTMLImageElement>('.cover-frame img')
    expect(image).toBeTruthy()
    expect(image?.style.objectPosition).toBe('0% 100%')
    unmount()

    const fallback = renderPoster({
      ...focused,
      categories: [{ ...films.categories[0], apps: [{ ...first, iconSrc: null }] }],
    })
    expect(fallback.container.querySelector('.cover-fallback')).toBeTruthy()
    fallback.unmount()
  })

  it('封面焦点、副标题与年份经过 sanitize 后保留并在范围内', () => {
    const doc = createFilmsDoc()
    const first = doc.categories[0].apps[0]
    const clean = sanitizeDoc({
      ...doc,
      categories: [
        {
          ...doc.categories[0],
          apps: [{ ...first, subtitle: '测试导演', focusX: 140, focusY: -20, year: 2025 }],
        },
      ],
    })
    const app = clean.categories[0].apps[0]
    expect(clean.kind).toBe('films')
    expect(app.subtitle).toBe('测试导演')
    expect(app.focusX).toBe(100)
    expect(app.focusY).toBe(0)
    expect(app.year).toBe(2025)
  })

  it('旧文档没有 subtitle / focus 时补默认值，不影响打开', () => {
    const doc = createMusicDoc()
    const first = doc.categories[0].apps[0]
    const legacy = {
      ...doc,
      categories: [
        {
          ...doc.categories[0],
          apps: [
            {
              id: first.id,
              name: first.name,
              libraryId: null,
              iconSrc: null,
              note: '',
              rating: 0,
              tags: [],
            },
          ],
        },
      ],
    }
    const clean = sanitizeDoc(legacy)
    expect(clean.categories[0].apps[0].subtitle).toBe('')
    expect(clean.categories[0].apps[0].focusX).toBe(50)
    expect(clean.categories[0].apps[0].focusY).toBe(50)
  })
})
