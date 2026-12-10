// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { Poster } from '../src/components/Poster'
import { createAiIndexDoc } from '../src/data/aiIndex'
import { createDefaultCategories, createDefaultDoc } from '../src/data/defaultProject'
import { RATIOS } from '../src/data/ratios'
import { TEMPLATES, getTemplate, resolveTemplateLayout } from '../src/data/templates'
import { createTierBlankDoc, createTierDoc } from '../src/data/tierSample'
import { createListDoc } from '../src/data/listSample'
import type { Category, PosterDoc, RatioId, TemplateId } from '../src/types'

const RATIO_IDS = RATIOS.map((ratio) => ratio.id)
const TEMPLATE_IDS = TEMPLATES.map((template) => template.id)

/**
 * 「切到这套风格」之后的文档：排版来自 `resolveTemplateLayout`，
 * 外观（文字色 / 压暗 / 阴影）来自模板默认值——与 `posterStore.applyTemplate` 一致。
 */
function withTemplate(
  doc: PosterDoc,
  templateId: TemplateId,
  ratio: RatioId,
  categories: Category[] = doc.categories,
): PosterDoc {
  const template = getTemplate(templateId)
  return {
    ...doc,
    templateId,
    ratio,
    ...resolveTemplateLayout(templateId, ratio, categories),
    color: template.defaults.color,
    dim: template.defaults.dim,
    shadow: template.defaults.shadow,
  }
}

/** 三种数据规模：空、默认 20 条、66 条（内置 AI 名录） */
const DATASETS: Array<{ name: string; make: (templateId: TemplateId, ratio: RatioId) => PosterDoc }> = [
  {
    name: '空',
    make: (templateId, ratio) => ({
      ...createDefaultDoc(),
      templateId,
      ratio,
      categories: [],
    }),
  },
  {
    name: '默认 20 条',
    make: (templateId, ratio) =>
      withTemplate(
        { ...createDefaultDoc(), categories: createDefaultCategories() },
        templateId,
        ratio,
        createDefaultCategories(),
      ),
  },
  {
    name: '66 条',
    make: (templateId, ratio) => {
      const base = createAiIndexDoc()
      return withTemplate(base, templateId, ratio, base.categories)
    },
  },
]

afterEach(cleanup)

describe('模板渲染冒烟', () => {
  // 18 条渲染路径 × 6 画幅 × 3 数据规模 = 300+ 次挂载，本地约 3.5s，CI 的 2 核机器会顶到 5s 默认上限
  it('17 套模板 × 6 种画幅 × 3 种数据规模都能渲染出画布', { timeout: 30_000 }, () => {
    const failures: string[] = []
    for (const ratio of RATIO_IDS) {
      for (const templateId of TEMPLATE_IDS) {
        for (const dataset of DATASETS) {
          const doc = dataset.make(templateId, ratio)
          try {
            const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
            const poster = container.querySelector('.poster')
            if (!poster) failures.push(`${templateId}/${ratio}/${dataset.name}: 没有 .poster 根节点`)
            if (container.querySelector('.poster-crash')) {
              failures.push(`${templateId}/${ratio}/${dataset.name}: 落到错误兜底`)
            }
            unmount()
          } catch (error) {
            failures.push(
              `${templateId}/${ratio}/${dataset.name}: ${error instanceof Error ? error.message : String(error)}`,
            )
          }
        }
      }
    }
    expect(failures).toEqual([])
  })

  it('空分类时有内容的模板不会抛错（只渲染标题与页脚）', () => {
    for (const templateId of TEMPLATE_IDS) {
      const doc = { ...createDefaultDoc(), templateId, categories: [] }
      const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
      expect(container.querySelector('.poster'), templateId).toBeTruthy()
      unmount()
    }
  })

  it('榜单内容 × 6 种画幅都能渲染出四个档位', () => {
    const failures: string[] = []
    for (const ratio of RATIO_IDS) {
      for (const doc of [createTierDoc(), createTierBlankDoc()]) {
        const next = { ...doc, ratio }
        const { container, unmount } = render(<Poster ref={createRef()} doc={next} />)
        const poster = container.querySelector('.poster')
        if (!poster?.classList.contains('tpl-tier')) {
          failures.push(`${ratio}: 榜单没有用 tpl-tier 版式`)
        }
        if (container.querySelector('.poster-crash')) failures.push(`${ratio}: 落到错误兜底`)
        if (container.querySelectorAll('.tier-band').length !== 4) {
          failures.push(`${ratio}: 档位数量不是 4`)
        }
        unmount()
      }
    }
    expect(failures).toEqual([])
  })

  it('清单内容 × 6 种画幅都能渲染出勾选框', () => {
    const failures: string[] = []
    for (const ratio of RATIO_IDS) {
      const doc = { ...createListDoc(), ratio }
      const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
      if (!container.querySelector('.poster.tpl-todo')) failures.push(`${ratio}: 没有用 todo 版式`)
      if (container.querySelectorAll('.todo-box').length !== 8) {
        failures.push(`${ratio}: 勾选框数量不是 8`)
      }
      if (!container.querySelector('.todo-item.is-done')) failures.push(`${ratio}: 已完成项没划线`)
      unmount()
    }
    expect(failures).toEqual([])
  })

  it('页脚留空时保留节点但不渲染任何一段文案（零高度）', () => {
    const doc = {
      ...createAiIndexDoc(),
      footer: { note: '', credit: '', promo: '', promoName: '' },
    }
    const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
    // SPEC §3.3：空文案允许零高度，但 DOM 必须存在（verify:layout 靠它校验安全区）
    const foot = container.querySelector('.poster-foot')
    expect(foot).not.toBeNull()
    expect(foot?.classList.contains('poster-foot--empty')).toBe(true)
    expect(foot?.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelector('.poster-foot-note')).toBeNull()
    expect(container.querySelector('.poster-foot-credit')).toBeNull()
    expect(container.querySelector('.poster-foot-promo')).toBeNull()
    unmount()
  })

  it('页脚有内容时按字段渲染（共享 PosterFooter）', () => {
    const doc = {
      ...createAiIndexDoc(),
      footer: { note: '注释文案', credit: '整理人：测试', promo: '关注', promoName: '测试号' },
    }
    const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
    expect(container.querySelector('.poster-foot-note')?.textContent).toBe('注释文案')
    expect(container.querySelector('.poster-foot-credit')?.textContent).toContain('整理人：测试')
    expect(container.querySelector('.poster-foot-promo')?.textContent).toContain('测试号')
    unmount()
  })

  it('名录模板的页脚放在自己的版式流里（idx2-foot）', () => {
    const doc = {
      ...createAiIndexDoc(),
      footer: { note: '', credit: '整理人：测试', promo: '', promoName: '' },
    }
    const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
    expect(container.querySelector('.idx2-foot')).not.toBeNull()
    // 只渲染一条页脚：名录把共享组件放进自己的版式流，渲染层不再补自动页脚
    expect(container.querySelectorAll('.poster-foot').length).toBe(1)
    unmount()
  })
})
