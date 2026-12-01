// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { Poster } from '../src/components/Poster'
import { createAiIndexDoc } from '../src/data/aiIndex'
import { createDefaultCategories, createDefaultDoc } from '../src/data/defaultProject'
import { RATIOS } from '../src/data/ratios'
import { TEMPLATES, resolveTemplateLayout } from '../src/data/templates'
import type { PosterDoc, RatioId, TemplateId } from '../src/types'

const RATIO_IDS = RATIOS.map((ratio) => ratio.id)
const TEMPLATE_IDS = TEMPLATES.map((template) => template.id)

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
    make: (templateId, ratio) => ({
      ...createDefaultDoc(),
      templateId,
      ratio,
      categories: createDefaultCategories(),
      ...resolveTemplateLayout(templateId, ratio, createDefaultCategories()),
    }),
  },
  {
    name: '66 条',
    make: (templateId, ratio) => {
      const base = createAiIndexDoc()
      return {
        ...base,
        templateId,
        ratio,
        ...resolveTemplateLayout(templateId, ratio, base.categories),
      }
    },
  },
]

afterEach(cleanup)

describe('模板渲染冒烟', () => {
  it('13 套模板 × 6 种画幅 × 3 种数据规模都能渲染出画布', () => {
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

  it('页脚留空时名录模板不会渲染署名区', () => {
    const doc = {
      ...createAiIndexDoc(),
      footer: { note: '', credit: '', promo: '', promoName: '' },
    }
    const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
    expect(container.querySelector('.idx2-note')).toBeNull()
    expect(container.querySelector('.idx2-credit')).toBeNull()
    unmount()
  })

  it('页脚有内容时名录模板按字段渲染', () => {
    const doc = {
      ...createAiIndexDoc(),
      footer: { note: '注释文案', credit: '整理人：测试', promo: '关注', promoName: '测试号' },
    }
    const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
    expect(container.querySelector('.idx2-note')?.textContent).toBe('注释文案')
    expect(container.querySelector('.idx2-credit')?.textContent).toContain('整理人：测试')
    expect(container.querySelector('.idx2-credit')?.textContent).toContain('测试号')
    unmount()
  })
})
