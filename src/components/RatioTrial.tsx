import { useCallback, useEffect, useRef, useState } from 'react'
import { RATIOS } from '../data/ratios'
import { resolveTemplateLayout } from '../data/templates'
import { measurePoster } from '../lib/measure.mjs'
import { usePosterStore } from '../store/posterStore'
import type { PosterDoc } from '../types'
import { FullscreenPreview } from './FullscreenPreview'
import { Poster } from './Poster'

// 只在点击后逐个挂载备用画幅。试排不进入撤销栈，原稿变化即作废。
export function RatioTrial({ doc }: { doc: PosterDoc }) {
  const [trial, setTrial] = useState<{ source: PosterDoc; index: number; ready?: boolean }>()
  const ref = useRef<HTMLDivElement>(null)
  const cancel = useCallback(() => setTrial(undefined), [])
  const active = trial?.source === doc ? trial : undefined
  const ratio = active && RATIOS.filter((r) => r.id !== doc.ratio)[active.index]?.id
  const candidate = ratio && {
    ...doc,
    ratio,
    ...resolveTemplateLayout(doc.templateId, ratio, doc.categories),
  }
  useEffect(() => {
    const node = ref.current
    if (!node || !active || active.ready || !ratio) return
    let disposed = false
    const check = async () => {
      await Promise.all([
        document.fonts.ready,
        ...Array.from(node.querySelectorAll('img'), (img) => img.decode().catch(() => null)),
      ])
      if (disposed) return
      if (measurePoster(node).message) setTrial({ source: doc, index: active.index + 1 })
      else setTrial({ ...active, ready: true })
    }
    void check()
    return () => {
      disposed = true
    }
  }, [doc, active, ratio])

  if (!active)
    return (
      <button type="button" className="btn" onClick={() => setTrial({ source: doc, index: 0 })}>
        试排其他画幅
      </button>
    )
  if (!candidate) return <span>其他画幅也放不下，请减少条目或手动拆分。</span>
  if (!active.ready)
    return (
      <>
        <span>正在试排 {ratio}…</span>
        <div
          aria-hidden="true"
          style={{ position: 'fixed', left: '-10000px', top: 0, visibility: 'hidden' }}
        >
          <Poster key={ratio} doc={candidate} ref={ref} />
        </div>
      </>
    )
  return (
    <FullscreenPreview
      doc={candidate}
      onClose={cancel}
      onApply={() => {
        const state = usePosterStore.getState()
        if (state.doc === doc) state.setRatio(candidate.ratio)
        cancel()
      }}
    />
  )
}
