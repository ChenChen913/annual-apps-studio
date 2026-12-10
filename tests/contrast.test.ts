import { describe, expect, it } from 'vitest'
import {
  contrastRatio,
  DARK_INK,
  LIGHT_INK,
  MIN_CONTRAST,
  normalizeHex,
  pickInk,
  ratioFromLuminance,
  relativeLuminance,
  surfaceOf,
} from '../src/lib/contrast'

describe('对比度护栏', () => {
  it('相对亮度符合 WCAG：纯白 1、纯黑 0', () => {
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5)
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5)
    expect(relativeLuminance('#777777')).toBeGreaterThan(0.15)
    expect(relativeLuminance('#777777')).toBeLessThan(0.25)
  })

  it('对比度对称且在 1–21 之间', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1)
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 1)
    expect(contrastRatio('#123456', '#123456')).toBeCloseTo(1, 5)
  })

  it('#abc 会展开成 #aabbcc，非法色值返回 null', () => {
    expect(normalizeHex('#abc')).toBe('#aabbcc')
    expect(normalizeHex('#AABBCC')).toBe('#aabbcc')
    expect(normalizeHex('red')).toBeNull()
    expect(normalizeHex('')).toBeNull()
  })

  it('纸面类风格用纸色判断表面亮度', () => {
    const surface = surfaceOf({ paper: '#fffbf8' })
    expect(surface.kind).toBe('paper')
    expect(surface.luminance).toBeGreaterThan(0.9)
  })

  it('采样优先于 light 标记，且 dim 会把表面压暗', () => {
    const bright = surfaceOf({ sample: 0.9, bgLight: false })
    expect(bright.kind).toBe('sample')
    const dimmed = surfaceOf({ sample: 0.9, dim: 60 })
    expect(dimmed.luminance).toBeLessThan(bright.luminance * 0.5)
  })

  it('没有任何来源时按深底回退，保留白色文字', () => {
    const surface = surfaceOf({})
    expect(surface.kind).toBe('fallback')
    const decision = pickInk('#ffffff', {})
    expect(decision.color).toBe(LIGHT_INK)
    expect(decision.flipped).toBe(false)
  })

  it('浅色纸面配白字会翻成深字，并标记 flipped', () => {
    const decision = pickInk('#ffffff', { paper: '#fffbf8' })
    expect(decision.color).toBe(DARK_INK)
    expect(decision.flipped).toBe(true)
    expect(decision.adequate).toBe(true)
    expect(contrastRatio(decision.color, '#fffbf8')).toBeGreaterThanOrEqual(MIN_CONTRAST)
  })

  it('深色背景配深字会翻成白字', () => {
    const decision = pickInk('#232a25', { bgLight: false })
    expect(decision.color).toBe(LIGHT_INK)
    expect(decision.flipped).toBe(true)
  })

  it('已经达标的颜色原样保留，不打扰用户的选择', () => {
    const decision = pickInk('#f0e6d2', { bgLight: false, dim: 20 })
    expect(decision.color).toBe('#f0e6d2')
    expect(decision.flipped).toBe(false)
  })

  it('中灰底两边都不足 4.5:1 时仍返回更优的一极并标记 adequate=false', () => {
    const mid = ratioFromLuminance(0.22, 0.22)
    expect(mid).toBeCloseTo(1, 5)
    const decision = pickInk('#808080', { sample: 0.22 })
    expect(['#232a25', '#ffffff']).toContain(decision.color)
    expect(decision.adequate).toBe(false)
  })

  it('幂等：同一输入重复调用结果一致', () => {
    const first = pickInk('#ffffff', { paper: '#f3f0e6' })
    const second = pickInk('#ffffff', { paper: '#f3f0e6' })
    expect(second).toEqual(first)
  })

  it('8 位 / 非法十六进制不会抛错', () => {
    expect(() => pickInk('#12345678', { bgLight: true })).not.toThrow()
    expect(() => relativeLuminance('not-a-color')).not.toThrow()
  })
})
