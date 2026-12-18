import type { CSSProperties } from 'react'
import { CONTENT_KINDS } from '../../data/contentKinds'
import { getCanvas } from '../../data/ratios'
import { templateChrome } from '../../data/templateChrome'
import { appDragAttrs, categoryDragAttrs } from '../../lib/dragAttrs'
import { relativeLuminance } from '../../lib/contrast'
import { AppCaption, AppIconView, PosterFooter, type TemplateProps } from './shared'

const number = (n: number) => String(n).padStart(2, '0')

// 沿原始阅读顺序分栏，选两列所需高度最大值最小的那个断点。
function splitAt(weights: number[]) {
  const total = weights.reduce((sum, n) => sum + n, 0)
  let left = 0,
    best = Infinity,
    cut = 0
  for (let i = 0; i < weights.length - 1; i++) {
    left += weights[i]
    const score = Math.abs(total - 2 * left)
    if (score < best) {
      best = score
      cut = i + 1
    }
  }
  return cut
}

export function Edition({ doc, categories, ink }: TemplateProps) {
  const { width: w, height: h } = getCanvas(doc.ratio)
  const id = doc.templateId
  const any = (...ids: string[]) => ids.includes(id)
  const chrome = templateChrome(id)
  const spec = CONTENT_KINDS[doc.kind]
  const wide = w > h
  const tall = h > w * 1.4
  const side = wide && any('magazine', 'film', 'y2k')
  const split =
    categories.length > 1 &&
    !tall &&
    (any('terminal', 'newspaper') || (wide && any('cyber', 'journal', 'cute')))
  const list = any('minimal', 'terminal', 'film', 'y2k', 'newspaper')
  const inline = wide && any('minimal', 'brutalist')
  const count = categories.reduce((n, g) => n + g.apps.length, 0)
  const sparse = count <= 6
  const k = w / 1600
  const hasNotes = doc.showMeta && chrome.supportsMeta && categories.some((g) => g.apps.some((a) => a.note))
  const space = w * (side ? (id === 'film' ? 0.49 : 0.545) : split ? 0.425 : inline ? 0.72 : 0.86)
  const limit = list
    ? id === 'terminal'
      ? split
        ? 1
        : 2
      : Math.max(
          1,
          Math.min(doc.columns, Math.floor(space / (id === 'newspaper' ? 275 : id === 'y2k' ? 335 : 290))),
        )
    : Math.min(doc.columns, split ? 3 : 6)
  const groupData = categories.map((g, index) => {
    const n = g.apps.length
    let cols = Math.min(Math.max(n, 1), limit)
    if (n > cols && cols > 2 && n % cols === 1 && Math.ceil(n / (cols - 1)) === Math.ceil(n / cols)) cols--
    const rows = Math.max(1, Math.ceil(n / cols))
    return { g, index, cols, rows }
  })
  const cut = split ? splitAt(groupData.map((d) => d.rows + 0.55)) : 0
  const stacks = cut ? [groupData.slice(0, cut), groupData.slice(cut)] : [groupData]
  const bodyH = h * (side ? 0.84 : wide ? 0.69 : tall ? 0.77 : 0.75)
  const catHeight = inline ? 0 : Math.max(42, doc.catSize * 1.6 + 12)
  const maxRows = Math.max(1, ...stacks.map((col) => col.reduce((n, d) => n + d.rows, 0)))
  const maxGroups = Math.max(...stacks.map((col) => col.length))
  const rowHeight = (bodyH - maxGroups * (catHeight + (wide ? 14 : 26))) / maxRows
  const nameSize = Math.max(doc.nameSize, Math.round((list ? 22 : 19) * k))
  const textHeight = doc.names && !list ? nameSize * 1.27 + 11 + (hasNotes ? 25 : 0) : 0
  const inset = any('cute', 'pixel', 'journal') ? 18 : 0
  const icon = Math.round(
    Math.max(
      42,
      Math.min(
        doc.iconSize * (sparse ? 1.75 : tall ? 1.42 : 1),
        (space / Math.max(1, ...groupData.map((d) => d.cols))) * (list ? 0.26 : 0.7),
        rowHeight - textHeight - inset - 6,
      ),
    ),
  )
  const titleWidth = side ? w * 0.3 : w * (wide ? 0.67 : 0.86)
  const titleSize = Math.round(
    Math.max(
      64 * k,
      Math.min(
        doc.titleSize * (side ? 1.18 : 1),
        (titleWidth * (side ? 2.7 : 1.22)) / Math.max(1, doc.title.length),
      ),
    ),
  )
  const title = doc.title.trim() || '未命名海报'
  const prefix = title.match(/^\d{4}\s*年\s*/)?.[0]
  const splitTitle = side && prefix && title.length > prefix.length && title.length - prefix.length <= 9
  const style = {
    '--sheet': chrome.paperColor,
    '--heading':
      (splitTitle
        ? Math.min(
            titleSize,
            Math.floor((w * (id === 'film' ? 0.33 : 0.265)) / (title.length - prefix.length)),
          )
        : titleSize) + 'px',
    '--group': Math.max(Math.round(22 * k), doc.catSize) + 'px',
    '--label': nameSize + 'px',
    '--tint': relativeLuminance(ink) > 0.42 ? '7 15 28' : '251 247 240',
    '--surface': chrome.paperColor ?? (relativeLuminance(ink) > 0.42 ? '#0a1526' : '#f5f4ed'),
    '--accent-ink': id === 'cyber' ? (relativeLuminance(ink) > 0.42 ? '#89f4eb' : '#114e50') : undefined,
  } as CSSProperties
  return (
    <div
      className={[
        'edition',
        id,
        wide ? 'landscape' : '',
        tall ? 'portrait' : '',
        side ? 'side' : '',
        list ? 'list' : '',
        inline ? 'inline-groups' : '',
        sparse ? 'sparse' : '',
        chrome.paper ? 'paper-layer' : '',
      ].join(' ')}
      style={style}
    >
      <header className="ed-head">
        <div className="ed-meta">
          {!title.includes(String(doc.year)) && <span>{doc.year}</span>}
          {title.includes(spec.name) ? null : spec.name}
        </div>
        <h1>
          {splitTitle ? (
            <>
              <span>{prefix.trim()}</span>
              {title.slice(prefix.length)}
            </>
          ) : (
            title
          )}
        </h1>
        <div className="ed-stats">
          {number(categories.length)} 个{spec.sectionLabel}　/　{number(count)} 个{spec.entryLabel}
        </div>
        {id === 'y2k' && <div className="ed-disc" aria-hidden="true" />}
      </header>
      <div className="ed-body">
        {stacks.map((stack, i) => (
          <div className="ed-column" key={i}>
            {stack.map(({ g, index, cols, rows }) => (
              <section
                className="ed-group"
                key={g.id}
                {...categoryDragAttrs(g.id)}
                style={{ flexGrow: rows }}
              >
                <div className="ed-band">
                  <span className="ed-number">{number(index + 1)}</span>
                  <h2>{g.name || '未命名分类'}</h2>
                  <span className="ed-total">{number(g.apps.length)}</span>
                </div>
                <div
                  className="ed-grid"
                  style={{ gridTemplateColumns: 'repeat(' + cols + ', minmax(0,1fr))' }}
                >
                  {g.apps.map((app, j) => (
                    <div className="ed-entry" key={app.id} {...appDragAttrs(g.id, app, j)}>
                      {id === 'y2k' && <span className="ed-track">{number(j + 1)}</span>}
                      <div
                        className="ed-icon"
                        style={doc.shadow ? { filter: 'drop-shadow(0 3px 4px #0002)' } : undefined}
                      >
                        <AppIconView src={app.src} name={app.name} size={icon} />
                      </div>
                      {doc.names && (
                        <div className="entry-copy">
                          <AppCaption app={app} showMeta={doc.showMeta} showNote={chrome.supportsMeta} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ))}
      </div>
      {chrome.footerPlacement === 'inside' && <PosterFooter doc={doc} />}
    </div>
  )
}
