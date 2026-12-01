import { LayoutGrid } from 'lucide-react'
import { usePosterStore } from '../../store/posterStore'
import { useUiStore } from '../../store/uiStore'
import { SectionTitle } from '../ui'

/**
 * 内容类型入口（P0）。
 *
 * 「名录」原本混在风格列表里，但它决定的是「海报在讲什么」，不是「长什么样」。
 * 这里先按当前渲染器（templateId === 'index'）区分两类内容，P1 接入 CONTENT_KINDS 注册表后
 * 会换成真正的 kind 字段，卡片也从两条扩到软件 / 电影 / 书 / 榜单 / 清单……
 */
export function ContentTypes() {
  const templateId = usePosterStore((state) => state.doc.templateId)
  const resetAll = usePosterStore((state) => state.resetAll)
  const loadAiIndex = usePosterStore((state) => state.loadAiIndex)
  const loadBlankIndex = usePosterStore((state) => state.loadBlankIndex)
  const showToast = useUiStore((state) => state.showToast)
  const askConfirm = useUiStore((state) => state.askConfirm)
  const isCreators = templateId === 'index'

  const handleNewApps = async () => {
    const ok = await askConfirm({
      title: '新建年度软件海报？',
      message: '当前内容与排版会被清空，恢复为 20 条示例软件。',
      confirmLabel: '新建',
      tone: 'danger',
    })
    if (!ok) return
    resetAll()
    showToast('已新建年度软件海报')
  }

  return (
    <div className="panel-section">
      <SectionTitle icon={<LayoutGrid size={13} />}>内容类型</SectionTitle>
      <p className="panel-note">决定这张海报在讲什么；「风格」只负责长什么样。</p>

      <div className="content-type-grid">
        <article
          className={`content-type-card ${isCreators ? '' : 'is-active'}`}
          data-content-kind="apps"
        >
          <header className="content-type-head">
            <b>年度软件</b>
            {!isCreators && <span className="content-type-badge">当前</span>}
          </header>
          <small>图标网格 · 分类 + 软件 + 评分</small>
          {isCreators ? (
            <button className="btn btn-sm content-type-btn" type="button" onClick={handleNewApps}>
              新建软件海报
            </button>
          ) : (
            <span className="content-type-hint">在下方编辑分类与软件</span>
          )}
        </article>

        <article
          className={`content-type-card ${isCreators ? 'is-active' : ''}`}
          data-content-kind="creators"
        >
          <header className="content-type-head">
            <b>AI 创作者与信息源</b>
            {isCreators && <span className="content-type-badge">当前</span>}
          </header>
          <small>索引网格 · 头像 + 平台 / 网址</small>
          <div className="content-type-actions">
            <button
              className="btn btn-sm content-type-btn"
              type="button"
              onClick={() => {
                loadAiIndex()
                showToast('已载入 66 条 AI 创作者与信息源，可 Ctrl+Z 撤销')
              }}
            >
              载入示例
            </button>
            <button
              className="btn btn-sm content-type-btn"
              type="button"
              onClick={() => {
                loadBlankIndex()
                showToast('已新建空白名录，分类和条目由你添加')
              }}
            >
              空白名录
            </button>
          </div>
        </article>
      </div>
    </div>
  )
}
