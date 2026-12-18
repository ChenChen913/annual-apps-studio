import { X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getCanvas } from '../data/ratios'
import { trapTabKey } from '../lib/focusTrap'
import type { PosterDoc } from '../types'
import { Poster } from './Poster'

type FullscreenPreviewProps = {
  doc: PosterDoc
  onClose: () => void
  onApply?: () => void
}

/**
 * 全屏海报预览。
 *
 * 不改变海报自身的尺寸与排版，只把同一份 Poster 放到视口中央，
 * 按可用空间缩放。这样无论当前是什么内容类型，都能看到完整画面，
 * 也不会和导出、打印共用一套缩放逻辑。
 */
export function FullscreenPreview({ doc, onClose, onApply }: FullscreenPreviewProps) {
  const canvas = getCanvas(doc.ratio)
  const stageRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const [fitScale, setFitScale] = useState(0.5)
  const [actualSize, setActualSize] = useState(false)
  const displayScale = actualSize ? 1 : fitScale

  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return

    const update = () => {
      const rect = stage.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const styles = getComputedStyle(stage)
      const padX = (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0)
      const padY = (parseFloat(styles.paddingTop) || 0) + (parseFloat(styles.paddingBottom) || 0)
      const fit = Math.min(
        (rect.width - padX) / canvas.width,
        (rect.height - padY) / canvas.height,
      )
      // 上限给到 1.5，避免 4K 屏把海报放得过大；下限防止极端小窗口算出 0。
      setFitScale(Math.max(0.05, Math.min(fit, 1.5)))
    }

    update()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(stage)
    window.addEventListener('resize', update)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [canvas.width, canvas.height])

  useEffect(() => {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      trapTabKey(dialogRef.current, event)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
      previousFocusRef.current?.focus()
    }
  }, [onClose])

  return createPortal(
    <div
      className="fullscreen-preview"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="海报全屏预览"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <header className="fullscreen-preview__bar">
        <div className="fullscreen-preview__meta">
          <b>{doc.title || '未命名海报'}</b>
          <span>
            {doc.ratio} · {canvas.width} × {canvas.height}
          </span>
        </div>
        <div className="fullscreen-preview__actions">
        {onApply&&<button className="btn btn-primary" type="button" onClick={onApply}>应用 {doc.ratio}</button>}
          <button
            className={`fullscreen-preview__zoom ${actualSize ? 'is-active' : ''}`}
            type="button"
            onClick={() => setActualSize((value) => !value)}
            aria-pressed={actualSize}
            title={actualSize ? '缩放回适应屏幕' : '按原始像素查看，可滚动'}
          >
            {actualSize ? '适应屏幕' : '实际大小'}
          </button>
          <button
            ref={closeRef}
            className="fullscreen-preview__close"
            type="button"
            onClick={onClose}
            aria-label="退出全屏预览"
          >
            <X size={16} />
            <span className="fullscreen-preview__close-label">退出全屏</span>
          </button>
        </div>
      </header>

      <div
        className={`fullscreen-preview__stage ${actualSize ? 'is-actual' : ''}`}
        ref={stageRef}
        onClick={(event) => {
          if (!actualSize && event.target === event.currentTarget) onClose()
        }}
      >
        <div
          className="fullscreen-preview__frame"
          style={{ width: canvas.width * displayScale, height: canvas.height * displayScale }}
        >
          <div
            style={{
              width: canvas.width,
              height: canvas.height,
              transform: `scale(${displayScale})`,
              transformOrigin: 'top left',
            }}
          >
            <Poster doc={doc} />
          </div>
        </div>
      </div>

      <footer className="fullscreen-preview__foot">
        <span>
          {Math.round(displayScale * 100)}% ·{' '}
          {actualSize ? '原始尺寸，可滚动查看细节' : '仅放大查看，导出仍按原始尺寸'}
        </span>
        <span>{actualSize ? '按 Esc 或点右上角退出' : '按 Esc 或点击空白处退出'}</span>
      </footer>
    </div>,
    document.body,
  )
}
