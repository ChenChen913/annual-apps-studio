import type { PosterDoc } from '../types'
import { uid } from './id'
import { sanitizeDoc } from './project'

export type Draft = {
  id: string
  name: string
  savedAt: number
  doc: PosterDoc
}

/**
 * 草稿箱的旧数据迁移。
 *
 * v4 之前的草稿没有 `kind` 等字段。直接读 `draft.doc.kind` 会让整个编辑器
 * 进入错误页；这里统一过一遍 `sanitizeDoc`，补出旧字段。
 * 校验失败的草稿保留原始内容，由 UI 标记为不可载入，不能静默删除用户数据。
 */
export function normalizeDraft(value: unknown, now = Date.now()): Draft | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Partial<Draft>
  if (!raw.doc || typeof raw.doc !== 'object' || Array.isArray(raw.doc)) return null

  const id = typeof raw.id === 'string' && raw.id ? raw.id : uid('draft')
  const savedAt =
    typeof raw.savedAt === 'number' && Number.isFinite(raw.savedAt) ? raw.savedAt : now
  const rawName = typeof raw.name === 'string' ? raw.name.trim() : ''

  try {
    const doc = sanitizeDoc(raw.doc)
    return {
      id,
      name: rawName || doc.title.trim() || '未命名草稿',
      savedAt,
      doc,
    }
  } catch {
    return {
      id,
      name: rawName || '未命名草稿',
      savedAt,
      doc: raw.doc,
    }
  }
}
