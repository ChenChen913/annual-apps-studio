import { del, get, set as setDb } from 'idb-keyval'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error' | 'read-error'

/**
 * 写入节流窗口。
 *
 * 之前每次 `set` 都会立刻把整份文档 `JSON.stringify` 后写进 IndexedDB。
 * 拖动一个滑块会连续触发几十次 `set`，如果上传过自定义背景（几百 KB 到 2 MB 的
 * data URL），就等于连续序列化并写入几十次。这里把 350ms 内的写入合并成一次。
 */
const WRITE_DELAY = 350

let snapshot: SaveState = 'idle'
const listeners = new Set<() => void>()

function emit(next: SaveState) {
  if (snapshot === next) return
  snapshot = next
  listeners.forEach((listener) => listener())
}

export function subscribeSaveState(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getSaveState(): SaveState {
  return snapshot
}

const pending = new Map<string, string>()
let timer: ReturnType<typeof setTimeout> | null = null
let flushing: Promise<void> | null = null
/**
 * IndexedDB 读取失败时绝不能继续写入。
 *
 * 之前的实现把读取异常吞成 `null`，界面会以默认文档启动；用户随后改一个字，
 * 默认文档就会被写回同一个 key，把原有海报覆盖掉。这里一旦读到异常就锁死写入，
 * 直到用户刷新页面重新读取成功为止。
 */
let readBlocked = false

/** AI 渲染页（`?ai=1`）只做一次性渲染，不能读写用户的编辑器存档。 */
export function isAiRenderPage(search: string) {
  return new URLSearchParams(search).has('ai')
}

/** 给 AI 渲染页使用的空存储：get 返回 null，set/remove 不落盘。 */
export const memoryStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
}

async function flush() {
  if (readBlocked) {
    pending.clear()
    return
  }
  if (flushing) await flushing
  if (!pending.size) return
  const entries = [...pending]
  pending.clear()
  flushing = (async () => {
    try {
      await Promise.all(entries.map(([name, value]) => setDb(name, value)))
      emit(pending.size ? 'saving' : 'saved')
    } catch (error) {
      console.warn('本地数据保存失败，建议导出项目文件备份。', error)
      emit('error')
    } finally {
      flushing = null
    }
  })()
  await flushing
}

/** 立刻把待写内容落盘（页面隐藏 / 关闭前调用）。 */
export function flushStorage() {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  void flush()
}

export const idbStorage = {
  getItem: async (name: string) => {
    try {
      const value = (await get(name)) as unknown
      if (value === undefined || value === null) return null
      if (typeof value !== 'string') throw new Error('本地数据不是字符串')
      // Zustand 会在 storage 返回之后才 JSON.parse；如果这里不先校验，
      // 损坏的 JSON 会变成「读取失败但未锁写」，后续仍可能覆盖原数据。
      JSON.parse(value)
      return value
    } catch (error) {
      readBlocked = true
      console.warn(
        '本地数据读取失败，已暂停自动保存，避免覆盖原有内容。请刷新页面重试。',
        error,
      )
      emit('read-error')
      return null
    }
  },
  setItem: async (name: string, value: string) => {
    if (readBlocked) return
    pending.set(name, value)
    emit('saving')
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      void flush()
    }, WRITE_DELAY)
  },
  removeItem: async (name: string) => {
    if (readBlocked) return
    pending.delete(name)
    try {
      await del(name)
    } catch {
      // 删不掉不影响使用，下次写入会覆盖
    }
  },
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushStorage)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushStorage()
  })
}
