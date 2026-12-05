import { describe, expect, it } from 'vitest'
import { CONTENT_KIND_LIST, CONTENT_KINDS } from '../src/data/contentKinds'
import { createDefaultDoc } from '../src/data/defaultProject'
import { TEMPLATES } from '../src/data/templates'
import { createTierBlankDoc, createTierDoc } from '../src/data/tierSample'
import { createProjectFile, readProjectData, readProjectFile, sanitizeDoc, sanitizeProject } from '../src/lib/project'
import { IMAGE_LIMITS, MAX_PROJECT_FILE_BYTES } from '../src/lib/limits'

describe('schema v4 迁移', () => {
  it('13 个模板的旧文档都能补出 kind', () => {
    for (const template of TEMPLATES) {
      const legacy: Record<string, unknown> = { ...createDefaultDoc(), templateId: template.id }
      delete legacy.kind
      delete legacy.schemaVersion
      const doc = sanitizeDoc(legacy)
      expect(doc.schemaVersion, template.id).toBe(4)
      expect(doc.kind, template.id).toBe(template.id === 'index' ? 'creators' : 'apps')
    }
  })

  it('v3 项目文件（doc 包一层）迁移成 v4 单页', () => {
    const v3 = {
      kind: 'annual-apps-project',
      schemaVersion: 3,
      savedAt: '2026-01-01T00:00:00.000Z',
      doc: createDefaultDoc(),
    }
    const { project, doc } = sanitizeProject(v3)
    expect(project.schemaVersion).toBe(4)
    expect(project.pages).toHaveLength(1)
    expect(project.pages[0].id).toBe(project.activePageId)
    expect(doc.kind).toBe('apps')
    expect(doc.categories.length).toBe(createDefaultDoc().categories.length)
  })

  it('v4 多页项目按 activePageId 取当前页，其余页原样保留', () => {
    const v4 = {
      kind: 'annual-apps-project',
      schemaVersion: 4,
      savedAt: '2026-02-02T00:00:00.000Z',
      pages: [
        { id: 'p1', doc: createDefaultDoc() },
        { id: 'p2', doc: createTierDoc() },
      ],
      activePageId: 'p2',
    }
    const { project, doc } = sanitizeProject(v4)
    expect(project.pages.map((page) => page.id)).toEqual(['p1', 'p2'])
    expect(project.activePageId).toBe('p2')
    expect(doc.kind).toBe('tier')
  })

  it('createProjectFile 输出 v4 单页并可再读回', () => {
    const file = createProjectFile(createTierDoc())
    expect(file.schemaVersion).toBe(4)
    expect(file.pages).toHaveLength(1)
    expect(file.pages[0].doc.kind).toBe('tier')
    expect(file.activePageId).toBe(file.pages[0].id)
    const roundTrip = sanitizeProject(JSON.parse(JSON.stringify(file)))
    expect(roundTrip.doc.kind).toBe('tier')
    expect(roundTrip.doc.categories).toHaveLength(4)
  })

  it('多页项目导入会拒绝，而不是静默只取当前页', () => {
    const file = {
      kind: 'annual-apps-project',
      schemaVersion: 4,
      pages: [
        { id: 'p1', doc: createDefaultDoc() },
        { id: 'p2', doc: createTierDoc() },
      ],
      activePageId: 'p2',
    }
    expect(() => readProjectData(file)).toThrow(/只支持单页项目/)
  })

  it('超大项目文件在 file.text() 之前就被拒绝', async () => {
    const file = {
      size: MAX_PROJECT_FILE_BYTES + 1,
      text: async () => {
        throw new Error('不应读取超大文件')
      },
    } as unknown as File
    await expect(readProjectFile(file)).rejects.toThrow(/32MB/)
  })

  it('项目内单张背景图超过 20MB 时拒绝导入', () => {
    const prefix = 'data:image/webp;base64,'
    const doc = {
      ...createDefaultDoc(),
      bg: 'custom',
      customBg: `${prefix}${'A'.repeat(IMAGE_LIMITS.background.dataUrlChars)}`,
    }
    expect(() => readProjectData(doc)).toThrow(/背景图片数据超过 20MB/)
  })
})

describe('内容类型注册表', () => {
  it('三种类型的示例与空白工厂都产出对应 kind', () => {
    for (const spec of CONTENT_KIND_LIST) {
      expect(spec.createSample().kind, spec.id).toBe(spec.id)
      expect(spec.createBlank().kind, spec.id).toBe(spec.id)
    }
  })

  it('榜单示例为 S/A/B/C 四档共 12 条，理由不超过 30 字', () => {
    const doc = createTierDoc()
    expect(doc.categories.map((category) => category.name)).toEqual(['S', 'A', 'B', 'C'])
    const apps = doc.categories.flatMap((category) => category.apps)
    expect(apps).toHaveLength(12)
    for (const app of apps) {
      expect(app.note.length, app.name).toBeLessThanOrEqual(CONTENT_KINDS.tier.noteMax)
    }
  })

  it('空白榜单保留四个空档位', () => {
    const doc = createTierBlankDoc()
    expect(doc.kind).toBe('tier')
    expect(doc.categories).toHaveLength(4)
    expect(doc.categories.every((category) => category.apps.length === 0)).toBe(true)
  })
})
