import { describe, expect, it } from 'vitest'
import {
  FONT_PAIRINGS,
  FONT_STACKS,
  TEMPLATE_FONT_PAIRINGS,
  defaultFontPairing,
  fontPairingScope,
  getFontPairing,
  sanitizeFontPairing,
} from '../src/data/fonts'
import { createDefaultDoc } from '../src/data/defaultProject'
import { createTierDoc } from '../src/data/tierSample'
import { sanitizeDoc } from '../src/lib/project'

const SCOPES = Object.keys(TEMPLATE_FONT_PAIRINGS) as Array<keyof typeof TEMPLATE_FONT_PAIRINGS>

describe('字体搭配注册表', () => {
  it('每套模板都有 2–3 个可用搭配，默认值在选项内', () => {
    for (const scope of SCOPES) {
      const spec = TEMPLATE_FONT_PAIRINGS[scope]
      expect(spec.options.length, scope).toBeGreaterThanOrEqual(2)
      expect(spec.options.length, scope).toBeLessThanOrEqual(3)
      expect(spec.options, scope).toContain(spec.default)
      for (const id of spec.options) {
        expect(FONT_PAIRINGS[id], `${scope}/${id}`).toBeTruthy()
      }
    }
  })

  it('所有搭配的字族栈都已登记', () => {
    for (const pairing of Object.values(FONT_PAIRINGS)) {
      expect(FONT_STACKS[pairing.title], pairing.id).toBeTruthy()
      expect(FONT_STACKS[pairing.category], pairing.id).toBeTruthy()
    }
  })

  it('非法搭配会回落到当前模板默认值', () => {
    expect(sanitizeFontPairing('not-a-font', 'elegant')).toBe(defaultFontPairing('elegant'))
    expect(sanitizeFontPairing('pixel-arcade', 'elegant')).toBe(defaultFontPairing('elegant'))
    expect(getFontPairing(undefined, 'newspaper').id).toBe('newspaper-print')
  })

  it('榜单使用独立的 tier 作用域', () => {
    expect(fontPairingScope(createTierDoc())).toBe('tier')
    expect(defaultFontPairing('tier')).toBe('tier-bold')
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

  it('不属于当前模板的搭配会被收回，不会带到别的模板', () => {
    const doc = { ...createDefaultDoc(), templateId: 'pixel', fontPairing: 'huiwen-editorial' }
    expect(sanitizeDoc(doc).fontPairing).toBe('pixel-arcade')
  })
})
