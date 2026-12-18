import type { CSSProperties } from 'react'
import { getCanvas, type RatioId } from '../../data/ratios'
import { PosterFooter, type TemplateProps } from './shared'
import { appDragAttrs, categoryDragAttrs } from '../../lib/dragAttrs'

/** 竖版画幅下档位更高，图标按比例放大，避免大片留白。用 Record<RatioId, number> 让编译器兜底。 */
const RATIO_SCALE: Record<RatioId, number> = {
  '16:9': 1,
  '4:5': 1.9,
  '3:4': 1.95,
  '1:1': 1.5,
  '9:16': 2.1,
  '2:3': 2,
}

/**
 * 榜单版式（P1）。
 *
 * 数据仍复用「分类 → 条目」：一个分类 = 一个档位（S/A/B/C），
 * 条目的 note 就是那句话理由（≤30 字，见 D3 决策）。
 * P2 拆出版式层后，这里会变成 Layout 的一个实现，风格再叠在上面。
 */
export function TierTemplate({ doc, categories, fit }: TemplateProps) {
  const total = categories.reduce((sum, category) => sum + category.apps.length, 0)
  const canvas = getCanvas(doc.ratio)
  const portrait = canvas.height > canvas.width
  const maxCols = portrait ? 2 : doc.ratio === '1:1' ? 3 : Math.max(1, Math.min(5, doc.columns))
  const weights = categories.map(
    ({ apps }) =>
      Math.max(0.6, Math.ceil(apps.length / maxCols)) *
      (apps.some((a) => (a.note?.length ?? 0) > 14) ? 1.18 : 1),
  )
  const rowHeight =
    (canvas.height * 0.69) /
    Math.max(
      1,
      weights.reduce((sum, v) => sum + v, 0),
    )
  const iconCap = Math.min((canvas.width * 0.28) / maxCols, rowHeight * 0.66)
  const scale = RATIO_SCALE[doc.ratio] ?? 1
  const iconSize = Math.max(28, Math.round(Math.min(doc.iconSize * scale, iconCap)))
  const nameSize = Math.max(
    18,
    Math.round(Math.min(doc.nameSize * (scale > 1.2 ? 1.35 : 1), Math.max(18, iconSize * 0.42))),
  )
  const style = {
    '--tr-icon': `${iconSize}px`,
    '--tr-name': `${nameSize}px`,
    '--tr-title': `${fit.titleSize}px`,
  } as CSSProperties

  return (
    <div className="tier-board" style={style}>
      <header className="tier-head">
        <h1 className="tier-title">{doc.title}</h1>
        <p className="tier-meta">
          {categories.length} 档 · {total} 条
        </p>
      </header>

      <div className="tier-bands">
        {categories.map((category, i) => (
          <section
            className="tier-band"
            style={{ flexGrow: weights[i] }}
            key={category.id}
            {...categoryDragAttrs(category.id)}
          >
            <div className="tier-label">
              <b
                style={{
                  fontSize: Math.min(
                    fit.titleSize * 0.62,
                    Math.max(20, (canvas.width * 0.08) / Math.max(1, category.name.length)),
                  ),
                }}
              >
                {category.name || '—'}
              </b>
            </div>
            <div
              className="tier-items"
              // 条目少的档位按实际数量分栏，让两三条也能铺开，不挤在左边
              style={{
                gridTemplateColumns: `repeat(${Math.min(maxCols, Math.max(1, category.apps.length))}, minmax(0, 1fr))`,
              }}
            >
              {category.apps.map((app, index) => (
                <div className="tier-item" key={app.id} {...appDragAttrs(category.id, app, index)}>
                  {app.src ? (
                    <img className="tier-icon" src={app.src} alt="" draggable={false} />
                  ) : (
                    <span className="tier-icon tier-icon-empty">{(app.name || '?').slice(0, 1)}</span>
                  )}
                  <div className="tier-text">
                    <b className="tier-name">{app.name}</b>
                    {app.note && <small className="tier-note">{app.note}</small>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <PosterFooter doc={doc} className="tier-foot" />
    </div>
  )
}
