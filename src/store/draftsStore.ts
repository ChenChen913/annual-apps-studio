import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { normalizeDraft, type Draft } from '../lib/drafts'
import { idbStorage } from '../lib/storage'
import { uid } from '../lib/id'
import type { PosterDoc } from '../types'

export type { Draft } from '../lib/drafts'

type DraftsStore = {
  drafts: Draft[]
  saveDraft: (name: string, doc: PosterDoc) => Draft
  removeDraft: (id: string) => void
  removeAllDrafts: () => void
}

const MAX_DRAFTS = 20

function cloneDoc(doc: PosterDoc): PosterDoc {
  return JSON.parse(JSON.stringify(doc)) as PosterDoc
}

export const useDraftsStore = create<DraftsStore>()(
  persist(
    (set, get) => ({
      drafts: [],

      saveDraft: (name, doc) => {
        const trimmed = name.trim() || doc.title.trim() || '未命名草稿'
        const existing = get().drafts.find((draft) => draft.name === trimmed)
        const draft: Draft = {
          id: existing?.id ?? uid('draft'),
          name: trimmed,
          savedAt: Date.now(),
          doc: cloneDoc(doc),
        }
        set((state) => ({
          drafts: [draft, ...state.drafts.filter((item) => item.id !== draft.id)].slice(0, MAX_DRAFTS),
        }))
        return draft
      },

      removeDraft: (id) =>
        set((state) => ({ drafts: state.drafts.filter((draft) => draft.id !== id) })),

      removeAllDrafts: () => set({ drafts: [] }),
    }),
    {
      name: 'annual-apps-drafts-v1',
      storage: createJSONStorage(() => idbStorage),
      // 草稿格式跨越过 v4，没有单独的 version；merge 每次都会执行，
      // 在这里统一补齐旧字段，避免旧草稿缺 kind 时把项目面板打崩。
      merge: (persisted, current) => {
        const rawDrafts = (persisted as { drafts?: unknown })?.drafts
        if (!Array.isArray(rawDrafts)) return current
        return {
          ...current,
          drafts: rawDrafts
            .map((draft) => normalizeDraft(draft))
            .filter((draft): draft is Draft => draft !== null)
            .slice(0, MAX_DRAFTS),
        }
      },
      partialize: (state) => ({ drafts: state.drafts }),
    },
  ),
)
