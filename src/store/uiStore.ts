import { create } from 'zustand'

export type ConfirmOptions = {
  title: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  /** danger 用于删除、清空这类不可撤销的操作，按钮显示为红色 */
  tone?: 'default' | 'danger'
}

type ConfirmRequest = ConfirmOptions & { resolve: (ok: boolean) => void }

type UiStore = {
  toast: string | null
  showToast: (message: string) => void
  confirmRequest: ConfirmRequest | null
  /** 打开应用内确认框，返回用户是否点下了确认 */
  askConfirm: (options: ConfirmOptions) => Promise<boolean>
  closeConfirm: (ok: boolean) => void
}

let timer: number | undefined

export const useUiStore = create<UiStore>()((set, get) => ({
  toast: null,
  showToast: (message) => {
    set({ toast: message })
    if (timer) window.clearTimeout(timer)
    timer = window.setTimeout(() => set({ toast: null }), 2600)
  },

  confirmRequest: null,
  askConfirm: (options) =>
    new Promise<boolean>((resolve) => {
      set({ confirmRequest: { ...options, resolve } })
    }),
  closeConfirm: (ok) => {
    const request = get().confirmRequest
    set({ confirmRequest: null })
    request?.resolve(ok)
  },
}))
