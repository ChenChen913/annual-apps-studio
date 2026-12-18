import {
  Archive,
  Download,
  FileJson,
  FileText,
  FolderOpen,
  Loader2,
  Printer,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react'
import {
  commitStorage,
  DOCUMENT,
  DRAFTS,
  readRecovery,
  saveRecovery,
  type RestorePoint,
} from '../../lib/storage'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { EXPORT_PRESETS } from '../../data/presets'
import { CONTENT_KINDS } from '../../data/contentKinds'
import { getCanvas } from '../../data/ratios'
import { downloadProjectFile, readProjectFile, sanitizeDoc } from '../../lib/project'
import { assertProjectFileSize } from '../../lib/limits'
import type { Draft } from '../../lib/drafts'
import { downloadMarkdown, downloadPlainText } from '../../lib/markdown'
import { preflight } from '../../lib/preflight'
import { printPoster } from '../../lib/print'
import { useDraftsStore } from '../../store/draftsStore'
import { usePosterStore } from '../../store/posterStore'
import { useUiStore } from '../../store/uiStore'
import { SectionTitle } from '../ui'

function formatDraftTime(timestamp: number) {
  return new Date(timestamp).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** 旧草稿可能缺 kind/categories；面板只做安全展示，载入时仍走 importDoc 校验。 */
function draftMeta(draft: Draft) {
  const kind = draft.doc?.kind
  const spec = kind ? CONTENT_KINDS[kind] : undefined
  const categories = Array.isArray(draft.doc?.categories) ? draft.doc.categories : []
  const count = categories.reduce(
    (total, category) => total + (Array.isArray(category.apps) ? category.apps.length : 0),
    0,
  )
  return { spec, count }
}

export function ProjectPanel() {
  const doc = usePosterStore((state) => state.doc)
  const importDoc = usePosterStore((state) => state.importDoc)
  const resetAll = usePosterStore((state) => state.resetAll)
  const applyExportPreset = usePosterStore((state) => state.applyExportPreset)
  const drafts = useDraftsStore((state) => state.drafts)
  const saveDraft = useDraftsStore((state) => state.saveDraft)
  const removeDraft = useDraftsStore((state) => state.removeDraft)
  const removeAllDrafts = useDraftsStore((state) => state.removeAllDrafts)
  const showToast = useUiStore((state) => state.showToast)
  const askConfirm = useUiStore((state) => state.askConfirm)
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [savingDraft, setSavingDraft] = useState(false)
  const [draftName, setDraftName] = useState('')

  const appCount = doc.categories.reduce((total, category) => total + category.apps.length, 0)
  const kindSpec = CONTENT_KINDS[doc.kind]
  const canvas = getCanvas(doc.ratio)
  const activePreset = EXPORT_PRESETS.find(
    (preset) =>
      preset.ratio === doc.ratio && preset.scale === doc.exportScale && preset.format === doc.exportFormat,
  )

  const handleExport = () => {
    try {
      downloadProjectFile(doc)
    } catch (error) {
      console.error(error)
      showToast(error instanceof Error ? error.message : '项目文件导出失败')
    }
  }

  const [point, setPoint] = useState<RestorePoint>()
  const submitting = useRef(false)
  useEffect(() => {
    let active = true
    void readRecovery()
      .then((value) => {
        if (active && value?.doc) setPoint(value)
      })
      .catch(() => showToast('恢复点读取失败'))
    return () => {
      active = false
    }
  }, [showToast])

  const replace = async (next: typeof doc, source: string) => {
    try {
      const valid = sanitizeDoc(next)
      if (usePosterStore.getState().doc !== doc) return showToast('海报已经变化，请重新确认')
      const backup = await saveRecovery(doc, source)
      setPoint(backup)
      if (usePosterStore.getState().doc !== doc) return showToast('海报已经变化，已取消替换')
      if (importDoc(valid)) {
        const saved = await commitStorage(DOCUMENT)
        showToast(
          saved
            ? source + '完成，可撤销或从项目面板恢复'
            : '已载入当前画布，尚未保存。请重试写入或下载本地副本',
        )
      }
    } catch {
      showToast('文档异常或恢复点写入失败，已保留当前海报，请导出备份')
    }
  }

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      assertProjectFileSize(file.size)
      const next = await readProjectFile(file)
      if (
        await askConfirm({
          title: '导入项目文件？',
          message:
            '将替换当前海报并更新恢复点。可按 Ctrl / Cmd + Z 撤销，刷新后仍可从项目面板恢复上一次替换前的内容。',
          confirmLabel: '导入并覆盖',
        })
      )
        await replace(next, '项目导入')
    } catch (error) {
      showToast(error instanceof Error ? error.message : '项目文件读取失败')
    } finally {
      setBusy(false)
    }
  }

  const submitDraft = async () => {
    if (submitting.current) return
    submitting.current = true
    try {
      const name = draftName.trim() || doc.title.trim() || '未命名草稿'
      const previous =
        drafts.find((d) => d.name === name) ?? (drafts.length >= 20 ? drafts.at(-1) : undefined)
      if (
        previous &&
        !(await askConfirm({
          title: '替换已有草稿？',
          message: '保存后将替换「' + previous.name + '」。',
          confirmLabel: '确认保存',
        }))
      )
        return
      const draft = saveDraft(name, doc)
      if (!(await commitStorage(DRAFTS))) return showToast('草稿未保存，请重试或导出备份')
      showToast('已保存草稿「' + draft.name + '」')
      setSavingDraft(false)
    } finally {
      submitting.current = false
    }
  }

  return (
    <>
      <div className="panel-section">
        <SectionTitle icon={<Save size={13} />}>项目</SectionTitle>
        <div className="project-stats">
          <div>
            <strong>{doc.categories.length}</strong>
            <span>{kindSpec.sectionLabel}</span>
          </div>
          <div>
            <strong>{appCount}</strong>
            <span>{kindSpec.entryLabel}</span>
          </div>
          <div>
            <strong>{doc.ratio}</strong>
            <span>画幅</span>
          </div>
        </div>
        <p className="panel-note">
          内容保存在本机浏览器，清理网站数据会丢失存档。请定期导出含图片的项目文件。
        </p>
        <div className="mt-3 flex flex-col gap-2">
          <button className="btn w-full" type="button" onClick={handleExport}>
            <FileJson size={14} />
            导出项目文件
          </button>
          {point && (
            <button
              className="btn"
              type="button"
              onClick={async () => {
                if (
                  await askConfirm({
                    title: '恢复上次替换前的海报？',
                    message: point.doc.title,
                    confirmLabel: '恢复海报',
                  })
                )
                  await replace(point.doc, '恢复')
              }}
            >
              恢复{point.source}前的海报 · {formatDraftTime(point.time)}
            </button>
          )}
          <button
            className="btn w-full"
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            {busy ? <Loader2 className="animate-spin" size={14} /> : <FolderOpen size={14} />}
            {busy ? '导入中…' : '导入项目文件'}
          </button>
        </div>
        <p className="panel-note mt-2">
          项目文件是单个 <code>.yearapps</code> 文件（JSON
          格式），包含全部文字、排版、背景和上传的图片，换设备也能继续编辑。
        </p>
      </div>

      <div className="panel-section">
        <SectionTitle icon={<FileText size={13} />}>文字与打印</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          <button
            className="btn"
            type="button"
            onClick={() => {
              downloadMarkdown(doc)
              showToast('Markdown 已开始下载')
            }}
          >
            <Download size={13} />
            Markdown
          </button>
          <button
            className="btn"
            type="button"
            onClick={() => {
              downloadPlainText(doc)
              showToast('纯文本已开始下载')
            }}
          >
            <Download size={13} />
            纯文本
          </button>
        </div>
        <button
          className="btn mt-2 w-full"
          type="button"
          onClick={async () => {
            const node = document.querySelector<HTMLElement>('.preview-frame .poster')
            if (!node) {
              showToast('画布还没准备好，稍等一下再试')
              return
            }
            try {
              if (await preflight(node, doc)) await printPoster(node, doc)
            } catch (error) {
              console.error(error)
              showToast(error instanceof Error ? error.message : '打印窗口打开失败')
            }
          }}
        >
          <Printer size={13} />
          {doc.templateId === 'receipt' ? '打印（80mm 纸卷）' : '打印 / 另存 PDF（A4）'}
        </button>
        <p className="panel-note mt-2">
          Markdown 会保留清单的勾选状态（<code>- [x]</code>），空字段整列省略；图片默认不写入。
        </p>
      </div>

      <div className="panel-section">
        <SectionTitle icon={<Archive size={13} />}>草稿箱</SectionTitle>
        <div className="flex items-center justify-between gap-2">
          <span className="panel-note">{drafts.length} / 20 份，同名草稿会覆盖</span>
          <button
            className="chip"
            type="button"
            onClick={() => {
              setDraftName(doc.title)
              setSavingDraft((value) => !value)
            }}
          >
            {savingDraft ? '取消' : '保存当前'}
          </button>
        </div>

        {savingDraft && (
          <div className="draft-save">
            <input
              className="text-input"
              value={draftName}
              maxLength={30}
              placeholder="草稿名称"
              onChange={(event) => setDraftName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  if (!event.nativeEvent.isComposing) void submitDraft()
                }
              }}
              autoFocus
            />
            <button
              className="btn btn-primary px-3 text-[11px]"
              type="button"
              onClick={() => void submitDraft()}
            >
              保存
            </button>
          </div>
        )}

        <div className="draft-list">
          {drafts.map((draft) => {
            const { spec, count } = draftMeta(draft)
            return (
              <div className="draft-row" key={draft.id}>
                <div className="draft-info">
                  <b>{draft.name || '未命名草稿'}</b>
                  <small>
                    {formatDraftTime(draft.savedAt)} · {spec ? spec.name : '数据异常'} · {count} 个
                    {spec ? spec.entryLabel : '条目'}
                  </small>
                </div>
                <div className="draft-actions">
                  <button
                    className="draft-load"
                    type="button"
                    onClick={async () => {
                      const confirmed = await askConfirm({
                        title: `载入草稿「${draft.name || '未命名草稿'}」？`,
                        message: '当前编辑内容会被这份草稿替换。',
                        confirmLabel: '载入草稿',
                      })
                      if (!confirmed) return
                      await replace(draft.doc, '草稿载入')
                    }}
                  >
                    载入
                  </button>
                  <button
                    className="icon-btn danger"
                    type="button"
                    onClick={async () => {
                      const confirmed = await askConfirm({
                        title: `删除草稿「${draft.name || '未命名草稿'}」？`,
                        message: '删除后无法恢复，当前海报不受影响。',
                        confirmLabel: '删除草稿',
                        tone: 'danger',
                      })
                      if (!confirmed) return
                      removeDraft(draft.id)
                      showToast((await commitStorage(DRAFTS)) ? '草稿已删除' : '删除未保存')
                    }}
                    aria-label={`删除草稿 ${draft.name || '未命名草稿'}`}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            )
          })}
          {!drafts.length && (
            <p className="draft-empty">还没有草稿。保存当前海报后，可以随时切回这一版。</p>
          )}
        </div>

        {drafts.length > 0 && (
          <button
            className="btn btn-ghost mt-2 w-full px-0 text-[11px]"
            type="button"
            onClick={async () => {
              const confirmed = await askConfirm({
                title: '清空草稿箱？',
                message: `将删除全部 ${drafts.length} 份草稿，当前海报不受影响。`,
                confirmLabel: '清空草稿箱',
                tone: 'danger',
              })
              if (!confirmed) return
              removeAllDrafts()
              showToast((await commitStorage(DRAFTS)) ? '草稿箱已清空' : '清空未保存')
            }}
          >
            <Trash2 size={12} />
            清空草稿箱
          </button>
        )}
      </div>

      <div className="panel-section">
        <SectionTitle icon={<Download size={13} />}>导出预设</SectionTitle>
        <div className="preset-grid">
          {EXPORT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              className={`preset-card ${activePreset?.id === preset.id ? 'active' : ''}`}
              type="button"
              onClick={() => {
                applyExportPreset(preset.ratio, preset.scale, preset.format)
                showToast(`已应用「${preset.name}」预设`)
              }}
            >
              <b>{preset.name}</b>
              <small>{preset.hint}</small>
            </button>
          ))}
        </div>
        <p className="panel-note mt-2">
          应用预设会同时切换画幅、倍率和格式，并按画幅重新排版。当前 {doc.ratio}，1× 导出 {canvas.width}×
          {canvas.height}。
        </p>
      </div>

      <div className="panel-section">
        <SectionTitle icon={<RotateCcw size={13} />}>重置</SectionTitle>
        <button
          className="btn btn-danger w-full"
          type="button"
          onClick={async () => {
            const confirmed = await askConfirm({
              title: '恢复默认海报？',
              message: '当前标题、分类、图标、背景和排版都会被清空，草稿箱不受影响，可撤销。',
              confirmLabel: '恢复默认',
              tone: 'danger',
            })
            if (!confirmed) return
            resetAll()
            showToast('已恢复默认海报')
          }}
        >
          <RotateCcw size={14} />
          恢复默认海报
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".yearapps,application/json,application/octet-stream"
        className="hidden"
        onChange={handleImport}
      />
    </>
  )
}
