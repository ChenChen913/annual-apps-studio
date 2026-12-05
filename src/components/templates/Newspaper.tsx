import { Fragment, type CSSProperties } from 'react'
import { AppCaption, AppIconView, type TemplateProps } from './shared'
import { appDragAttrs, categoryDragAttrs } from '../../lib/dragAttrs'

export function NewspaperTemplate({ doc, categories, fit }: TemplateProps) {
  const totalApps = categories.reduce((total, category) => total + category.apps.length, 0)
  const sparse = totalApps > 0 && totalApps <= 6
  const iconSize = sparse ? 220 : fit.iconSize
  const style = {
    '--ink': doc.color,
    '--icon': `${iconSize}px`,
    '--cols': fit.columns,
    '--title': `${fit.titleSize}px`,
    '--cat': `${doc.catSize}px`,
    '--name': `${doc.nameSize}px`,
  } as CSSProperties

  return (
    <div className="tpl-newspaper" style={style}>
      <div className="np-paper">
        <header className="np-head">
          <div className="np-meta-top">
            <span>THE ANNUAL SOFTWARE TIMES</span>
            <span>SPECIAL EDITION · {doc.year}</span>
            <span>PRICE ¥0</span>
          </div>
          <h1 className="np-title">{doc.title || '未命名海报'}</h1>
          <div className="np-meta-bottom">
            <span>VOL. XXVI</span>
            <span>THE TOOLS I ACTUALLY USED</span>
            <span>{doc.categories.reduce((total, category) => total + category.apps.length, 0)} ENTRIES</span>
          </div>
        </header>

        <div className="np-lead">
          <span className="np-lead-label">LEAD STORY</span>
          <p>
            这一年，真正留在桌面上的软件不多。它们有的负责效率，有的负责记录，有的只是让我在深夜放松一会儿。
          </p>
          <span className="np-lead-by">BY ME · DEC {doc.year}</span>
        </div>

        <div className="np-body">
          {categories.map((category, index) => (
            <Fragment key={category.id}>
              <section className="np-cat" {...categoryDragAttrs(category.id)}>
                <div className="np-cat-head">
                  <span>{category.name || '未命名分类'}</span>
                  <i />
                  <em>SECTION {String(index + 1).padStart(2, '0')}</em>
                </div>
                <div className="np-apps">
                  {category.apps.map((app, index) => (
                    <div className="np-app" key={app.id} {...appDragAttrs(category.id, app, index)}>
                      <AppIconView src={app.src} name={app.name} size={iconSize} />
                      {doc.names && (
                        <AppCaption
                          app={app}
                          className="np-name"
                          showMeta={doc.showMeta}
                          showNote
                          noteClassName="np-note"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </section>
              {index === 1 && (
                <blockquote className="np-quote">
                  真正留下来的软件，是那些你不需要想起、却一直在用的。
                  <span>EDITOR'S NOTE</span>
                </blockquote>
              )}
            </Fragment>
          ))}
        </div>

        <footer className="np-foot">
          <span>ANNUAL SOFTWARE TIMES · {doc.year}</span>
          <span>PRINTED LOCALLY · NO CLOUD REQUIRED</span>
        </footer>
      </div>
    </div>
  )
}


