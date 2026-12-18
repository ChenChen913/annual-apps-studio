import type { CSSProperties } from 'react'
import { getCanvas } from '../../data/ratios'
import { listScale } from '../../lib/layout'
import { PosterFooter, type TemplateProps } from './shared'

/** 和 Markdown 共享已完成标记，备注不参与划线。 */
export function TodoTemplate({ doc, categories }: TemplateProps) {
  const total = categories.reduce((sum, category) => sum + category.apps.length, 0)
  const done = categories.reduce((sum, category) => sum + category.apps.filter((app) => app.done).length, 0)
  const twoCol =
    categories.length > 1 &&
    (doc.ratio === '16:9' ||
      (doc.ratio === '1:1' &&
        total > 14 &&
        Math.max(...categories.map((g) => g.apps.length)) < total * 0.7))
  const scale = Math.max(0.8, listScale(doc) * (twoCol ? 1.25 : 1))
  const sheetWidth = Math.min(getCanvas(doc.ratio).width * 0.82, 980)
  const titleCap = (sheetWidth * 0.88) / Math.max(6, doc.title.length * 1.02)
  const style = {
    '--td-title': `${Math.round(Math.min(doc.titleSize * Math.min(1, scale + 0.08), titleCap))}px`,
    '--td-name': `${Math.round(doc.nameSize * scale)}px`,
    '--td-cat': `${Math.round(doc.catSize * scale)}px`,
  } as CSSProperties

  return (
    <div className="todo-paper">
      <div className={`paper-layer todo-sheet ${twoCol ? 'is-two-col' : ''}`} style={style}>
        <header className="todo-head">
          <h1 className="todo-title">{doc.title}</h1>
          <p className="todo-meta">
            完成 {done}/{total}
          </p>
        </header>

        <div className="todo-groups">
          {categories.map((category) => (
            <section className="todo-group" key={category.id}>
              <h2 className="todo-group-name">{category.name || '—'}</h2>
              <ul className="todo-list">
                {category.apps.map((app) => (
                  <li
                    data-app-id={app.id}
                    data-app-name={app.name}
                    className={`todo-item ${app.done ? 'is-done' : ''}`}
                    key={app.id}
                  >
                    <span className="todo-box" aria-hidden="true">
                      {app.done ? '✓' : ''}
                    </span>
                    <span className="todo-text">
                      <b className="todo-name">{app.name}</b>
                      {app.note && <small className="todo-note">{app.note}</small>}
                    </span>
                  </li>
                ))}
              </ul>
              {!category.apps.length && <p className="todo-empty">这一组还是空的</p>}
            </section>
          ))}
        </div>

        <PosterFooter doc={doc} className="todo-foot" style={{ color: 'var(--ink)' }} />
      </div>
    </div>
  )
}
