import { del, get, set as setDb } from 'idb-keyval'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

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

async function flush() {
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
      return ((await get(name)) as string | undefined) ?? null
    } catch {
      return null
    }
  },
  setItem: async (name: string, value: string) => {
    pending.set(name, value)
    emit('saving')
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      void flush()
    }, WRITE_DELAY)
  },
  removeItem: async (name: string) => {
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
