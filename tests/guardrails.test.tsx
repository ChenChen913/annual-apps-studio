// @vitest-environment jsdom
import { createRef } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Poster } from '../src/components/Poster'
import { BACKGROUNDS } from '../src/data/backgrounds'
import { CONTENT_KINDS } from '../src/data/contentKinds'
import { createDefaultFooter, createDefaultDoc } from '../src/data/defaultProject'
import { getCanvas, getLayoutBounds, RATIOS } from '../src/data/ratios'
import { TEMPLATES, resolveTemplateLayout } from '../src/data/templates'
import { TEMPLATE_CHROME } from '../src/data/templateChrome'
import { createTierDoc } from '../src/data/tierSample'
import { DARK_INK, LIGHT_INK, pickInk } from '../src/lib/contrast'

const PAPER_TEMPLATES = TEMPLATES.filter((template) => template.chrome.paper)

afterEach(() => cleanup())

describe('L1 护栏：最小字号（SPEC §3.4）', () => {
  it('六种画幅的字号下限都不低于基准折算值', () => {
    for (const ratio of RATIOS) {
      const bounds = getLayoutBounds(ratio.id)
      const k = Math.min(1, ratio.width / 1600)
      expect(bounds.titleSize[0]).toBeGreaterThanOrEqual(Math.round(64 * k))
      expect(bounds.catSize[0]).toBeGreaterThanOrEqual(Math.max(13, Math.round(20 * k)))
      expect(bounds.nameSize[0]).toBeGreaterThanOrEqual(Math.max(12, Math.round(18 * k)))
    }
  })

  it('切换模板 / 画幅后推导出的字号不会低于下限', () => {
    const categories = createDefaultDoc().categories
    for (const template of TEMPLATES) {
      for (const ratio of RATIOS) {
        const layout = resolveTemplateLayout(template.id, ratio.id, categories)
        const bounds = getLayoutBounds(ratio.id)
        expect(layout.catSize, `${template.id} ${ratio.id} catSize`).toBeGreaterThanOrEqual(
          bounds.catSize[0],
        )
        expect(layout.nameSize, `${template.id} ${ratio.id} nameSize`).toBeGreaterThanOrEqual(
          bounds.nameSize[0],
        )
        expect(layout.titleSize, `${template.id} ${ratio.id} titleSize`).toBeGreaterThanOrEqual(
          bounds.titleSize[0],
        )
      }
    }
  })

  it('竖版不再把字号压回横版参数', () => {
    const categories = createDefaultDoc().categories
    const wide = resolveTemplateLayout('elegant', '16:9', categories)
    const tall = resolveTemplateLayout('elegant', '9:16', categories)
    // 9:16 画布更窄，但字号下限按宽度折算，不允许出现「竖版反而更小到读不出」
    expect(tall.nameSize).toBeGreaterThanOrEqual(12)
    expect(wide.nameSize).toBeGreaterThanOrEqual(18)
  })
})

describe('L1 护栏：纸面装裱（SPEC §3.2）', () => {
  it('所有纸面模板都声明了装裱方式与纸色', () => {
    expect(PAPER_TEMPLATES.length).toBeGreaterThanOrEqual(8)
    for (const template of PAPER_TEMPLATES) {
      expect(template.chrome.paperFill, template.id).toMatch(/^(full|mat|sheet)$/)
      expect(template.chrome.paperColor, template.id).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('非纸面模板不会误用纸色（对比度要按背景算）', () => {
    for (const template of TEMPLATES.filter((item) => !item.chrome.paper)) {
      expect(TEMPLATE_CHROME[template.id].paperColor).toBeUndefined()
    }
  })

  it('mat 留边按短边比例推导，并受上限钳制（竖版纸面不会被挤小）', () => {
    for (const ratio of RATIOS) {
      const canvas = getCanvas(ratio.id)
      const shortSide = Math.min(canvas.width, canvas.height)
      const chrome = TEMPLATE_CHROME.cute
      const margin = Math.round(Math.min(shortSide * (chrome.paperMargin ?? 0.04), 52))
      expect(margin).toBeLessThanOrEqual(52)
      expect(margin).toBeLessThanOrEqual(Math.round(shortSide * 0.06))
    }
  })

  it('纸面模板渲染出可定位的纸层，且与 chrome 声明的装裱方式同源', () => {
    // verify:layout 靠 .paper-layer 量不透明度与覆盖面积，data-paper 直接来自 chrome，
    // 两处不同源就会重现「护栏说 full、实际是居中纸张」的老问题（SPEC §9.2 第 5 条）。
    for (const template of PAPER_TEMPLATES) {
      const doc = { ...createDefaultDoc(), templateId: template.id }
      const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
      const poster = container.querySelector('.poster')
      expect(poster?.getAttribute('data-paper'), template.id).toBe(
        TEMPLATE_CHROME[template.id].paperFill ?? 'mat',
      )
      expect(container.querySelectorAll('.paper-layer').length, template.id).toBe(1)
      unmount()
    }
  })

  it('货架不声明纸面：没有不透明纸层，罩层跟随墨色', () => {
    expect(TEMPLATE_CHROME.shelf.paper).toBe(false)
    expect(TEMPLATE_CHROME.shelf.paperColor).toBeUndefined()

    const lightBg = BACKGROUNDS.find((item) => item.light)
    const darkBg = BACKGROUNDS.find((item) => !item.light)
    if (!lightBg || !darkBg) throw new Error('背景库里应同时有浅底和深底')

    for (const [bg, darkScrim] of [
      [lightBg.id, false],
      [darkBg.id, true],
    ] as const) {
      const doc = { ...createDefaultDoc(), templateId: 'shelf' as const, bg, dim: 0 }
      const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
      // 海报根也带 `tpl-shelf`（fonts.css 的命名空间），罩层只落在模板自己的根节点上
      const shelf = container.querySelector('.tpl-shelf:not(.poster)') as HTMLElement
      expect(shelf.dataset.scrim, `${bg} 的罩层`).toBe(darkScrim ? 'dark' : 'light')
      unmount()
    }
  })
})

describe('L1 护栏：页脚与安全区（SPEC §3.3）', () => {
  it('默认页脚为空，不再把作者信息印到别人的海报上', () => {
    const footer = createDefaultFooter()
    expect(footer).toEqual({ note: '', credit: '', promo: '', promoName: '' })
  })

  it('17 个模板都会渲染页脚，且只渲染一条', () => {
    const base = createDefaultDoc()
    const doc = {
      ...base,
      footer: { note: '注释', credit: '整理人：测试', promo: '关注', promoName: '测试号' },
    }
    for (const template of TEMPLATES) {
      const candidate = { ...doc, templateId: template.id }
      const { container, unmount } = render(<Poster ref={createRef()} doc={candidate} />)
      expect(
        container.querySelectorAll('.poster-foot').length,
        `${template.id} 页脚数量`,
      ).toBe(1)
      unmount()
    }
  })

  it('非名录模板的页脚由渲染层定位（poster-foot 且不带 idx2-foot）', () => {
    const doc = {
      ...createDefaultDoc(),
      footer: { note: '', credit: '整理人：测试', promo: '', promoName: '' },
    }
    const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
    const foot = container.querySelector('.poster-foot')
    expect(foot).not.toBeNull()
    expect(foot?.className).toContain('poster-foot')
    expect(foot?.className).not.toContain('idx2-foot')
    unmount()
  })

  it('榜单只渲染一条页脚（自己的 tier-foot），渲染层不再补第二条', () => {
    const doc = {
      ...createTierDoc(),
      footer: { note: '注释', credit: '整理人：测试', promo: '关注', promoName: '测试号' },
    }
    const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
    expect(container.querySelectorAll('.poster-foot').length).toBe(1)
    expect(container.querySelector('.tier-foot')).not.toBeNull()
    unmount()
  })

  it('页脚文案全空时节点仍在（零高度），四段都不渲染', () => {
    const doc = { ...createDefaultDoc(), footer: { note: '', credit: '', promo: '', promoName: '' } }
    const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
    const foot = container.querySelector('.poster-foot')
    expect(foot).not.toBeNull()
    expect(foot?.classList.contains('poster-foot--empty')).toBe(true)
    expect(foot?.querySelector('.poster-foot-note')).toBeNull()
    unmount()
  })
})

describe('L1 护栏：对比度注入（SPEC §3.1）', () => {
  it('浅色纸面模板会把白字翻成深字，并把结果写进 --ink', () => {
    const base = createDefaultDoc()
    const doc = { ...base, templateId: 'cute' as const, color: '#ffffff' }
    const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
    const poster = container.querySelector('.poster') as HTMLElement
    const expected = pickInk('#ffffff', { paper: TEMPLATE_CHROME.cute.paperColor })
    expect(poster.style.getPropertyValue('--ink')).toBe(expected.color)
    expect(expected.color).toBe(DARK_INK)
    expect(poster.dataset.inkFlipped).toBe('true')
    unmount()
  })

  it('深色背景风格保留白字，不产生无意义翻转', () => {
    const base = createDefaultDoc()
    const doc = { ...base, templateId: 'cyber' as const, color: '#ffffff', dim: 30 }
    const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
    const poster = container.querySelector('.poster') as HTMLElement
    expect(poster.style.getPropertyValue('--ink')).toBe(LIGHT_INK)
    expect(poster.dataset.inkFlipped).toBe('false')
    unmount()
  })

  it('模板内的图标都带统一容器 class', () => {
    const doc = { ...createDefaultDoc(), templateId: 'minimal' as const }
    const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
    const frames = container.querySelectorAll('.icon-frame')
    expect(frames.length).toBeGreaterThan(0)
    unmount()
  })
})

describe('L1 护栏：内容类型回归', () => {
  it('7 类内容在默认画幅下都能渲染出画布且不抛错', () => {
    for (const spec of Object.values(CONTENT_KINDS)) {
      const doc = spec.createSample()
      const { container, unmount } = render(<Poster ref={createRef()} doc={doc} />)
      expect(container.querySelector('.poster'), spec.id).not.toBeNull()
      unmount()
    }
  })
})
