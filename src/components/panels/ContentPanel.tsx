import {
  Check,
  ChevronDown,
  ChevronUp,
  GripVertical,
  ImageIcon,
  Plus,
  SlidersHorizontal,
  Trash2,
  Type,
  X,
} from 'lucide-react'
import { useState, type DragEvent } from 'react'
import { ICON_MAP, getIconSrc } from '../../data/icons'
import { CONTENT_KINDS } from '../../data/contentKinds'
import { isSiteCategory } from '../../lib/category'
import { processCoverFile } from '../../lib/icon'
import { usePosterStore } from '../../store/posterStore'
import { useUiStore } from '../../store/uiStore'
import { IconPicker, type IconPick } from '../IconPicker'
import { SectionTitle } from '../ui'
import { BatchImport } from './BatchImport'
import { ContentTypes } from './ContentTypes'

type PickerState =
  | { mode: 'add'; categoryId: string }
  | {
      mode: 'replace'
      categoryId: string
      appId: string
      name: string
      libraryId: string | null
      canReset: boolean
    }
  | null

type DragState = { categoryId: string; appId: string }
type DropState = { categoryId: string; appId: string | null }

function TagEditor({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const joined = tags.join('、')
  const [value, setValue] = useState(joined)
  const [snapshot, setSnapshot] = useState(joined)

  // 外部改了标签（撤销、切换条目）时同步输入框。
  // 用「渲染期对比上一份值」而不是 useEffect，避免多一次渲染与光标跳动。
  if (joined !== snapshot) {
    setSnapshot(joined)
    setValue(joined)
  }

  const commit = () => {
    const next = value
      .split(/[,，、\s]+/)
      .map((tag) => tag.trim().replace(/^#/, ''))
      .filter(Boolean)
      .slice(0, 3)
    const unique = Array.from(new Set(next))
    onChange(unique)
    setValue(unique.join('、'))
  }

  return (
    <div className="tag-editor">
      <div className="field-label">
        <span>标签</span>
        <strong>最多 3 个</strong>
      </div>
      {tags.length > 0 && (
        <div className="tag-chips">
          {tags.map((tag) => (
            <span className="tag-chip" key={tag}>
              #{tag}
              <button
                type="button"
                onClick={() => onChange(tags.filter((item) => item !== tag))}
                aria-label={`移除标签 ${tag}`}
              >
                <X size={9} />
              </button>
            </span>
          ))}
        </div>
      )}
      <input
        className="text-input"
        value={value}
        placeholder="用逗号分隔，例如：效率、写作"
        onChange={(event) => setValue(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            commit()
          }
        }}
      />
    </div>
  )
}

export function ContentPanel() {
  const doc = usePosterStore((state) => state.doc)
  const renameCategory = usePosterStore((state) => state.renameCategory)
  const addCategory = usePosterStore((state) => state.addCategory)
  const removeCategory = usePosterStore((state) => state.removeCategory)
  const moveCategory = usePosterStore((state) => state.moveCategory)
  const addApp = usePosterStore((state) => state.addApp)
  const renameApp = usePosterStore((state) => state.renameApp)
  const removeApp = usePosterStore((state) => state.removeApp)
  const setAppIcon = usePosterStore((state) => state.setAppIcon)
  const updateAppMeta = usePosterStore((state) => state.updateAppMeta)
  const moveApp = usePosterStore((state) => state.moveApp)
  const moveAppTo = usePosterStore((state) => state.moveAppTo)
  const moveAppToCategory = usePosterStore((state) => state.moveAppToCategory)
  const setField = usePosterStore((state) => state.setField)
  const showToast = useUiStore((state) => state.showToast)
  const askConfirm = useUiStore((state) => state.askConfirm)
  const [picker, setPicker] = useState<PickerState>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [drop, setDrop] = useState<DropState | null>(null)
  // 文案跟着内容类型走：分类 / 分档、软件 / 条目、备注 / 一句话理由
  const spec = CONTENT_KINDS[doc.kind]
  const entryLabel = spec.entryLabel
  const sectionLabel = spec.sectionLabel

  const setFooterField = (key: 'note' | 'credit' | 'promo' | 'promoName', value: string) =>
    setField('footer', { ...doc.footer, [key]: value }, `footer-${key}`)

  const handlePick = (icon: IconPick, name?: string) => {
    if (!picker) return
    if (picker.mode === 'add') {
      const fallbackName = icon.libraryId
        ? (ICON_MAP.get(icon.libraryId)?.label ?? `新${entryLabel}`)
        : `新${entryLabel}`
      addApp(picker.categoryId, {
        name: name?.trim() || fallbackName,
        libraryId: icon.libraryId,
        iconSrc: icon.iconSrc,
      })
      showToast(`已添加${entryLabel}`)
    } else {
      setAppIcon(picker.categoryId, picker.appId, icon)
      showToast(spec.showCover ? '封面已更新' : '图标已更新')
    }
  }

  const handleResetIcon = () => {
    if (!picker || picker.mode !== 'replace') return
    setAppIcon(picker.categoryId, picker.appId, { libraryId: picker.libraryId, iconSrc: null })
    showToast('已恢复内置图标')
  }

  const clearDrag = () => {
    setDrag(null)
    setDrop(null)
  }

  const handleRowDrop = (event: DragEvent, categoryId: string, appId: string) => {
    event.preventDefault()
    event.stopPropagation()
    if (!drag) return
    const target = doc.categories.find((category) => category.id === categoryId)
    const targetIndex = target?.apps.findIndex((app) => app.id === appId) ?? 0
    moveAppTo(drag.categoryId, drag.appId, categoryId, targetIndex)
    clearDrag()
    showToast('排序已更新')
  }

  return (
    <>
      <div className="panel-section quick-editor">
        <label className="field mb-0">
          <span className="field-label">
            <span>{spec.name} · 主标题</span>
            <strong>{doc.title.length}/60</strong>
          </span>
          <input
            className="text-input"
            value={doc.title}
            maxLength={60}
            onChange={(event) => setField('title', event.target.value, 'title')}
          />
        </label>
        <div className="quick-actions">
          {doc.categories.length > 0 && (
            <button
              type="button"
              className="btn"
              onClick={() => setPicker({ mode: 'add', categoryId: doc.categories[0].id })}
            >
              <Plus size={14} />
              添加{entryLabel}
            </button>
          )}
          <BatchImport />
        </div>
      </div>
      <details className="type-switch">
        <summary>切换内容类型或载入示例</summary>
        <ContentTypes />
      </details>
      <details className="more-fields">
        <summary>年份与页脚署名</summary>
        <div className="panel-section">
          <label className="field mb-0">
            <span className="field-label">
              <span>年份</span>
              <strong>模板装饰文案会跟随它</strong>
            </span>
            <input
              className="text-input"
              type="number"
              min={1970}
              max={2999}
              value={doc.year}
              onChange={(event) => {
                const next = Number(event.target.value)
                if (Number.isFinite(next) && next >= 1970 && next <= 2999) setField('year', next, 'year')
              }}
            />
          </label>
        </div>

        <div className="panel-section">
          <SectionTitle icon={<Type size={13} />}>页脚署名</SectionTitle>
          <p className="panel-note">留空则该项不显示，方便把模板交给别人复用。</p>
          <label className="field">
            <span className="field-label">
              <span>左下角注释</span>
              <strong>{doc.footer.note.length}/80</strong>
            </span>
            <input
              className="text-input"
              value={doc.footer.note}
              maxLength={80}
              placeholder="例如：* 未注明来源的默认去搜索"
              onChange={(event) => setFooterField('note', event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">
              <span>整理人</span>
              <strong>{doc.footer.credit.length}/40</strong>
            </span>
            <input
              className="text-input"
              value={doc.footer.credit}
              maxLength={40}
              placeholder="例如：整理人：你的名字"
              onChange={(event) => setFooterField('credit', event.target.value)}
            />
          </label>
          <label className="field mb-0">
            <span className="field-label">
              <span>关注引导</span>
              <strong>{doc.footer.promoName.length}/40</strong>
            </span>
            <input
              className="text-input mb-2"
              value={doc.footer.promo}
              maxLength={40}
              placeholder="例如：欢迎关注我的公众号"
              onChange={(event) => setFooterField('promo', event.target.value)}
            />
            <input
              className="text-input"
              value={doc.footer.promoName}
              maxLength={40}
              placeholder="例如：MaoMaoTech"
              onChange={(event) => setFooterField('promoName', event.target.value)}
            />
          </label>
        </div>
      </details>

      <div className="panel-section">
        <SectionTitle icon={<ImageIcon size={13} />}>
          {sectionLabel}与{entryLabel}
        </SectionTitle>
        <p className="panel-note">
          一行对应一个{sectionLabel}。拖动{entryLabel}左侧的手柄可以排序或跨{sectionLabel}拖动；也可以增删
          {sectionLabel}、改名、换图标。
        </p>

        <div className="cat-list">
          {doc.categories.map((category, catIndex) => (
            <section className="cat-editor" key={category.id}>
              <div className="cat-editor-head">
                <span className="cat-index">{String(catIndex + 1).padStart(2, '0')}</span>
                <input
                  className="text-input cat-name-input"
                  value={category.name}
                  maxLength={20}
                  placeholder={`${sectionLabel}名称`}
                  onChange={(event) => renameCategory(category.id, event.target.value)}
                  aria-label={`${sectionLabel} ${catIndex + 1} 名称`}
                />
                <div className="row-tools">
                  <button
                    className="icon-btn"
                    type="button"
                    onClick={() => moveCategory(category.id, -1)}
                    disabled={catIndex === 0}
                    title="分类上移"
                    aria-label="分类上移"
                  >
                    <ChevronUp size={14} />
                  </button>
                  <button
                    className="icon-btn"
                    type="button"
                    onClick={() => moveCategory(category.id, 1)}
                    disabled={catIndex === doc.categories.length - 1}
                    title="分类下移"
                    aria-label="分类下移"
                  >
                    <ChevronDown size={14} />
                  </button>
                  <button
                    className="icon-btn danger"
                    type="button"
                    onClick={async () => {
                      const name = category.name || '未命名'
                      const count = category.apps.length
                      const confirmed =
                        !count ||
                        (await askConfirm({
                          title: `删除${sectionLabel}「${name}」？`,
                          message: `该${sectionLabel}下的 ${count} 个${entryLabel}会一起删除，可以用 Ctrl / Cmd + Z 撤销。`,
                          confirmLabel: `删除${sectionLabel}`,
                          tone: 'danger',
                        }))
                      if (confirmed) {
                        removeCategory(category.id)
                        showToast(`${sectionLabel}已删除`)
                      }
                    }}
                    disabled={doc.categories.length <= 1}
                    title={
                      doc.categories.length <= 1 ? `至少保留一个${sectionLabel}` : `删除${sectionLabel}`
                    }
                    aria-label={`删除${sectionLabel}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <div
                className={`app-list ${
                  drop?.categoryId === category.id && drop.appId === null ? 'drop-end' : ''
                }`}
                onDragOver={(event) => {
                  if (!drag) return
                  event.preventDefault()
                  setDrop({ categoryId: category.id, appId: null })
                  event.dataTransfer.dropEffect = 'move'
                }}
                onDrop={(event) => {
                  if (!drag) return
                  event.preventDefault()
                  moveAppTo(drag.categoryId, drag.appId, category.id, category.apps.length)
                  clearDrag()
                  showToast(`已移动到${sectionLabel}末尾`)
                }}
              >
                {category.apps.map((app, appIndex) => (
                  <div key={app.id}>
                    <div
                      className={`app-row ${drag?.appId === app.id ? 'dragging' : ''} ${
                        drop?.categoryId === category.id && drop.appId === app.id ? 'drop-before' : ''
                      }`}
                      onDragOver={(event) => {
                        if (!drag || (drag.categoryId === category.id && drag.appId === app.id)) return
                        event.preventDefault()
                        event.stopPropagation()
                        setDrop({ categoryId: category.id, appId: app.id })
                        event.dataTransfer.dropEffect = 'move'
                      }}
                      onDrop={(event) => handleRowDrop(event, category.id, app.id)}
                    >
                      <span
                        className="drag-handle"
                        draggable
                        onDragStart={(event) => {
                          setDrag({ categoryId: category.id, appId: app.id })
                          event.dataTransfer.effectAllowed = 'move'
                          event.dataTransfer.setData('text/plain', app.id)
                        }}
                        onDragEnd={clearDrag}
                        title="拖拽排序"
                        aria-hidden="true"
                      >
                        <GripVertical size={12} />
                      </span>

                      {spec.showChecklist && (
                        <button
                          className={`app-check ${app.done ? 'on' : ''}`}
                          type="button"
                          aria-pressed={app.done === true}
                          aria-label={app.done ? `取消完成 ${app.name}` : `标记完成 ${app.name}`}
                          title={app.done ? '取消完成' : '标记完成'}
                          onClick={() =>
                            updateAppMeta(category.id, app.id, { done: !app.done }, `done-${app.id}`)
                          }
                        >
                          {app.done && <Check size={11} />}
                        </button>
                      )}

                      {!spec.showChecklist && (
                        <button
                          className="app-thumb"
                          type="button"
                          onClick={() =>
                            setPicker({
                              mode: 'replace',
                              categoryId: category.id,
                              appId: app.id,
                              name: app.name,
                              libraryId: app.libraryId,
                              canReset: Boolean(app.iconSrc && app.libraryId),
                            })
                          }
                          title={spec.showCover ? '替换封面' : '替换图标'}
                          aria-label={`替换 ${app.name} 的${spec.showCover ? '封面' : '图标'}`}
                        >
                          {getIconSrc(app) ? (
                            <img src={getIconSrc(app) ?? ''} alt="" />
                          ) : (
                            <span>{(app.name || '?').slice(0, 1)}</span>
                          )}
                        </button>
                      )}

                      <input
                        className="text-input app-name-input"
                        data-edit-id={app.id}
                        value={app.name}
                        maxLength={30}
                        onChange={(event) => renameApp(category.id, app.id, event.target.value)}
                        aria-label={`${entryLabel}名称`}
                      />

                      <div className="row-tools">
                        <button
                          className="icon-btn"
                          type="button"
                          onClick={() => moveApp(category.id, app.id, -1)}
                          disabled={appIndex === 0}
                          title="上移"
                          aria-label="上移"
                        >
                          <ChevronUp size={13} />
                        </button>
                        <button
                          className="icon-btn"
                          type="button"
                          onClick={() => moveApp(category.id, app.id, 1)}
                          disabled={appIndex === category.apps.length - 1}
                          title="下移"
                          aria-label="下移"
                        >
                          <ChevronDown size={13} />
                        </button>
                        <button
                          className={`icon-btn ${expandedId === app.id ? 'active' : ''}`}
                          type="button"
                          onClick={() => setExpandedId(expandedId === app.id ? null : app.id)}
                          title="评分、备注与标签"
                          aria-label="编辑详情"
                        >
                          <SlidersHorizontal size={12} />
                        </button>
                        <button
                          className="icon-btn danger"
                          type="button"
                          onClick={() => {
                            removeApp(category.id, app.id)
                            showToast(`已删除${entryLabel}，可撤销`)
                          }}
                          title={`删除${entryLabel}`}
                          aria-label={`删除${entryLabel}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>

                    {expandedId === app.id && (
                      <div className="app-details">
                        {spec.showRating && (
                          <div className="detail-top">
                            <span className="detail-label">评分</span>
                            <div className="star-row">
                              {[1, 2, 3, 4, 5].map((score) => (
                                <button
                                  key={score}
                                  type="button"
                                  className={score <= app.rating ? 'on' : ''}
                                  onClick={() =>
                                    updateAppMeta(
                                      category.id,
                                      app.id,
                                      { rating: app.rating === score ? 0 : score },
                                      `rating-${app.id}`,
                                    )
                                  }
                                  aria-label={`评分 ${score} 星`}
                                >
                                  ★
                                </button>
                              ))}
                              <span className="rating-value">
                                {app.rating ? `${app.rating}/5` : '未评分'}
                              </span>
                            </div>
                          </div>
                        )}

                        {spec.showSubtitle && (
                          <label className="field mb-0">
                            <span className="field-label">
                              <span>{spec.subtitleLabel}</span>
                              <strong>{app.subtitle?.length ?? 0}/30</strong>
                            </span>
                            <input
                              className="text-input"
                              maxLength={30}
                              value={app.subtitle ?? ''}
                              placeholder={`${spec.subtitleLabel}，例如：${
                                spec.id === 'books'
                                  ? '余华'
                                  : spec.id === 'music'
                                    ? '周杰伦'
                                    : '克里斯托弗·诺兰'
                              }`}
                              onChange={(event) =>
                                updateAppMeta(
                                  category.id,
                                  app.id,
                                  { subtitle: event.target.value },
                                  `subtitle-${app.id}`,
                                )
                              }
                            />
                          </label>
                        )}

                        {spec.showCover && app.iconSrc && (
                          <div className="cover-focus">
                            <div className="field-label">
                              <span>封面焦点</span>
                              <strong>裁切位置会跟着变</strong>
                            </div>
                            <label className="focus-row">
                              <span>水平</span>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={app.focusX ?? 50}
                                onChange={(event) =>
                                  updateAppMeta(
                                    category.id,
                                    app.id,
                                    { focusX: Number(event.target.value) },
                                    `focus-x-${app.id}`,
                                  )
                                }
                              />
                              <b>{app.focusX ?? 50}%</b>
                            </label>
                            <label className="focus-row">
                              <span>垂直</span>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={app.focusY ?? 50}
                                onChange={(event) =>
                                  updateAppMeta(
                                    category.id,
                                    app.id,
                                    { focusY: Number(event.target.value) },
                                    `focus-y-${app.id}`,
                                  )
                                }
                              />
                              <b>{app.focusY ?? 50}%</b>
                            </label>
                            <button
                              className="btn btn-sm mt-2"
                              type="button"
                              onClick={() => {
                                setAppIcon(category.id, app.id, { libraryId: null, iconSrc: null })
                                showToast('已移除封面，改用渐变占位')
                              }}
                            >
                              移除封面
                            </button>
                          </div>
                        )}

                        <label className="field mb-0">
                          <span className="field-label">
                            <span>
                              {spec.showSiteUrl && isSiteCategory(category) ? '网址' : spec.noteLabel}
                            </span>
                            <strong>
                              {app.note.length}/{spec.noteMax}
                            </strong>
                          </span>
                          <textarea
                            className="text-input detail-note"
                            rows={2}
                            maxLength={spec.noteMax}
                            value={app.note}
                            placeholder={
                              spec.showSiteUrl && isSiteCategory(category)
                                ? '例如：www.reddit.com'
                                : spec.notePlaceholder
                            }
                            onChange={(event) =>
                              updateAppMeta(
                                category.id,
                                app.id,
                                { note: event.target.value },
                                `note-${app.id}`,
                              )
                            }
                          />
                        </label>

                        <TagEditor
                          tags={app.tags}
                          onChange={(tags) =>
                            updateAppMeta(category.id, app.id, { tags }, `tags-${app.id}`)
                          }
                        />

                        <label className="field mb-0">
                          <span className="field-label">
                            <span>移动到{sectionLabel}</span>
                          </span>
                          <select
                            className="text-input detail-select"
                            value={category.id}
                            onChange={(event) => {
                              moveAppToCategory(category.id, app.id, event.target.value)
                              showToast(`已移动到其他${sectionLabel}`)
                            }}
                          >
                            {doc.categories.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name || `未命名${sectionLabel}`}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    )}
                  </div>
                ))}

                {!category.apps.length && (
                  <p className="app-empty">
                    这个{sectionLabel}还没有{entryLabel}
                  </p>
                )}
              </div>

              <button
                className="btn cat-add-app"
                type="button"
                onClick={() => setPicker({ mode: 'add', categoryId: category.id })}
              >
                <Plus size={13} />
                添加{entryLabel}
              </button>
            </section>
          ))}
        </div>

        <button className="btn mt-3 w-full" type="button" onClick={addCategory}>
          <Plus size={13} />
          添加{sectionLabel}
        </button>
        <p className="panel-note mt-2">
          共 {doc.categories.length} 个{sectionLabel} /{' '}
          {doc.categories.reduce((total, category) => total + category.apps.length, 0)} 个{entryLabel}
          {doc.categories.length > 6 && '，内容较多，导出前建议检查是否超出画布'}
        </p>
      </div>

      {picker && (
        <IconPicker
          open
          mode={picker.mode}
          title={
            picker.mode === 'replace'
              ? `替换「${picker.name}」的${spec.showCover ? '封面' : '图标'}`
              : `添加${entryLabel}`
          }
          assetLabel={spec.showCover ? '封面' : '图标'}
          assetKind={spec.showCover ? 'cover' : 'icon'}
          processFile={spec.showCover ? processCoverFile : undefined}
          currentLibraryId={picker.mode === 'replace' ? picker.libraryId : null}
          canReset={picker.mode === 'replace' && picker.canReset}
          onClose={() => setPicker(null)}
          onPick={handlePick}
          onReset={handleResetIcon}
        />
      )}
    </>
  )
}
