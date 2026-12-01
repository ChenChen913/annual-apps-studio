import { getCanvas } from '../../data/ratios'
import type { CategoryView } from '../../types'
import { CoverArt } from './CoverArt'
import type { TemplateProps } from './shared'

type WallItem = CategoryView['apps'][number]

type WallMetrics = {
  columns: number
  tileWidth: number
  tileHeight: number
  captionHeight: number
  gap: number
}

/**
 * 按画幅和条目数反推封面格：先保证放大，再保证不高出可用区。
 * 12 部电影、30 本书都能算出合适列数；图片用 object-position 保住主体。
 */
function wallMetrics(
  count: number,
  width: number,
  height: number,
  aspect: number,
  captionHeight: number,
  maxColumns: number,
): WallMetrics {
  const gap = Math.max(10, Math.round(width * 0.012))
  let best = { columns: Math.max(1, Math.min(6, count)), width: 0, scale: 0 }
  for (let columns = 2; columns <= maxColumns; columns++) {
    const rows = Math.max(1, Math.ceil(count / columns))
    const tileWidth = (width - gap * (columns - 1)) / columns
    const rowHeight = tileWidth * aspect + captionHeight
    const totalHeight = rows * rowHeight + (rows - 1) * gap
    const scale = Math.min(1, height / Math.max(1, totalHeight))
    if (tileWidth * scale > best.width) best = { columns, width: tileWidth * scale, scale }
  }
  const tileWidth = best.width
  return {
    columns: best.columns,
    tileWidth,
    tileHeight: tileWidth * aspect,
    captionHeight,
    gap: Math.round(gap * Math.max(0.7, best.scale)),
  }
}

export function CoverWallTemplate({ doc, categories }: TemplateProps) {
  const canvas = getCanvas(doc.ratio)
  const items: WallItem[] = categories.flatMap((category) => category.apps)
  const padX = Math.round(canvas.width * 0.055)
  const padTop = Math.round(canvas.height * 0.09)
  const padBottom = Math.round(canvas.height * 0.05)
  const aspect = doc.kind === 'music' ? 1 : 1.5
  // 60 部作品塞进 16:9 时，标题、作者两行会把封面压到看不清；密集模式收掉副标题行高
  const packed = items.length > 40 && canvas.height < 1200
  const captionHeight = Math.round(doc.nameSize * (packed ? 2.1 : 2.6))
  const titleSize = Math.min(
    doc.titleSize,
    Math.round((canvas.width - padX * 2) / Math.max(6, doc.title.length * 0.98)),
  )
  // 标题区与页脚也占高度，算封面格时必须先扣掉，否则最后一排会顶出画布
  const headHeight = Math.round(titleSize * 1.3 + 50)
  const metrics = wallMetrics(
    Math.max(1, items.length),
    canvas.width - padX * 2,
    canvas.height - padTop - padBottom - headHeight - 32,
    aspect,
    captionHeight,
    packed ? 18 : 10,
  )
  const ratingVisible = doc.kind !== 'music'

  return (
    <div className={`tpl-coverwall ${packed ? 'is-packed' : ''}`} style={{ padding: `${padTop}px ${padX}px ${padBottom}px` }}>
      <header className="cw-head">
        <span className="cw-kicker">{doc.kind === 'music' ? 'ANNUAL SOUNDTRACK' : 'ANNUAL SELECTION'}</span>
        <h1 className="cw-title" style={{ fontSize: titleSize, color: doc.color }}>
          {doc.title}
        </h1>
        <p className="cw-meta">
          {doc.year} · {items.length} {doc.kind === 'music' ? 'ALBUMS' : doc.kind === 'books' ? 'BOOKS' : 'FILMS'}
        </p>
      </header>

      {items.length ? (
        <div
          className="cw-grid"
          style={{
            gridTemplateColumns: `repeat(${metrics.columns}, ${Math.round(metrics.tileWidth)}px)`,
            gap: `${metrics.gap}px`,
          }}
        >
          {items.map((item) => (
            <figure className="cover-card" key={item.id}>
              <div
                className="cover-frame"
                style={{ width: Math.round(metrics.tileWidth), height: Math.round(metrics.tileHeight) }}
              >
                <CoverArt item={item} />
                {ratingVisible && item.rating > 0 && (
                  <span className="cover-score">★ {item.rating}</span>
                )}
              </div>
              <figcaption className="cover-caption" style={{ height: metrics.captionHeight }}>
                <b style={{ color: doc.color }}>{item.name}</b>
                {item.subtitle && <span style={{ color: doc.color }}>{item.subtitle}</span>}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p className="cw-empty" style={{ color: doc.color }}>
          还没有条目。在「内容」面板添加第一部。
        </p>
      )}

      {(doc.footer.credit || doc.footer.promo) && (
        <footer className="cw-foot" style={{ color: doc.color }}>
          <span>{doc.footer.credit}</span>
          <span>{doc.footer.promo}</span>
        </footer>
      )}
    </div>
  )
}

