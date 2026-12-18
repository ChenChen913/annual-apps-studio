import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { getTemplate } from '../data/templates'
import { CONTENT_KINDS } from '../data/contentKinds'
import { asset } from '../lib/asset'
import { usePosterStore } from '../store/posterStore'

export function StyleStrip({ onMore }: { onMore: () => void }) {
  const { kind, templateId } = usePosterStore((s) => s.doc)
  const apply = usePosterStore((s) => s.applyTemplate)
  const templates = CONTENT_KINDS[kind].recommendedThemes
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = strip.current
    const current = el?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (!el || !current) return
    const gap = current.offsetLeft - el.scrollLeft
    if (gap < 0 || gap + current.offsetWidth > el.clientWidth)
      el.scrollLeft = current.offsetLeft - (el.clientWidth - current.offsetWidth) / 2
  }, [templateId, kind])
  if (kind !== 'apps') return null
  const move = (delta: number) =>
    strip.current?.scrollBy({
      left: delta * (strip.current.clientWidth * 0.8),
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
    })
  return (
    <section className="style-strip" aria-label="快速切换风格">
      <div className="strip-head">
        <b>风格速选</b>
        <button type="button" onClick={onMore}>
          全部风格 <ArrowRight size={14} />
        </button>
      </div>
      <div className="strip-line">
        <button type="button" className="strip-arrow" aria-label="向左浏览风格" onClick={() => move(-1)}>
          <ChevronLeft size={16} />
        </button>
        <div className="strip-scroll" ref={strip}>
          {templates.map((id) => (
            <button
              key={id}
              type="button"
              className="strip-option"
              aria-pressed={templateId === id}
              onClick={() => {
                if (templateId !== id) apply(id)
              }}
            >
              <img src={asset('/previews/' + id + '.webp')} draggable={false} alt="" />
              <span>{getTemplate(id).name}</span>
            </button>
          ))}
        </div>
        <button type="button" className="strip-arrow" aria-label="向右浏览风格" onClick={() => move(1)}>
          <ChevronRight size={16} />
        </button>
      </div>
    </section>
  )
}
