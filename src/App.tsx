import { StyleStrip } from './components/StyleStrip'
import {
  Files,
  PanelsTopLeft,
  Images,
  Layers3,
  Download,
  GripVertical,
  Loader2,
  Maximize2,
  Redo2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { preflight } from './lib/preflight'
import { measurePoster } from './lib/measure.mjs'
import { RatioTrial } from './components/RatioTrial'
import { usePrefsStore } from './store/prefsStore'
import { AiBridge } from './components/AiBridge'
import { ConfirmDialog } from './components/ConfirmDialog'
import { FullscreenPreview } from './components/FullscreenPreview'
import { Poster } from './components/Poster'
import { PreviewDrag } from './components/PreviewDrag'
import { BackgroundPanel } from './components/panels/BackgroundPanel'
import { ContentPanel } from './components/panels/ContentPanel'
import { ProjectPanel } from './components/panels/ProjectPanel'
import { ThemePanel } from './components/panels/ThemePanel'

import { RATIOS, getCanvas } from './data/ratios'
import { getTemplate } from './data/templates'
import { CONTENT_KINDS } from './data/contentKinds'
import { exportPoster, resolveExportScale } from './lib/export'
import { isEditableTarget } from './lib/keyboard'
import {
  commitStorage,
  DOCUMENT,
  DRAFTS,
  downloadRecord,
  issueKey,
  getSaveState,
  subscribeSaveState,
  type SaveState,
} from './lib/storage'
import type { ExportFormat } from './types'
import { usePosterStore } from './store/posterStore'
import { useUiStore } from './store/uiStore'

const SAVE_LABEL: Record<SaveState, string> = {
  loading: '正在恢复…',
  conflict: '有更新，已暂停保存',
  idle: '自动保存',
  saving: '保存中…',
  saved: '已保存到本机',
  error: '本地保存失败，请导出备份',
  'read-error': '本地读取失败，已暂停保存',
}

const TABS = [
  { id: 'content', label: '内容', Icon: Layers3 },
  { id: 'style', label: '风格', Icon: PanelsTopLeft },
  { id: 'background', label: '背景', Icon: Images },
  { id: 'project', label: '项目', Icon: Files },
] as const

type TabId = (typeof TABS)[number]['id']

function subscribePanelOrientation(notify: () => void) {
  const screen = window.matchMedia('(min-width:1150px)')
  screen.addEventListener('change', notify)
  return () => screen.removeEventListener('change', notify)
}
function App() {
  const verticalTabs = useSyncExternalStore(
    subscribePanelOrientation,
    () => window.matchMedia('(min-width:1150px)').matches,
  )
  const doc = usePosterStore((state) => state.doc)
  const pastCount = usePosterStore((state) => state.past.length)
  const futureCount = usePosterStore((state) => state.future.length)
  const undo = usePosterStore((state) => state.undo)
  const redo = usePosterStore((state) => state.redo)
  const setField = usePosterStore((state) => state.setField)
  const setRatio = usePosterStore((state) => state.setRatio)
  const toast = useUiStore((state) => state.toast)
  const showToast = useUiStore((state) => state.showToast)

  const posterRef = useRef<HTMLDivElement>(null)
  const previewAreaRef = useRef<HTMLDivElement>(null)
  const panelScrollRef = useRef<HTMLDivElement>(null)
  const [fitScale, setFitScale] = useState(0.55)
  const [previewZoom, setPreviewZoom] = useState(1)
  const [tab, setTab] = useState<TabId>('content')
  const [exporting, setExporting] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const saveState = useSyncExternalStore(subscribeSaveState, getSaveState, getSaveState)
  const failure = useSyncExternalStore(subscribeSaveState, issueKey, issueKey)
  const saveFailed = ['error', 'read-error', 'conflict'].includes(saveState)
  const scope = failure === DOCUMENT ? '当前海报' : failure === DRAFTS ? '草稿箱' : '图标库'
  const closeFullscreen = useCallback(() => setFullscreen(false), [])
  const previewScale = Math.min(fitScale * previewZoom, 1)
  const zoomed = previewZoom > 1
  const togglePreviewZoom = useCallback(() => {
    const next = previewZoom > 1 ? 1 : 2
    setPreviewZoom(next)
    showToast(next > 1 ? '已放大预览，可在预览内滑动查看' : '已恢复适应窗口')
  }, [previewZoom, showToast])

  useLayoutEffect(() => {
    panelScrollRef.current?.scrollTo({ top: 0 })
  }, [tab])

  const template = getTemplate(doc.templateId)
  const kindSpec = CONTENT_KINDS[doc.kind]
  const canvas = getCanvas(doc.ratio)
  const appCount = doc.categories.reduce((total, category) => total + category.apps.length, 0)
  const canDragEntries = doc.kind === 'apps' || doc.kind === 'creators' || doc.kind === 'tier'

  useLayoutEffect(() => {
    const element = previewAreaRef.current
    if (!element) return
    const update = () => {
      const rect = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      const width = Math.max(1, rect.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight))
      const height = Math.max(
        1,
        rect.height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
      )
      setFitScale(Math.min(width / canvas.width, height / canvas.height, 1))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [canvas.width, canvas.height])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // 输入框里的 Ctrl/Cmd+Z 属于浏览器原生撤销栈，全局监听让出（审查报告 P0-4）
      if (event.isComposing || isEditableTarget(event.target)) return
      const modifier = event.ctrlKey || event.metaKey
      if (!modifier) return
      const key = event.key.toLowerCase()
      if (key === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      } else if (key === 'y') {
        event.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo])

  const classic = usePrefsStore((state) => state.classic)
  const [affected, setAffected] = useState<string>()
  const [warning, setWarning] = useState('')
  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      const node = posterRef.current
      if (!node) return
      await document.fonts.ready
      await Promise.all(Array.from(node.querySelectorAll('img'), (i) => i.decode().catch(() => null)))
      if (!active) return
      const report = measurePoster(node)
      setAffected(report.firstId)
      setWarning(
        report.message ? [report.message, report.examples.join('、')].filter(Boolean).join(' · ') : '',
      )
    }, 200)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [doc, classic])

  const handleExport = async () => {
    if (!posterRef.current) return
    setExporting(true)
    try {
      if (!(await preflight(posterRef.current, doc))) return
      await exportPoster(posterRef.current, {
        scale: doc.exportScale,
        title: doc.title,
        templateName: doc.kind === 'tier' ? '榜单' : template.name,
        year: doc.year,
        width: canvas.width,
        height: canvas.height,
        format: doc.exportFormat,
      })
      const { scale, capped } = resolveExportScale(canvas.width, canvas.height, doc.exportScale)
      showToast(
        capped
          ? `已按 ${scale}× 导出：${doc.exportScale}× 超出浏览器画布上限`
          : `${doc.exportFormat.toUpperCase()} 已开始下载`,
      )
    } catch (error) {
      console.error(error)
      showToast('导出失败，请重试或降低倍率')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="app-root">
      <header className="topbar" inert={saveState === 'loading'}>
        <div className="brand" aria-label={`ANNUAL ${doc.year}`}>
          <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <path d="M2 28 10 7l7 3-8 21z" fill="#a2a6ff" />
            <path d="M10 30 17 4l7 2-7 26z" fill="#6864ff" />
            <path d="M20 32V4l7-2 8 28-7 2-4-14v14z" fill="#413ce3" />
          </svg>
          <span className="brand-wordmark">
            Annual <span>Studio</span>
          </span>
        </div>

        <div className="doc-head">
          <h1 className="doc-title" title={doc.title}>
            {doc.title || (doc.kind === 'apps' ? '我的年度软件' : kindSpec.name)}
          </h1>
          <p className="topbar-sub">
            <span>{kindSpec.name}</span>
            <span className="topbar-sub-sep">/</span>
            <span>{doc.kind === 'tier' ? '榜单' : template.name}</span>
            <span className="topbar-sub-sep">/</span>
            <span>
              {doc.categories.length} 个{kindSpec.sectionLabel}
            </span>
            <span className="topbar-sub-sep">·</span>
            <span>
              {appCount} 个{kindSpec.entryLabel}
            </span>
          </p>
        </div>

        <div className="topbar-actions">
          <div className="history-group">
            <button
              className="icon-btn"
              type="button"
              onClick={undo}
              disabled={!pastCount}
              title="撤销（Ctrl / Cmd + Z）"
              aria-label="撤销"
            >
              <Undo2 size={15} />
            </button>
            <button
              className="icon-btn"
              type="button"
              onClick={redo}
              disabled={!futureCount}
              title="重做（Ctrl / Cmd + Shift + Z）"
              aria-label="重做"
            >
              <Redo2 size={15} />
            </button>
          </div>

          <span
            className={`save-state ${saveFailed ? 'save-error' : ''}`}
            title={
              saveState === 'read-error'
                ? 'IndexedDB 读取失败，自动保存已暂停，避免用默认内容覆盖原有海报'
                : saveState === 'error'
                  ? 'IndexedDB 写入失败，可能处于隐私模式或存储配额已满'
                  : '所有改动会自动保存在本机浏览器里'
            }
          >
            <span className={`status-dot ${saveFailed ? 'is-error' : ''}`} />
            {SAVE_LABEL[saveState]}
          </span>

          <div className="export-controls">
            <select
              className="export-select"
              value={doc.exportFormat}
              onChange={(event) =>
                setField('exportFormat', event.target.value as ExportFormat, 'exportFormat')
              }
              aria-label="导出格式"
            >
              <option value="png">PNG</option>
              <option value="jpg">JPG</option>
              <option value="webp">WebP</option>
            </select>
            <select
              className="export-select"
              value={doc.exportScale}
              onChange={(event) =>
                setField('exportScale', Number(event.target.value) as 1 | 2 | 3, 'exportScale')
              }
              aria-label="导出倍率"
            >
              <option value={1}>
                1× · {canvas.width}×{canvas.height}
              </option>
              <option value={2}>
                2× · {canvas.width * 2}×{canvas.height * 2}
              </option>
              <option value={3}>
                3× · {canvas.width * 3}×{canvas.height * 3}
              </option>
            </select>
            <button
              className="btn btn-primary export-btn"
              type="button"
              onClick={handleExport}
              disabled={exporting}
            >
              {exporting ? <Loader2 className="animate-spin" size={14} /> : <Download size={14} />}
              下载 {doc.exportFormat.toUpperCase()}
            </button>
          </div>
        </div>
      </header>

      {saveFailed && (
        <div role="alert" className="save-banner">
          {scope} ·{' '}
          {saveState === 'read-error'
            ? '本地存档读取失败，已暂停保存。请先备份原始数据。'
            : saveState === 'conflict'
              ? '另一标签页已保存更新。请导出本地副本，再载入新版。'
              : '未保存，请重试或下载备份。'}
          {saveState === 'error' && (
            <button className="btn" onClick={() => void commitStorage(failure)}>
              重试写入
            </button>
          )}
          <button
            className="btn"
            onClick={() => {
              if (!downloadRecord(failure, saveState !== 'read-error'))
                showToast('暂无可读取的原始数据，请稍后重试')
            }}
          >
            {saveState === 'read-error' ? '下载原始记录' : '下载本地副本'}
          </button>
          <button
            className="btn"
            onClick={async () => {
              if (
                await useUiStore.getState().askConfirm({
                  title: '重新载入本机存档？',
                  message: '未保存的修改会丢失，请先备份。',
                  confirmLabel: '重新载入',
                })
              )
                location.reload()
            }}
          >
            重新载入
          </button>
        </div>
      )}

      <main className="studio-main" inert={saveState === 'loading'}>
        <aside className="panel studio-panel">
          <nav
            className="panel-tabs"
            role="tablist"
            aria-label="编辑面板"
            aria-orientation={verticalTabs ? 'vertical' : 'horizontal'}
          >
            {TABS.map((item, index) => (
              <button
                key={item.id}
                id={`panel-tab-${item.id}`}
                type="button"
                role="tab"
                data-tab={item.id}
                aria-selected={tab === item.id}
                aria-controls={tab === item.id ? `panel-${item.id}` : undefined}
                tabIndex={tab === item.id ? 0 : -1}
                className={tab === item.id ? 'active' : ''}
                onClick={() => setTab(item.id)}
                onKeyDown={(event) => {
                  const key = event.key
                  if (
                    key !== 'ArrowUp' &&
                    key !== 'ArrowDown' &&
                    key !== 'ArrowLeft' &&
                    key !== 'ArrowRight' &&
                    key !== 'Home' &&
                    key !== 'End'
                  ) {
                    return
                  }
                  event.preventDefault()
                  const next =
                    key === 'Home'
                      ? 0
                      : key === 'End'
                        ? TABS.length - 1
                        : (index + (key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1) + TABS.length) %
                          TABS.length
                  setTab(TABS[next].id)
                  const buttons =
                    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                  buttons?.[next]?.focus()
                }}
              >
                <item.Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                {item.label}
              </button>
            ))}
          </nav>
          <div
            className="panel-scroll"
            id={`panel-${tab}`}
            role="tabpanel"
            aria-labelledby={`panel-tab-${tab}`}
            tabIndex={0}
            ref={panelScrollRef}
          >
            {tab === 'content' && <ContentPanel />}
            {tab === 'style' && <ThemePanel />}
            {tab === 'background' && <BackgroundPanel />}
            {tab === 'project' && <ProjectPanel />}
          </div>
        </aside>

        <section className="stage studio-stage">
          <div className="stage-bar">
            <span className="stage-title">画幅</span>
            <div className="ratio-switch">
              {RATIOS.map((ratio) => (
                <button
                  key={ratio.id}
                  type="button"
                  data-ratio={ratio.id}
                  className={doc.ratio === ratio.id ? 'active' : ''}
                  aria-pressed={doc.ratio === ratio.id}
                  onClick={() => setRatio(ratio.id)}
                  title={ratio.hint}
                >
                  <i
                    aria-hidden="true"
                    style={{
                      aspectRatio: ratio.width + '/' + ratio.height,
                      width: ratio.width >= ratio.height ? 15 : undefined,
                      height: ratio.width < ratio.height ? 15 : undefined,
                    }}
                  />
                  {ratio.id}
                </button>
              ))}
            </div>
            <div className="stage-actions">
              <span className="stage-badge">{doc.kind === 'tier' ? '榜单' : template.name}</span>
              {canDragEntries && (
                <span
                  className="stage-tip"
                  title={
                    doc.kind === 'tier'
                      ? '在预览里按住条目拖动，可换到别的档位'
                      : '在预览里按住软件图标拖动，可换顺序或拖到别的分类'
                  }
                >
                  <GripVertical size={12} />
                  <span className="stage-tip__label">
                    {doc.kind === 'tier' ? '拖动条目换档' : '拖动图标排序'}
                  </span>
                </span>
              )}
              <button
                className={`stage-zoom ${zoomed ? 'is-active' : ''}`}
                type="button"
                onClick={togglePreviewZoom}
                aria-pressed={zoomed}
                aria-label={zoomed ? '恢复适应窗口预览' : '放大预览，便于精细查看和拖动'}
                title={zoomed ? '恢复适应窗口' : '放大预览，便于精细查看和拖动'}
              >
                {zoomed ? <ZoomOut size={12} /> : <ZoomIn size={12} />}
                <span className="stage-zoom__label">{zoomed ? '适应' : '放大'}</span>
              </button>
              <button
                className="stage-expand"
                type="button"
                onClick={() => setFullscreen(true)}
                title="全屏查看完整海报"
                aria-label="全屏查看完整海报"
              >
                <Maximize2 size={12} />
                <span className="stage-expand__label">全屏查看</span>
              </button>
              <span className="stage-scale">
                {Math.round(previewScale * 100)}%{zoomed ? ` · ${previewZoom}×` : ''}
              </span>
            </div>
          </div>
          <div
            data-format={doc.ratio}
            className={`preview-area ${zoomed ? 'is-zoomed' : ''}`}
            ref={previewAreaRef}
            onDoubleClick={(event) => {
              if (
                event.target === event.currentTarget &&
                window.matchMedia('(max-width: 1023px)').matches
              ) {
                togglePreviewZoom()
              }
            }}
          >
            <div
              className="preview-frame"
              style={{ width: canvas.width * previewScale, height: canvas.height * previewScale }}
            >
              <PreviewDrag doc={doc}>
                <div
                  style={{
                    width: canvas.width,
                    height: canvas.height,
                    transform: `scale(${previewScale})`,
                    transformOrigin: 'top left',
                  }}
                >
                  <Poster ref={posterRef} doc={doc} />
                </div>
              </PreviewDrag>
            </div>
          </div>
          {warning && (
            <div className="layout-alert" role="status">
              {warning}　
              {affected ? (
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    setTab('content')
                    requestAnimationFrame(() =>
                      document
                        .querySelector<HTMLInputElement>('[data-edit-id="' + CSS.escape(affected) + '"]')
                        ?.focus(),
                    )
                  }}
                >
                  定位条目
                </button>
              ) : (
                '请检查画幅和内容'
              )}{' '}
              <RatioTrial doc={doc} key={String(classic)} />
            </div>
          )}
          {!classic && (
            <StyleStrip
              onMore={() => {
                setTab('style')
                panelScrollRef.current?.scrollTo({ top: 0 })
                document.getElementById('panel-tab-style')?.focus()
              }}
            />
          )}
        </section>
      </main>

      {fullscreen && <FullscreenPreview doc={doc} onClose={closeFullscreen} />}
      <AiBridge />

      {toast && (
        <div className="app-toast" role="status">
          {toast}
        </div>
      )}

      <ConfirmDialog />
    </div>
  )
}

export default App
