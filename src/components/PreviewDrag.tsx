import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { resolveDrop, type DropCandidate, type DropResolution } from '../lib/previewDrag'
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

type MarkerState = { left: number; top: number; width: number; height: number }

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
  target: DropResolution | null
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
      const insert = target.index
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
      // 指针离开画布就不再吸附，避免在舞台空白处松手也把图标移走
      const rootRect = root.getBoundingClientRect()
      if (x < rootRect.left || x > rootRect.right || y < rootRect.top || y > rootRect.bottom) {
        clearIndicators()
        return
      }

      const under =
        typeof document.elementFromPoint === 'function'
          ? document.elementFromPoint(x, y)
          : null
      // 拖回自己身上：保持原位，不找邻居顶替
      if (under?.closest<HTMLElement>('[data-app-id]') === sourceEl) {
        clearIndicators()
        return
      }

      // 空分类（没有可落条目）优先按分类容器接住，否则会被最近的其他分类图标吸走
      const categoryEl = under?.closest<HTMLElement>('[data-category-id]')
      const categoryId = categoryEl?.dataset.categoryId
      const emptyCategory =
        categoryEl &&
        categoryId &&
        root.contains(categoryEl) &&
        !session.candidates.some((candidate) => candidate.categoryId === categoryId)
      if (emptyCategory) {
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
        return
      }

      // 不设距离上限：落在图标之间、行距里、分类留白上都会吸到最近的条目，
      // 再按目标分类的行列结构换算插入位置
      const hit = resolveDrop(x, y, session.candidates)
      if (hit) {
        const changed =
          !session.target ||
          session.target.appId !== hit.appId ||
          session.target.index !== hit.index
        session.target = hit
        session.categoryTarget = null
        if (changed) {
          const gap = 5
          const thickness = 3
          const { rect, side } = hit.anchor
          setMarker({
            left: side === 'before' ? rect.left - gap : rect.left + rect.width + gap,
            top: rect.top,
            width: thickness,
            height: rect.height,
          })
          setCategoryHit(null)
        }
        return
      }

      // 没有任何可落条目时，指针落在分类容器上就追加到末尾（兜底）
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
            style={{
              left: marker.left,
              top: marker.top,
              width: marker.width,
              height: marker.height,
            }}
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
