import { useEffect, useRef } from 'react'
import { useUiStore } from '../store/uiStore'

/**
 * 应用内确认框。
 *
 * 浏览器原生 `window.confirm` 在 PWA 独立窗口里样式割裂，移动端还会被当成
 * 「页面弹窗」拦截，而且无法表达「危险操作」。这里用它替换所有破坏性确认。
 */
export function ConfirmDialog() {
  const request = useUiStore((state) => state.confirmRequest)
  const closeConfirm = useUiStore((state) => state.closeConfirm)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!request) return
    confirmRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeConfirm(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [request, closeConfirm])

  if (!request) return null

  const danger = request.tone === 'danger'

  return (
    <div
      className="confirm-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeConfirm(false)
      }}
    >
      <div className="confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <h3 id="confirm-title">{request.title}</h3>
        {request.message && <p>{request.message}</p>}
        <div className="confirm-actions">
          <button className="btn" type="button" onClick={() => closeConfirm(false)}>
            {request.cancelLabel ?? '取消'}
          </button>
          <button
            ref={confirmRef}
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            type="button"
            onClick={() => closeConfirm(true)}
          >
            {request.confirmLabel ?? '确定'}
          </button>
        </div>
      </div>
    </div>
  )
}
