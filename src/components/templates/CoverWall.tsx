import { getCanvas } from '../../data/ratios'
import { relativeLuminance } from '../../lib/contrast'
import { appDragAttrs, categoryDragAttrs } from '../../lib/dragAttrs'
import { CoverArt } from './CoverArt'
import { PosterFooter, type TemplateProps } from './shared'

// 按组计算行数，空组仍保留组名。尝试多种列数，选能容纳最大封面的方案。
function wallMetrics(counts: number[], w: number, h: number, aspect: number, parallel: boolean) {
  const groupWidth = parallel ? (w - 32 * (counts.length - 1)) / counts.length : w
  const available = h - (parallel ? 1 : counts.length) * 60
  let best = { cols: 1, width: 0, cell: 0 }
  const max = Math.min(12, Math.max(1, ...counts))
  for (let cols = 1; cols <= max; cols++) {
    const lines = counts.map((n) => Math.ceil(n / cols))
    const rows = Math.max(1, parallel ? Math.max(...lines) : lines.reduce((a, b) => a + b, 0))
    const cell = (groupWidth - (cols - 1) * 22) / cols
    const width = Math.min(cell / (aspect === 1 ? 1.23 : 1), (available / rows - 80) / aspect)
    if (width > best.width) best = { cols, width, cell }
  }
  return { ...best, width: Math.max(68, Math.floor(best.width)), cell: Math.max(68, Math.floor(best.cell)) }
}

export function CoverWallTemplate({ doc, categories, ink }: TemplateProps) {
  const { width: w, height: h } = getCanvas(doc.ratio)
  const music = doc.kind === 'music'
  const aspect = music ? 1 : 1.5
  const counts = categories.map((g) => g.apps.length)
  const count = counts.reduce((a, b) => a + b, 0)
  const parallel = w > h && categories.length > 1 && categories.length <= 4
  const size = Math.min(doc.titleSize, (w * 0.72) / Math.max(7, doc.title.length))
  const { cols, width, cell } = wallMetrics(counts, w * 0.9, h * 0.88 - size * 1.2 - 32, aspect, parallel)
  return (
    <div
      className={'tpl-coverwall ' + (music ? 'records' : 'cinema')}
      data-scrim={relativeLuminance(ink) > 0.42 ? 'dark' : 'light'}
      style={{
        color: ink,
        background: relativeLuminance(ink) > 0.42 ? (music ? '#151327e3' : '#0b121bdf') : '#fcf8efef',
      }}
    >
      <header className="cw-head">
        <i className="cw-emblem" aria-hidden="true" />
        <h1 className="cw-title" style={{ fontSize: size }}>
          {doc.title}
        </h1>
        <p>
          {count} {music ? '张专辑' : doc.kind === 'films' ? '部影片' : '项作品'}
        </p>
      </header>
      <div className={'cw-body' + (parallel ? ' parallel' : '')}>
        {categories.map((g, i) => (
          <section key={g.id} {...categoryDragAttrs(g.id)}>
            <h2>
              <small>{String(i + 1).padStart(2, '0')}</small>
              {g.name || '未命名分组'}
            </h2>
            <div
              className="cw-grid"
              style={{ gridTemplateColumns: 'repeat(' + cols + ', ' + cell + 'px)' }}
            >
              {g.apps.map((item, j) => (
                <figure className="cover-card" key={item.id} {...appDragAttrs(g.id, item, j)}>
                  <div className="cover-frame" style={{ width, height: Math.round(width * aspect) }}>
                    <CoverArt item={item} />
                  </div>
                  <figcaption
                    className="cover-caption"
                    style={{ width: Math.min(cell, Math.max(width, 184)) }}
                  >
                    <b>{item.name}</b>
                    {!music && item.rating > 0 && <small className="cover-score">★ {item.rating}</small>}
                    {item.subtitle && <span>{item.subtitle}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        ))}
        {!count && <p>还没有作品。在「内容」面板添加第一项。</p>}
      </div>
      <PosterFooter doc={doc} className="cw-foot" />
    </div>
  )
}
