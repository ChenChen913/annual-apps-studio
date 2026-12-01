import type { CSSProperties } from 'react'
import { getCanvas } from '../../data/ratios'
import { listScale } from '../../lib/layout'
import type { TemplateProps } from './shared'

/**
 * 热敏小票（P2）。
 *
 * 80mm 纸卷的视觉：等宽字、居中抬头、点线引导、TOTAL 汇总、CSS 条码与锯齿撕边。
 * 清单类内容在这里按「分组 → 条目」逐行排，note 当作右侧说明。
 */
export function ReceiptTemplate({ doc, categories }: TemplateProps) {
  const total = categories.reduce((sum, category) => sum + category.apps.length, 0)
  const scale = listScale(doc)
  const twoCol = doc.ratio === '16:9' && total > 30
  const sheetWidth = Math.min(getCanvas(doc.ratio).width * 0.76, 900)
  const titleCap = (sheetWidth * 0.86) / Math.max(6, doc.title.length * 1.02)
  const style = {
    '--rc-title': `${Math.round(Math.min(doc.titleSize * Math.min(1, scale + 0.08), titleCap))}px`,
    '--rc-name': `${Math.round(doc.nameSize * scale)}px`,
    '--rc-cat': `${Math.round(doc.catSize * scale)}px`,
  } as CSSProperties

  return (
    <div className="receipt-paper">
      <div className={`receipt-sheet ${twoCol ? 'is-two-col' : ''}`} style={style}>
        <header className="receipt-head">
          <span className="receipt-kicker">ANNUAL RECEIPT</span>
          <h1 className="receipt-title">{doc.title}</h1>
          <p className="receipt-meta">
            {doc.year} · {total} ITEMS
          </p>
        </header>

        <div className="receipt-rule" />

        <div className="receipt-groups">
          {categories.map((category) => (
            <section className="receipt-group" key={category.id}>
              <h2 className="receipt-group-name">{category.name || '—'}</h2>
              {category.apps.map((app) => (
                <div className="receipt-row" key={app.id}>
                  <span className="receipt-name">{app.name}</span>
                  <span className="receipt-leader" />
                  <span className="receipt-note">{app.note || '——'}</span>
                </div>
              ))}
              {!category.apps.length && <p className="receipt-empty">— 空 —</p>}
            </section>
          ))}
        </div>

        <div className="receipt-rule" />

        <div className="receipt-total">
          <span>TOTAL</span>
          <span>{total} ITEMS</span>
        </div>
        <div className="receipt-barcode" aria-hidden="true" />

        {(doc.footer.credit || doc.footer.promo) && (
          <footer className="receipt-foot">
            <span>{doc.footer.credit}</span>
            <span>
              {doc.footer.promo} {doc.footer.promoName}
            </span>
          </footer>
        )}
      </div>
    </div>
  )
}
