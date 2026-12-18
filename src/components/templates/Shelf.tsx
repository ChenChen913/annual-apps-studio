import { getCanvas } from '../../data/ratios'
import { relativeLuminance } from '../../lib/contrast'
import { appDragAttrs, categoryDragAttrs } from '../../lib/dragAttrs'
import { CoverArt } from './CoverArt'
import { PosterFooter, type TemplateProps } from './shared'

export function ShelfTemplate({ doc, categories, ink }: TemplateProps) {
  const { width, height } = getCanvas(doc.ratio)
  const wide = width > height
  const groups = categories.filter((g) => g.apps.length)
  const count = groups.reduce((n, g) => n + g.apps.length, 0)
  // 同组续架，保留原来的条目索引供跨架拖动。
  const rows = groups.flatMap((g) =>
    Array.from({ length: Math.ceil(g.apps.length / 10) }, (_, i) => ({
      g,
      offset: i * 10,
      books: g.apps.slice(i * 10, i * 10 + 10),
    })),
  )
  const titleSize = Math.min(doc.titleSize, (width * 0.68) / Math.max(6, doc.title.length))
  const rowHeight = Math.floor((height * 0.86 - titleSize * 1.2 - 16) / Math.max(1, rows.length))
  const bookHeight = Math.max(65, rowHeight - (wide ? 25 : 80))
  return (
    <div
      className={'tpl-shelf' + (wide ? ' wide' : '')}
      data-scrim={relativeLuminance(ink) > 0.5 ? 'dark' : 'light'}
      style={{ color: ink }}
    >
      <header className="shelf-head">
        <h1 style={{ fontSize: titleSize }}>{doc.title}</h1>
        <p>
          {groups.length} 类　/　{count} 本
        </p>
      </header>
      <div className="shelf-rows">
        {rows.map(({ g, books, offset }, r) => (
          <section className="shelf-row" key={g.id + '-' + offset} {...categoryDragAttrs(g.id)}>
            <div className="shelf-label">
              <b>{g.name || '未命名'}</b>
              {offset > 0 && ' · 续'}
            </div>
            <div className="shelf-books" style={{ height: bookHeight }}>
              {books.map((item, i) => {
                const h = Math.floor(bookHeight * (0.84 + ((i * 7 + r) % 5) * 0.04))
                const showTitle = h > item.name.length * 19 + 62 && width >= 1200
                return (
                  <div key={item.id} className="shelf-book" style={{ height: h }} data-spine={item.id}>
                    <CoverArt item={item} />
                    <span className="shelf-mark">{String(i + 1 + offset).padStart(2, '0')}</span>
                    {showTitle && <span className="shelf-vertical">{item.name}</span>}
                  </div>
                )
              })}
            </div>
            <div
              className="shelf-catalog"
              style={{ gridTemplateColumns: wide || width >= 1500 ? 'repeat(2,minmax(0,1fr))' : '1fr' }}
            >
              {books.map((item, i) => (
                <div key={item.id} className="shelf-spine-text" {...appDragAttrs(g.id, item, i + offset)}>
                  <small>{String(i + 1 + offset).padStart(2, '0')}</small>
                  <b>{item.name}</b>
                  {item.subtitle && <span>{item.subtitle}</span>}
                </div>
              ))}
            </div>
          </section>
        ))}
        {!count && <p>书架还是空的。在「内容」面板添加第一本书。</p>}
      </div>
      <PosterFooter doc={doc} className="shelf-foot" />
    </div>
  )
}
