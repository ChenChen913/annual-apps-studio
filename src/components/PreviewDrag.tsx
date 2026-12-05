import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { pickDropTarget, resolveInsertIndex, type DropCandidate, type DropTarget } from '../lib/previewDrag'
import { usePosterStore } from '../store/posterStore'
import { useUiStore } from '../store/uiStore'
import type { PosterDoc } from '../types'

type GhostState = {
  name: string
  src: string | null
  x: number
  y: number
  size: number
}

type MarkerState = { left: number; top: number; height: number }

type CategoryState = { left: number; top: number; width: number; height: number }

type Candidate = DropCandidate & { el: HTMLElement }

type Session = {
  appId: string
  fromCategoryId: string
  fromIndex: number
  name: string
  src: string | null
  pointerId: number
  startX: number
  startY: number
  iconSize: number
  started: boolean
  candidates: Candidate[]
  target: DropTarget | null
  categoryTarget: string | null
  sourceEl: HTMLElement
}

const DRAG_THRESHOLD = 4

/**
 * 预览拖拽层。
 *
 * 只包裹海报画布，不改变任何模板的排版：模板负责在条目上写
 * `data-app-*`，这里负责指针命中、拖影、插入位置提示与一次 store 提交。
 * 画布缩放、导出、打印都还是原来的路径，拖拽只改条目顺序。
 */
export function PreviewDrag({ doc, children }: { doc: PosterDoc; children: ReactNode }) {
  const moveAppTo = usePosterStore((state) => state.moveAppTo)
  const showToast = useUiStore((state) => state.showToast)
  const rootRef = useRef<HTMLDivElement>(null)
  const stopRef = useRef<((commit: boolean) => void) | null>(null)
  const [ghost, setGhost] = useState<GhostState | null>(null)
  const [marker, setMarker] = useState<MarkerState | null>(null)
  const [categoryHit, setCategoryHit] = useState<CategoryState | null>(null)

  // 组件卸载或画布结构变化时，把进行中的拖拽收掉，避免留下半透明的图标
  useEffect(() => {
    return () => stopRef.current?.(false)
  }, [doc.ratio, doc.templateId, doc.kind])

  const commitMove = (session: Session) => {
    if (session.target) {
      const target = session.target
      const insert = resolveInsertIndex(target)
      // 拖回原位：before 自己 / after 自己都不产生新顺序，也不该记一步撤销
      if (target.categoryId === session.fromCategoryId) {
        if (insert === session.fromIndex || insert === session.fromIndex + 1) return
      }
      const category = doc.categories.find((item) => item.id === target.categoryId)
      moveAppTo(session.fromCategoryId, session.appId, target.categoryId, insert, null)
      const position =
        target.categoryId === session.fromCategoryId && session.fromIndex < insert
          ? insert - 1
          : insert
      showToast(`已移到「${category?.name || '未命名分类'}」第 ${position + 1} 个`)
      return
    }

    if (session.categoryTarget) {
      const category = doc.categories.find((item) => item.id === session.categoryTarget)
      if (!category) return
      const insert = category.apps.length
      if (category.id === session.fromCategoryId && session.fromIndex === insert - 1) return
      moveAppTo(session.fromCategoryId, session.appId, category.id, insert, null)
      showToast(`已移到「${category.name || '未命名分类'}」末尾`)
    }
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // 触屏上按住图标拖动会挡住页面滚动，手势留给鼠标 / 触控笔；
    // 手机端仍可在「内容」面板里排序（面板条目有上下移动按钮）。
    if (event.pointerType === 'touch') return
    if (event.button !== 0 || !event.isPrimary) return
    const root = rootRef.current
    if (!root) return
    const sourceEl = (event.target as Element | null)?.closest<HTMLElement>('[data-app-id]')
    if (!sourceEl || !root.contains(sourceEl)) return

    const appId = sourceEl.dataset.appId
    const fromCategoryId = sourceEl.dataset.appCategory
    const fromIndex = Number(sourceEl.dataset.appIndex)
    if (!appId || !fromCategoryId || Number.isNaN(fromIndex)) return

    const icon = sourceEl.querySelector<HTMLElement>('img, .tile-fallback')
    const iconRect = (icon ?? sourceEl).getBoundingClientRect()

    const session: Session = {
      appId,
      fromCategoryId,
      fromIndex,
      name: sourceEl.dataset.appName || '',
      src: icon instanceof HTMLImageElement ? icon.getAttribute('src') : null,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      iconSize: Math.max(iconRect.width, iconRect.height),
      started: false,
      candidates: [],
      target: null,
      categoryTarget: null,
      sourceEl,
    }

    let done = false

    const refreshCandidates = () => {
      const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-app-id]'))
      session.candidates = nodes
        .filter((node) => node !== sourceEl)
        .map((node) => {
          const nodeIcon = node.querySelector<HTMLElement>('img, .tile-fallback') ?? node
          const rect = nodeIcon.getBoundingClientRect()
          return {
            el: node,
            appId: node.dataset.appId ?? '',
            categoryId: node.dataset.appCategory ?? '',
            index: Number(node.dataset.appIndex ?? '0'),
            rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
          }
        })
        .filter(
          (candidate) =>
            candidate.appId &&
            candidate.categoryId &&
            !Number.isNaN(candidate.index) &&
            candidate.rect.width > 0 &&
            candidate.rect.height > 0,
        )
    }

    const clearIndicators = () => {
      session.target = null
      session.categoryTarget = null
      setMarker(null)
      setCategoryHit(null)
    }

    const updateTarget = (x: number, y: number) => {
      const hit = pickDropTarget(x, y, session.candidates)
      if (hit) {
        const changed =
          !session.target ||
          session.target.appId !== hit.appId ||
          session.target.side !== hit.side
        session.target = hit
        session.categoryTarget = null
        if (changed) {
          setMarker({
            left: hit.side === 'before' ? hit.rect.left - 5 : hit.rect.left + hit.rect.width + 5,
            top: hit.rect.top,
            height: hit.rect.height,
          })
          setCategoryHit(null)
        }
        return
      }

      // 没有落到图标上：看指针是否落在某个分类容器里，落在里面就追加到该分类末尾
      const under =
        typeof document.elementFromPoint === 'function'
          ? document.elementFromPoint(x, y)
          : null
      const underApp = under?.closest<HTMLElement>('[data-app-id]')
      if (underApp === sourceEl) {
        clearIndicators()
        return
      }
      const categoryEl = under?.closest<HTMLElement>('[data-category-id]')
      const categoryId = categoryEl?.dataset.categoryId
      if (!categoryEl || !categoryId || !root.contains(categoryEl)) {
        clearIndicators()
        return
      }

      if (session.categoryTarget !== categoryId) {
        const rect = categoryEl.getBoundingClientRect()
        session.categoryTarget = categoryId
        session.target = null
        setMarker(null)
        setCategoryHit({
          left: rect.left - 6,
          top: rect.top - 6,
          width: rect.width + 12,
          height: rect.height + 12,
        })
      }
    }

    const finish = (commit: boolean) => {
      if (done) return
      done = true
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('blur', onBlur)
      document.body.classList.remove('is-preview-dragging')
      sourceEl.style.removeProperty('opacity')
      setGhost(null)
      setMarker(null)
      setCategoryHit(null)
      stopRef.current = null
      if (commit && session.started) commitMove(session)
    }

    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== session.pointerId) return
      if (!session.started) {
        const distance = Math.hypot(
          moveEvent.clientX - session.startX,
          moveEvent.clientY - session.startY,
        )
        if (distance < DRAG_THRESHOLD) return
        session.started = true
        refreshCandidates()
        document.body.classList.add('is-preview-dragging')
        sourceEl.style.opacity = '0.28'
        setGhost({
          name: session.name,
          src: session.src,
          x: moveEvent.clientX,
          y: moveEvent.clientY,
          size: Math.min(92, Math.max(44, session.iconSize * 1.15)),
        })
      }

      moveEvent.preventDefault()
      setGhost((current) =>
        current ? { ...current, x: moveEvent.clientX, y: moveEvent.clientY } : current,
      )
      updateTarget(moveEvent.clientX, moveEvent.clientY)
    }

    const onUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== session.pointerId) return
      finish(true)
    }

    const onKey = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === 'Escape') {
        keyEvent.preventDefault()
        finish(false)
      }
    }

    const onBlur = () => finish(false)

    stopRef.current?.(false)
    stopRef.current = finish
    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    window.addEventListener('keydown', onKey)
    window.addEventListener('blur', onBlur)
  }

  return (
    <div className="preview-drag" ref={rootRef} onPointerDown={handlePointerDown}>
      {children}
      {ghost &&
        createPortal(
          <div
            className="preview-drag-ghost"
            style={{
              left: ghost.x,
              top: ghost.y,
              width: ghost.size,
              height: ghost.size,
            }}
            aria-hidden="true"
          >
            {ghost.src ? (
              <img src={ghost.src} alt="" draggable={false} />
            ) : (
              <span>{(ghost.name || '?').slice(0, 1)}</span>
            )}
          </div>,
          document.body,
        )}
      {marker &&
        createPortal(
          <div
            className="preview-drag-marker"
            style={{ left: marker.left, top: marker.top, height: marker.height }}
            aria-hidden="true"
          />,
          document.body,
        )}
      {categoryHit &&
        createPortal(
          <div
            className="preview-drag-category"
            style={{
              left: categoryHit.left,
              top: categoryHit.top,
              width: categoryHit.width,
              height: categoryHit.height,
            }}
            aria-hidden="true"
          />,
          document.body,
        )}
    </div>
  )
}
