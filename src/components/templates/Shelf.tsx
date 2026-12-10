import { getCanvas } from '../../data/ratios'
import { relativeLuminance } from '../../lib/contrast'
import type { CategoryView } from '../../types'
import { CoverArt } from './CoverArt'
import { PosterFooter, type TemplateProps } from './shared'

type ShelfItem = CategoryView['apps'][number]

function spineWidthFor(height: number, availableWidth: number, count: number, gap: number): number {
  const preferred = Math.min(118, Math.max(40, height * 0.48))
  const fit = (availableWidth - gap * Math.max(0, count - 1)) / Math.max(1, count)
  return Math.max(18, Math.min(preferred, fit))
}

function ShelfBook({ item, height, width }: { item: ShelfItem; height: number; width: number }) {
  return (
    <div
      className="shelf-book"
      style={{ height: Math.round(height), width: Math.round(width) }}
      title={`${item.name}${item.subtitle ? ` · ${item.subtitle}` : ''}`}
    >
      {item.src ? (
        <CoverArt item={item} />
      ) : (
        <span
          className="shelf-spine-fill"
          style={{ background: `linear-gradient(180deg, hsl(${(item.name.length * 47) % 360} 34% 34%), hsl(${(item.name.length * 47 + 40) % 360} 36% 18%))` }}
        />
      )}
      <span className="shelf-spine-shade" />
      <span className="shelf-spine-text" style={{ fontSize: Math.round(Math.max(9, Math.min(14, width * 0.16))) }}>
        <b>{item.name}</b>
      </span>
    </div>
  )
}

export function ShelfTemplate({ doc, categories, ink }: TemplateProps) {
  const canvas = getCanvas(doc.ratio)
  const groups = categories.filter((category) => category.apps.length > 0)
  const padX = Math.round(canvas.width * 0.05)
  const padTop = Math.round(canvas.height * 0.15)
  const padBottom = Math.round(canvas.height * 0.05)
  const headHeight = Math.round(canvas.height * 0.13)
  const labelWidth = Math.round(canvas.width * 0.085)
  const rowGap = Math.round(canvas.height * 0.014)
  const availableHeight = canvas.height - padTop - padBottom - headHeight
  const rows = Math.max(1, groups.length)
  const rowHeight = (availableHeight - rowGap * (rows - 1)) / rows
  const bookAreaWidth = canvas.width - padX * 2 - labelWidth
  const bookHeight = Math.max(40, rowHeight - 22)
  const titleSize = Math.min(
    doc.titleSize,
    Math.round((canvas.width - padX * 2 - labelWidth) / Math.max(6, doc.title.length * 0.95)),
  )

  return (
    <div
      className="tpl-shelf"
      // 罩层跟随墨色：深字配浅罩（现状），浅字配深罩。货架没有不透明纸层，
      // 背景图直接透出来，罩层是唯一的可读性保证（见 gallery.css）。
      data-scrim={relativeLuminance(ink) > 0.5 ? 'dark' : 'light'}
      style={{ padding: `${padTop}px ${padX}px ${padBottom}px` }}
    >
      <header className="shelf-head">
        <div>
          <span className="shelf-kicker">ANNUAL READING</span>
          <h1 style={{ fontSize: titleSize, color: ink }}>{doc.title}</h1>
        </div>
        <p className="shelf-meta" style={{ color: ink }}>
          {doc.year} · {groups.reduce((total, group) => total + group.apps.length, 0)} BOOKS
        </p>
      </header>

      {groups.length ? (
        <div className="shelf-rows">
          {groups.map((group) => {
            const gap = Math.round(canvas.width * 0.006)
            const width = spineWidthFor(bookHeight, bookAreaWidth, group.apps.length, gap)
            return (
              <section className="shelf-row" key={group.id} style={{ height: Math.round(rowHeight) }}>
                <div className="shelf-label" style={{ width: labelWidth, color: ink }}>
                  <b>{group.name || '未命名'}</b>
                  <span>{group.apps.length} 本</span>
                </div>
                <div className="shelf-books" style={{ gap }}>
                  {group.apps.map((item, index) => (
                    <ShelfBook
                      key={item.id}
                      item={item}
                      height={bookHeight * (0.84 + ((index * 7) % 5) * 0.035)}
                      width={width * (0.92 + ((index * 5) % 3) * 0.04)}
                    />
                  ))}
                </div>
                <span className="shelf-board" />
              </section>
            )
          })}
        </div>
      ) : (
        <p className="shelf-empty" style={{ color: ink }}>
          书架还是空的。在「内容」面板添加第一本书。
        </p>
      )}

      <PosterFooter doc={doc} className="shelf-foot" style={{ color: ink }} />
    </div>
  )
}

