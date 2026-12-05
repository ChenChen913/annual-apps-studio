import type { CSSProperties } from 'react'
import { getCanvas } from '../../data/ratios'
import { AppCaption, AppIconView, type TemplateProps } from './shared'
import { appDragAttrs, categoryDragAttrs } from '../../lib/dragAttrs'

export function TerminalTemplate({ doc, categories, fit }: TemplateProps) {
  const canvas = getCanvas(doc.ratio)
  const totalApps = categories.reduce((total, category) => total + category.apps.length, 0)
  const sparse = totalApps > 0 && totalApps <= 6
  // 两列分类，按列统计条目行数，据此决定图标大小，避免最后一行压到页脚
  const columnRows = [0, 1].map((column) =>
    categories
      .filter((_, index) => index % 2 === column)
      .reduce((total, category) => total + Math.max(1, category.apps.length), 0),
  )
  const rowUnits = Math.max(1, ...columnRows)
  const chrome = canvas.height > 1200 ? 300 : 262
  const rowHeight = (canvas.height - chrome) / (sparse ? Math.max(1, totalApps) : rowUnits)
  const iconSize = sparse
    ? Math.min(96, Math.round(rowHeight - doc.nameSize * 1.4 - 8))
    : Math.max(
        24,
        Math.min(Math.round(fit.iconSize), 56, Math.round(rowHeight - doc.nameSize * 1.4 - 8)),
      )

  const style = {
    '--ink': doc.color,
    '--icon': `${iconSize}px`,
    '--cols': fit.columns,
    '--title': `${fit.titleSize}px`,
    '--cat': `${doc.catSize}px`,
    '--name': `${doc.nameSize}px`,
  } as CSSProperties

  return (
    <div className="tpl-terminal" style={style}>
      <div className="tm-screen">
        <div className="tm-bar">
          <i />
          <i />
          <i />
          <span>annual@studio: ~/{doc.year}</span>
        </div>

        <header className="tm-head">
          <p className="tm-prompt">
            <b>$</b> ls ~/annual-apps --year={doc.year}
          </p>
          <h1 className="tm-title">{doc.title || '未命名海报'}</h1>
        </header>

        <div className="tm-grid">
          {categories.map((category, index) => (
            <section className="tm-cat" key={category.id} {...categoryDragAttrs(category.id)}>
              <div className="tm-cat-head">
                <span>[0{index + 1}]</span>
                {category.name || '未命名分类'}
                <i />
              </div>
              <div className="tm-apps">
                {category.apps.map((app, index) => (
                  <div className="tm-app" key={app.id} {...appDragAttrs(category.id, app, index)}>
                    <AppIconView src={app.src} name={app.name} size={iconSize} />
                    <div className="tm-info">
                      {doc.names && (
                        <AppCaption
                          app={app}
                          className="tm-name"
                          showMeta={doc.showMeta}
                          showNote
                          noteClassName="tm-note"
                        />
                      )}
                    </div>
                    <em>OK</em>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="tm-foot">
          <span>$ export MEMORIES={doc.year}</span>
          <span className="tm-cursor">▌</span>
        </div>
      </div>
    </div>
  )
}

