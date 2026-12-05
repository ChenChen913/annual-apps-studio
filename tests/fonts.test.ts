import { describe, expect, it } from 'vitest'
import {
  ALL_FONT_PAIRING_IDS,
  CJK_FONT_IDS,
  FONT_PAIRINGS,
  FONT_STACKS,
  LATIN_FONT_IDS,
  TEMPLATE_FONT_PAIRINGS,
  defaultFontPairing,
  fontPairingScope,
  fontRoleStack,
  getFontPairing,
  getPosterFonts,
  sanitizeFontPairing,
  sanitizePosterFonts,
} from '../src/data/fonts'
import { createDefaultDoc } from '../src/data/defaultProject'
import { createTierDoc } from '../src/data/tierSample'
import { sanitizeDoc } from '../src/lib/project'

const SCOPES = Object.keys(TEMPLATE_FONT_PAIRINGS) as Array<keyof typeof TEMPLATE_FONT_PAIRINGS>

describe('字体搭配注册表', () => {
  it('每套模板都有默认搭配，且所有搭配都可选', () => {
    for (const scope of SCOPES) {
      const spec = TEMPLATE_FONT_PAIRINGS[scope]
      expect(spec.options, scope).toEqual(ALL_FONT_PAIRING_IDS)
      expect(spec.options, scope).toContain(spec.default)
      for (const id of spec.options) {
        expect(FONT_PAIRINGS[id], `${scope}/${id}`).toBeTruthy()
      }
    }
  })

  it('每套搭配都同时指定中文与英数，且字族栈已登记', () => {
    for (const pairing of Object.values(FONT_PAIRINGS)) {
      const { fonts } = pairing
      expect(CJK_FONT_IDS, pairing.id).toContain(fonts.titleCjk)
      expect(CJK_FONT_IDS, pairing.id).toContain(fonts.categoryCjk)
      expect(FONT_STACKS[fonts.titleCjk], pairing.id).toBeTruthy()
      expect(FONT_STACKS[fonts.categoryCjk], pairing.id).toBeTruthy()
      for (const latin of [fonts.titleLatin, fonts.categoryLatin]) {
        if (latin !== 'same') expect(LATIN_FONT_IDS, pairing.id).toContain(latin)
      }
    }
  })

  it('英数字体排在中文字体前，same 只保留中文字族', () => {
    expect(
      fontRoleStack(
        { titleCjk: 'huiwen', titleLatin: 'bebas', categoryCjk: 'zhuque', categoryLatin: 'same' },
        'title',
      ),
    ).toBe('var(--font-display), var(--font-huiwen)')
    expect(
      fontRoleStack(
        { titleCjk: 'huiwen', titleLatin: 'bebas', categoryCjk: 'zhuque', categoryLatin: 'same' },
        'category',
      ),
    ).toBe('var(--font-zhuque)')
  })

  it('中文字族 10 款、西文字族 18 款，全部有可解析的字体栈', () => {
    expect(CJK_FONT_IDS).toHaveLength(10)
    expect(LATIN_FONT_IDS).toHaveLength(18)
    expect(Object.keys(FONT_STACKS)).toHaveLength(28)
    for (const id of [...CJK_FONT_IDS, ...LATIN_FONT_IDS]) {
      expect(FONT_STACKS[id], id).toBeTruthy()
    }
  })

  it('非法搭配会回落到当前模板默认值，跨模板搭配不再被裁掉', () => {
    expect(sanitizeFontPairing('not-a-font', 'elegant')).toBe(defaultFontPairing('elegant'))
    expect(sanitizeFontPairing('toString', 'elegant')).toBe(defaultFontPairing('elegant'))
    expect(sanitizeFontPairing('pixel-arcade', 'elegant')).toBe('pixel-arcade')
    expect(getFontPairing(undefined, 'newspaper').id).toBe('newspaper-print')
  })

  it('榜单使用独立的 tier 作用域', () => {
    expect(fontPairingScope(createTierDoc())).toBe('tier')
    expect(defaultFontPairing('tier')).toBe('tier-bold')
  })
})

describe('自定义字体', () => {
  it('合法的自定义字体原样保留，非法项回落到当前搭配', () => {
    const fallback = FONT_PAIRINGS['huiwen-editorial'].fonts
    const clean = sanitizePosterFonts(
      {
        titleCjk: 'smiley',
        titleLatin: 'anton',
        categoryCjk: 'not-a-font',
        categoryLatin: 'also-not-a-font',
      },
      fallback,
    )
    expect(clean).toEqual({
      titleCjk: 'smiley',
      titleLatin: 'anton',
      categoryCjk: fallback.categoryCjk,
      categoryLatin: fallback.categoryLatin,
    })
  })

  it('没有自定义字体时继续使用搭配，不伪造 fonts 字段', () => {
    const doc = createDefaultDoc()
    expect(doc.fonts).toBeUndefined()
    expect(getPosterFonts(doc)).toEqual(FONT_PAIRINGS[doc.fontPairing].fonts)
  })

  it('自定义字体优先于搭配', () => {
    const doc = {
      ...createDefaultDoc(),
      fonts: {
        titleCjk: 'smiley' as const,
        titleLatin: 'anton' as const,
        categoryCjk: 'zhuque' as const,
        categoryLatin: 'same' as const,
      },
    }
    expect(getPosterFonts(doc)).toEqual(doc.fonts)
  })
})

describe('旧文档补齐字体搭配', () => {
  it('缺少 fontPairing 的软件文档补当前模板默认值', () => {
    const legacy: Record<string, unknown> = { ...createDefaultDoc(), templateId: 'newspaper' }
    delete legacy.fontPairing
    expect(sanitizeDoc(legacy).fontPairing).toBe('newspaper-print')
  })

  it('缺少 fontPairing 的榜单文档补 tier 默认值', () => {
    const legacy: Record<string, unknown> = { ...createTierDoc() }
    delete legacy.fontPairing
    expect(sanitizeDoc(legacy).fontPairing).toBe('tier-bold')
  })

  it('其他模板的搭配会保留，不再被收回', () => {
    const doc = { ...createDefaultDoc(), templateId: 'pixel', fontPairing: 'huiwen-editorial' }
    expect(sanitizeDoc(doc).fontPairing).toBe('huiwen-editorial')
  })

  it('项目文件里的自定义字体能通过 sanitizeDoc 保留', () => {
    const doc = {
      ...createDefaultDoc(),
      fonts: {
        titleCjk: 'nanxi',
        titleLatin: 'playfair',
        categoryCjk: 'chill',
        categoryLatin: 'same',
      },
    }
    expect(sanitizeDoc(doc).fonts).toEqual(doc.fonts)
  })
})
