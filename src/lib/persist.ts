import type { PersistStorage } from 'zustand/middleware'
import { idbStorage, isAiRenderPage } from './storage'

// Zustand 默认在每个 set 时 stringify。只保留不可变快照，到真正落盘时才序列化。
export function delayedStorage<T>(): PersistStorage<T> {
  let revision = 0
  const ephemeral = typeof window !== 'undefined' && isAiRenderPage(window.location.search)
  return {
    async getItem(name) {
      if (ephemeral) return null
      const raw = await idbStorage.getItem(name)
      if (!raw) return null
      const value = JSON.parse(raw)
      revision = Number.isSafeInteger(value.revision) ? value.revision : 0
      return value
    },
    setItem(name, value) {
      if (!ephemeral) idbStorage.setItem(name, () => JSON.stringify({ ...value, revision: ++revision }))
    },
    removeItem(name) {
      if (!ephemeral) return idbStorage.removeItem(name)
    },
  }
}
