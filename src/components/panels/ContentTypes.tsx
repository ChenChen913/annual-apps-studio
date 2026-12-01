import { LayoutGrid } from 'lucide-react'
import { CONTENT_KIND_LIST, type ContentKindSpec } from '../../data/contentKinds'
import { usePosterStore } from '../../store/posterStore'
import { useUiStore } from '../../store/uiStore'
import { SectionTitle } from '../ui'

/**
 * 内容类型入口（P1）。
 *
 * 卡片由 CONTENT_KINDS 注册表生成：新增内容类型只改 src/data/contentKinds.ts，
 * 这里不写死名单。内容类型决定「海报在讲什么」，风格决定「长什么样」。
 */
export function ContentTypes() {
  const kind = usePosterStore((state) => state.doc.kind)
  const resetAll = usePosterStore((state) => state.resetAll)
  const loadKindSample = usePosterStore((state) => state.loadKindSample)
  const loadKindBlank = usePosterStore((state) => state.loadKindBlank)
  const showToast = useUiStore((state) => state.showToast)
  const askConfirm = useUiStore((state) => state.askConfirm)

  const handleLoadSample = async (spec: ContentKindSpec) => {
    if (spec.id === 'apps') {
      const ok = await askConfirm({
        title: '新建年度软件海报？',
        message: '当前内容与排版会被清空，恢复为 20 条示例软件。',
        confirmLabel: '新建',
        tone: 'danger',
      })
      if (!ok) return
      resetAll()
      showToast('已新建年度软件海报')
      return
    }
    loadKindSample(spec.id)
    showToast(`已载入${spec.name}示例，可 Ctrl+Z 撤销`)
  }

  const handleLoadBlank = (spec: ContentKindSpec) => {
    loadKindBlank(spec.id)
    showToast(`已新建空白${spec.name}，内容由你添加`)
  }

  return (
    <div className="panel-section">
      <SectionTitle icon={<LayoutGrid size={13} />}>内容类型</SectionTitle>
      <p className="panel-note">决定这张海报在讲什么；「风格」只负责长什么样。</p>

      <div className="content-type-grid">
        {CONTENT_KIND_LIST.map((spec) => {
          const active = kind === spec.id
          return (
            <article
              key={spec.id}
              className={`content-type-card ${active ? 'is-active' : ''} ${spec.id === 'tier' ? 'is-wide' : ''}`}
              data-content-kind={spec.id}
            >
              <header className="content-type-head">
                <b>{spec.name}</b>
                {active && <span className="content-type-badge">当前</span>}
              </header>
              <small>{spec.summary}</small>

              {active ? (
                spec.id === 'apps' ? (
                  <span className="content-type-hint">在下方编辑分类与软件</span>
                ) : (
                  <div className="content-type-actions">
                    <button
                      className="btn btn-sm content-type-btn"
                      type="button"
                      onClick={() => void handleLoadSample(spec)}
                    >
                      重载示例
                    </button>
                    <button
                      className="btn btn-sm content-type-btn"
                      type="button"
                      onClick={() => handleLoadBlank(spec)}
                    >
                      空白{spec.name}
                    </button>
                  </div>
                )
              ) : (
                <button
                  className="btn btn-sm content-type-btn"
                  type="button"
                  onClick={() => void handleLoadSample(spec)}
                >
                  {spec.sampleLabel}
                </button>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}
