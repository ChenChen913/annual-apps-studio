import type { CSSProperties } from 'react'
import { getCanvas } from '../../data/ratios'
import { listScale } from '../../lib/layout'
import { PosterFooter, type TemplateProps } from './shared'

/** 80mm 纸卷，打印时使用 76mm 内容区。 */
export function ReceiptTemplate({ doc, categories }: TemplateProps) {
  const total = categories.reduce((sum, category) => sum + category.apps.length, 0)
  const done = categories.reduce((sum, group) => sum + group.apps.filter((a) => a.done).length, 0)
  const twoCol = doc.ratio === '16:9' && total > 12 && categories.length > 1
  const scale = Math.max(0.8, listScale(doc))
  const sheetWidth = Math.min(getCanvas(doc.ratio).width * 0.76, 900)
  const titleCap = (sheetWidth * 0.86) / Math.max(6, doc.title.length * 1.02)
  const style = {
    '--rc-title': `${Math.round(Math.min(doc.titleSize * Math.min(1, scale + 0.08), titleCap))}px`,
    '--rc-name': `${Math.round(doc.nameSize * scale)}px`,
    '--rc-cat': `${Math.round(doc.catSize * scale)}px`,
  } as CSSProperties

  return (
    <div className="receipt-paper" data-compact={total > 12}>
      <div className={`paper-layer receipt-sheet ${twoCol ? 'is-two-col' : ''}`} style={style}>
        <header className="receipt-head">
          <h1 className="receipt-title">{doc.title}</h1>
          {!doc.title.includes(String(doc.year)) && <p className="receipt-meta">{doc.year}</p>}
        </header>

        <div className="receipt-rule" />

        <div className="receipt-groups">
          {categories.map((category, i) => (
            <section className="receipt-group" key={category.id}>
              <h2 className="receipt-group-name">
                {String(i + 1).padStart(2, '0')}　{category.name || '—'}
              </h2>
              {category.apps.map((app) => (
                <div data-app-id={app.id} data-app-name={app.name} className="receipt-row" key={app.id}>
                  <span className="receipt-check">{app.done ? '[✓]' : '[ ]'}</span>
                  <span className="receipt-name">{app.name}</span>
                  {app.note && (
                    <>
                      <span className="receipt-leader" />
                      <span className={'receipt-note' + (app.note.length > 16 ? ' wrap' : '')}>
                        {app.note}
                      </span>
                    </>
                  )}
                </div>
              ))}
              {!category.apps.length && <p className="receipt-empty">— 空 —</p>}
            </section>
          ))}
        </div>

        <div className="receipt-rule" />

        <div className="receipt-total">
          <span>
            完成 {done}/{total}
          </span>
          <i className="receipt-bars" aria-hidden="true" />
          <span>剩余 {total - done}</span>
        </div>

        <PosterFooter doc={doc} className="receipt-foot" style={{ color: 'var(--ink)' }} />
      </div>
    </div>
  )
}
