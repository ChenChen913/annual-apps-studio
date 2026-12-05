import { describe, expect, it } from 'vitest'
import { createDefaultDoc } from '../src/data/defaultProject'
import { normalizeDraft } from '../src/lib/drafts'

describe('草稿箱迁移', () => {
  it('旧草稿缺少 kind 时会补成 apps', () => {
    const legacy = { ...createDefaultDoc(), title: '旧草稿' } as Record<string, unknown>
    delete legacy.kind
    delete legacy.schemaVersion

    const draft = normalizeDraft(
      { id: 'd1', name: '旧草稿', savedAt: 1700000000000, doc: legacy },
      1800000000000,
    )

    expect(draft).not.toBeNull()
    expect(draft?.doc.kind).toBe('apps')
    expect(draft?.doc.schemaVersion).toBe(4)
    expect(draft?.name).toBe('旧草稿')
    expect(draft?.savedAt).toBe(1700000000000)
  })

  it('损坏草稿保留原始 doc，不静默丢弃', () => {
    const draft = normalizeDraft({ id: 'bad', name: '', doc: { title: '坏数据' } }, 1800000000000)
    expect(draft).not.toBeNull()
    expect(draft?.id).toBe('bad')
    expect(draft?.name).toBe('未命名草稿')
    expect(draft?.doc.title).toBe('坏数据')
    expect(draft?.savedAt).toBe(1800000000000)
  })

  it('没有 doc 的垃圾条目返回 null', () => {
    expect(normalizeDraft(null)).toBeNull()
    expect(normalizeDraft({ id: 'x' })).toBeNull()
    expect(normalizeDraft({ doc: [] })).toBeNull()
  })
})
