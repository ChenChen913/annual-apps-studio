import { describe, expect, it, vi } from 'vitest'

// buildAiPoster 会间接创建 posterStore；单元测试用内存存储，避免 indexedDB 缺失日志。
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

import { CONTENT_KINDS, CONTENT_KIND_LIST } from '../src/data/contentKinds'
import { buildAiPoster } from '../src/lib/aiBridge'
import { diagnoseLayout } from '../src/lib/layoutDiagnostics'
import {
  resolveTemplateRequest,
  templateCompatibility,
} from '../src/lib/templateCompatibility'

describe('内容 × 模板兼容矩阵', () => {
  it('每类内容的默认模板都是原生版式', () => {
    for (const spec of CONTENT_KIND_LIST) {
      expect(templateCompatibility(spec.id, spec.defaultTemplate).level).toBe('native')
    }
  })

  it('推荐列表里的模板都标为适配或原生', () => {
    for (const spec of CONTENT_KIND_LIST) {
      for (const templateId of spec.recommendedThemes) {
        expect(['native', 'recommended']).toContain(
          templateCompatibility(spec.id, templateId).level,
        )
      }
    }
  })

  it('电影 + 小票是可渲染但需微调，不拦截', () => {
    const compatibility = templateCompatibility('films', 'receipt')
    expect(compatibility.level).toBe('fallback')
    expect(compatibility.label).toBe('需微调')
    expect(compatibility.reason).toMatch(/清单行式/)
    expect(compatibility.adjustments.length).toBeGreaterThan(0)

    const resolution = resolveTemplateRequest('films', 'receipt')
    expect(resolution.applied).toBe('receipt')
    expect(resolution.level).toBe('fallback')
    expect(resolution.changed).toBe(false)
  })

  it('电影 + 杂志保留请求模板，只提示封面会被裁成方形', () => {
    const resolution = resolveTemplateRequest('films', 'magazine')
    expect(resolution.applied).toBe('magazine')
    expect(resolution.level).toBe('fallback')
    expect(resolution.reason).toMatch(/封面/)
  })

  it('结构性不兼容会显式替换并说明原因', () => {
    const creators = resolveTemplateRequest('creators', 'magazine')
    expect(creators.applied).toBe('index')
    expect(creators.level).toBe('coerced')
    expect(creators.requested).toBe('magazine')
    expect(creators.changed).toBe(true)

    const list = resolveTemplateRequest('list', 'magazine')
    expect(list.applied).toBe('todo')
    expect(list.level).toBe('coerced')

    const apps = resolveTemplateRequest('apps', 'index')
    expect(apps.applied).toBe('elegant')
    expect(apps.level).toBe('coerced')
  })

  it('无效 template 会回落到默认模板并明确提示', () => {
    const resolution = resolveTemplateRequest('books', 'not-a-template')
    expect(resolution.applied).toBe(CONTENT_KINDS.books.defaultTemplate)
    expect(resolution.level).toBe('coerced')
    expect(resolution.reason).toMatch(/不在可用模板/)
  })
})

describe('Agent 布局诊断', () => {
  it('高密度内容返回 overflow / dense / shrunk 的原因和可调整字段', () => {
    const items = Array.from({ length: 60 }, (_, index) => ({
      name: `应用 ${index}`,
      note: '一句备注',
    }))
    const built = buildAiPoster({ kind: 'apps', ratio: '4:5', items })
    const layout = built.diagnostics.layout

    expect(layout.items).toBe(60)
    expect(layout.dense || layout.shrunk || layout.overflow).toBe(true)
    expect(layout.reasons.length).toBeGreaterThan(0)
    expect(layout.adjustments.map((item) => item.field)).toEqual(
      expect.arrayContaining(['items', 'template', 'ratio']),
    )
    expect(built.diagnostics.warnings.some((warning) => /条|排版|缩小/.test(warning))).toBe(true)
  })

  it('干净内容不报假警告', () => {
    const built = buildAiPoster({
      kind: 'books',
      ratio: '4:5',
      groups: [{ name: '文学', items: [{ name: '百年孤独' }, { name: '长日将尽' }] }],
    })
    expect(built.diagnostics.template.level).toBe('native')
    expect(built.diagnostics.layout.overflow).toBe(false)
    expect(built.diagnostics.warnings).toEqual([])
  })

  it('diagnoseLayout 可单独用于现有文档', () => {
    const built = buildAiPoster({ kind: 'apps', ratio: '16:9', items: [{ name: 'Arc' }] })
    const layout = diagnoseLayout(built.doc)
    expect(layout.ratio).toBe('16:9')
    expect(layout.groups).toBe(1)
    expect(layout.items).toBe(1)
  })
})
