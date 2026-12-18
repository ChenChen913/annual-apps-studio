import { getCanvas } from '../../data/ratios'
import { isSiteCategory } from '../../lib/category'
import { relativeLuminance } from '../../lib/contrast'
import { AppIconView, PosterFooter, type TemplateProps } from './shared'
import { appDragAttrs, categoryDragAttrs } from '../../lib/dragAttrs'

export function IndexTemplate({ doc, categories, fit, ink }: TemplateProps) {
  const { width, height } = getCanvas(doc.ratio)
  const wide = width > height
  const sites = categories.filter(isSiteCategory).flatMap((g) => g.apps)
  const people = categories.reduce((n, g) => n + g.apps.length, 0) - sites.length
  const urlWidth = Math.max(285, ...sites.map((a) => (a.note?.length ?? 0) * 9 + 84))
  const siteCols = Math.max(1, Math.min(width < height ? 2 : 4, Math.floor((width * 0.76) / urlWidth)))
  const columns = wide
    ? Math.min(8, doc.columns)
    : Math.max(3, Math.min(doc.columns, Math.floor(width / 175)))
  const groups = categories.map((g) => {
    const site = isSiteCategory(g)
    const cols = site ? siteCols : columns
    return { g, site, cols, rows: Math.max(1, Math.ceil(g.apps.length / cols)) }
  })
  const pitch =
    (height * 0.796 - groups.length * 10) /
    Math.max(
      1,
      groups.reduce((n, g) => n + g.rows, 0),
    )
  const horizontal = wide || pitch < 85
  const size = Math.max(
    26,
    Math.floor(Math.min(doc.iconSize, horizontal ? pitch * 0.64 : pitch - 48, (width * 0.43) / columns)),
  )
  return (
    <div
      className={'idx2-page' + (horizontal ? ' compact' : '')}
      data-scrim={relativeLuminance(ink) > 0.42 ? 'dark' : 'light'}
      style={{
        color: ink,
        background:
          relativeLuminance(ink) > 0.42 ? 'linear-gradient(120deg,#181736f2,#0c1827de)' : '#faf8efed',
      }}
    >
      <header>
        <h1 className="idx2-title" style={{ fontSize: Math.min(fit.titleSize, width * 0.052) }}>
          {doc.title || '未命名海报'}
        </h1>
        <span>
          {people} 位创作者　/　{sites.length} 个站点
        </span>
      </header>
      <div className="idx2-body">
        {groups.map(({ g, site, cols, rows }, i) => (
          <section
            className={site ? 'idx2-sites' : undefined}
            key={g.id}
            style={{ flexGrow: rows }}
            {...categoryDragAttrs(g.id)}
          >
            <div
              className="idx2-cat-name"
              style={{ fontSize: Math.max(18, Math.min(doc.catSize, width * 0.016)) }}
            >
              <small>{String(i + 1).padStart(2, '0')}</small>
              {g.name || '未命名分类'}
            </div>
            <div
              className="idx2-grid"
              style={{ gridTemplateColumns: 'repeat(' + cols + ', minmax(0,1fr))' }}
            >
              {g.apps.map((app, j) => (
                <div
                  key={app.id}
                  className={site ? 'idx2-site-item' : 'idx2-item'}
                  {...appDragAttrs(g.id, app, j)}
                >
                  <div
                    className="idx2-avatar"
                    style={{ boxShadow: doc.shadow ? '0 4px 10px #0002' : undefined }}
                  >
                    <AppIconView src={app.src} name={app.name} size={site ? Math.min(52, size) : size} />
                  </div>
                  {site ? (
                    <div className="idx2-site-copy">
                      <b className="idx2-site-name">{app.name}</b>
                      {app.note && <div className="idx2-site-url">{app.note}</div>}
                    </div>
                  ) : (
                    doc.names && (
                      <div className="idx2-name" style={{ fontSize: Math.max(16, doc.nameSize) }}>
                        {app.name}
                      </div>
                    )
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      <PosterFooter
        doc={doc}
        className="idx2-foot"
        style={{ left: '5%', right: '5%', bottom: '3.6%', color: ink }}
      />
    </div>
  )
}
