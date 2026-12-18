import { del, get, set as write, update } from 'idb-keyval'
import type { PosterDoc } from '../types'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error' | 'read-error' | 'conflict' | 'loading'
type Pending = string | (() => string)
type Slot = {
  status: SaveState
  raw?: unknown
  pending?: Pending
  timer?: ReturnType<typeof setTimeout>
  task?: Promise<boolean>
}

export const DOCUMENT = 'annual-apps-studio-v2'
export const DRAFTS = 'annual-apps-drafts-v1'
const RECOVERY = 'annual-apps-before-replace'
const slots = new Map<string, Slot>()
const listeners = new Set<() => void>()
const priorities: SaveState[] = ['read-error', 'conflict', 'error', 'loading', 'saving', 'saved', 'idle']

function slot(name: string): Slot {
  if (!slots.has(name)) slots.set(name, { status: 'idle' })
  return slots.get(name)!
}

function emit(entry: Slot, status: SaveState) {
  entry.status = status
  listeners.forEach((fn) => fn())
}

export function subscribeSaveState(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getSaveState(): SaveState {
  return priorities.find((status) => [...slots.values()].some((s) => s.status === status)) ?? 'idle'
}

export function issueKey() {
  const status = getSaveState()
  return [...slots].find(([, s]) => s.status === status)?.[0] ?? DOCUMENT
}

export function blockRead(name: string) {
  emit(slot(name), 'read-error')
}

export function isAiRenderPage(search: string) {
  return new URLSearchParams(search).has('ai')
}
export const memoryStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
}

class Conflict extends Error {}

// 一个键只有一个写入者。事务中核对上次读取的完整记录，旧版本没有 revision 也能检测冲突。
export async function commitStorage(name: string): Promise<boolean> {
  const s = slot(name)
  clearTimeout(s.timer)
  if (s.task) return s.task
  if (['read-error', 'conflict', 'loading'].includes(s.status)) return false
  if (!s.pending) return true
  const drain = async () => {
    while (s.pending !== undefined) {
      const data = s.pending
      s.pending = undefined
      try {
        const text = typeof data === 'function' ? data() : data
        await update(name, (current) => {
          if (current !== s.raw) throw new Conflict()
          return text
        })
        s.raw = text
      } catch (error) {
        s.pending ??= data
        emit(s, error instanceof Conflict ? 'conflict' : 'error')
        return false
      }
    }
    emit(s, 'saved')
    return true
  }
  s.task = drain().finally(() => {
    s.task = undefined
  })
  return s.task
}

export function flushStorage() {
  for (const name of slots.keys()) void commitStorage(name)
}

export const idbStorage = {
  async getItem(name: string) {
    const s = slot(name)
    emit(s, 'loading')
    try {
      s.raw = await get(name)
      if (s.raw !== undefined) {
        if (typeof s.raw !== 'string') throw new Error()
        const record = JSON.parse(s.raw)
        if (!record?.state || typeof record.state !== 'object') throw new Error()
        if (name === DOCUMENT) {
          if (record.version > 4 || record.state.doc?.schemaVersion > 4 || !record.state.doc)
            throw new Error()
          if (record.version !== 4) await write(name + '-migration-backup', s.raw)
        }
        if (
          name === DRAFTS &&
          (!Array.isArray(record.state.drafts) ||
            record.version > 0 ||
            record.state.drafts.some(
              (item: { doc?: unknown } | null) =>
                !item?.doc || typeof item.doc !== 'object' || Array.isArray(item.doc),
            ))
        )
          throw new Error()
        if (name === 'annual-apps-studio-icon-library') {
          const { saved, favorites, recents } = record.state
          if (
            (record.version !== undefined && record.version !== 1) ||
            !Array.isArray(saved) ||
            !Array.isArray(favorites) ||
            !Array.isArray(recents) ||
            saved.some(
              (item) =>
                !item ||
                typeof item.id !== 'string' ||
                typeof item.src !== 'string' ||
                typeof item.label !== 'string',
            ) ||
            [...favorites, ...recents].some((id) => typeof id !== 'string')
          )
            throw new Error()
        }
      }
      emit(s, 'idle')
      return (s.raw as string | undefined) ?? null
    } catch {
      blockRead(name)
      return null
    }
  },
  setItem(name: string, value: Pending) {
    const s = slot(name)
    if (s.status === 'read-error' || s.status === 'loading') return
    s.pending = value
    if (s.status === 'conflict') return
    if (s.status !== 'error') emit(s, 'saving')
    clearTimeout(s.timer)
    s.timer = setTimeout(() => void commitStorage(name), 350)
  },
  async removeItem(name: string) {
    const s = slot(name)
    if (!(await commitStorage(name))) return
    await del(name)
    s.raw = undefined
    emit(s, 'idle')
  },
}

export function downloadRecord(name: string, local = false) {
  const s = slot(name)
  const text = local && s.pending ? (typeof s.pending === 'function' ? s.pending() : s.pending) : s.raw
  if (text === undefined) return false
  const url = URL.createObjectURL(
    new Blob([typeof text === 'string' ? text : JSON.stringify(text)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = name + '-backup.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

export type RestorePoint = { doc: PosterDoc; time: number; source: string }
export const readRecovery = () => get<RestorePoint>(RECOVERY)
export async function saveRecovery(doc: PosterDoc, source: string) {
  if (!(await commitStorage(DOCUMENT))) throw new Error('当前项目未能安全保存，请先备份或重试')
  const point = { doc, time: Date.now(), source }
  await write(RECOVERY, point)
  return point
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushStorage)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushStorage()
  })
}
