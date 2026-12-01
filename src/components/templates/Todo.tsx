import type { CSSProperties } from 'react'
import { getCanvas } from '../../data/ratios'
import { listScale } from '../../lib/layout'
import type { TemplateProps } from './shared'

/**
 * 待办便签（P2）。
 *
 * 便利贴质感 + 每条一个复选框；`done` 为 true 的条目划线并置灰。
 * 勾选状态来自 D5 决策：默认渲染，Markdown 导出始终保留。
 */
export function TodoTemplate({ doc, categories }: TemplateProps) {
  const total = categories.reduce((sum, category) => sum + category.apps.length, 0)
  const done = categories.reduce(
    (sum, category) => sum + category.apps.filter((app) => app.done).length,
    0,
  )
  const scale = listScale(doc)
  const twoCol =
    doc.ratio !== '9:16' &&
    (total > (doc.ratio === '16:9' ? 16 : 30))
  const sheetWidth = Math.min(getCanvas(doc.ratio).width * 0.82, 980)
  const titleCap = (sheetWidth * 0.88) / Math.max(6, doc.title.length * 1.02)
  const style = {
    '--td-title': `${Math.round(Math.min(doc.titleSize * Math.min(1, scale + 0.08), titleCap))}px`,
    '--td-name': `${Math.round(doc.nameSize * scale)}px`,
    '--td-cat': `${Math.round(doc.catSize * scale)}px`,
  } as CSSProperties

  return (
    <div className="todo-paper">
      <div className={`todo-sheet ${twoCol ? 'is-two-col' : ''}`} style={style}>
        <span className="todo-tape" aria-hidden="true" />
        <header className="todo-head">
          <h1 className="todo-title">{doc.title}</h1>
          <p className="todo-meta">
            {doc.year} · 完成 {done}/{total}
          </p>
        </header>

        <div className="todo-groups">
          {categories.map((category) => (
            <section className="todo-group" key={category.id}>
              <h2 className="todo-group-name">{category.name || '—'}</h2>
              <ul className="todo-list">
                {category.apps.map((app) => (
                  <li className={`todo-item ${app.done ? 'is-done' : ''}`} key={app.id}>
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

        {(doc.footer.credit || doc.footer.promo) && (
          <footer className="todo-foot">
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
