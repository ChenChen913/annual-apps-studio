import { describe, expect, it } from 'vitest'
import { TEMPLATES, THEMES } from '../src/data/templates'

/**
 * P0：内容类型与风格分层的结构性约束。
 * 名录是一类内容（AI 创作者与信息源），不再出现在风格列表里；
 * 但渲染层仍保留 index 模板，用于承载这类内容的索引网格。
 * P2：新增 receipt / todo 两套清单风格，风格列表变为 14 套、渲染层 15 个模板。
 * P3：新增 coverWall / shelf 两套作品版式，风格列表 16 套、渲染层 17 个模板。
 */
describe('内容与风格分层', () => {
  it('风格列表不含名录，共 16 套', () => {
    expect(THEMES).toHaveLength(16)
    expect(THEMES.some((template) => template.id === 'index')).toBe(false)
    expect(THEMES.some((template) => template.id === 'receipt')).toBe(true)
    expect(THEMES.some((template) => template.id === 'todo')).toBe(true)
    expect(THEMES.some((template) => template.id === 'coverWall')).toBe(true)
    expect(THEMES.some((template) => template.id === 'shelf')).toBe(true)
  })

  it('渲染层保留 17 个模板，名录 / 封面墙 / 货架都可被内容使用', () => {
    expect(TEMPLATES).toHaveLength(17)
    expect(TEMPLATES.some((template) => template.id === 'index')).toBe(true)
  })
})
