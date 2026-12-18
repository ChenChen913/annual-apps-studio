import { Check, LayoutGrid, Palette, RotateCcw, Star, Type } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { THEMES, getTemplate, resolveTemplateLayout } from '../../data/templates'
import { CONTENT_KINDS } from '../../data/contentKinds'
import { getBackground } from '../../data/backgrounds'
import { getCanvas } from '../../data/ratios'
import {
  ALL_FONT_PAIRING_IDS,
  defaultFontPairing,
  CJK_FONT_OPTIONS,
  FONT_PAIRINGS,
  LATIN_FONT_OPTIONS,
  fontPairingScope,
  fontRoleStack,
  getPosterFonts,
  sanitizeFontPairing,
} from '../../data/fonts'
import { pickInk } from '../../lib/contrast'
import { computeFit, sliderBounds } from '../../lib/layout'
import { templateCompatibility } from '../../lib/templateCompatibility'
import { usePosterStore } from '../../store/posterStore'
import { usePrefsStore } from '../../store/prefsStore'
import { useUiStore } from '../../store/uiStore'
import type { ContentKind, FontCjkId, FontLatinChoice, PosterDoc, TemplateId } from '../../types'
import { Poster } from '../Poster'
import { useBackgroundSelection } from './useBackgroundSelection'
import { RangeField, SectionTitle } from '../ui'

/** 风格卡片缩略图的逻辑宽度（画布 1600 宽按此宽度等比缩放） */
const THUMB_WIDTH = 160

const COLOR_PRESETS = [
  { name: '纯白', value: '#ffffff' },
  { name: '暖白', value: '#f4efe2' },
  { name: '墨黑', value: '#232a25' },
  { name: '薄荷', value: '#c9fff3' },
]

/** 用非专用风格渲染时，具体会丢什么——写清楚，用户才不会当成 bug。 */
const DEGRADE_HINT: Partial<Record<ContentKind, string>> = {
  creators: '头像按图标网格重排，网址不再单列',
  list: '条目排成图标网格，勾选框与完成进度不再显示',
  films: '2:3 封面裁成方形图标',
  books: '书脊摊平成方形图标',
  music: '专辑封面裁成方形图标',
}

/**
 * 风格卡片缩略图（SPEC §3.6）。
 *
 * 用当前文档的真数据渲染一份只读 `Poster`，按 160px 宽等比缩放、顶部裁切，
 * 让用户在点之前就看到「我的海报换成这套风格长什么样」。
 * 懒渲染 + 并发上限 + 失败回落：IO 不可用或未进入视口时保留旧的 Aa 占位；
 * 同一时刻最多挂载 4 个 `Poster`；渲染失败（模板在当前数据下崩了）回落到 Aa 占位。
 */

/** 缩略图并发上限：17 张卡同时渲染会把面板卡住，所以排队放行。 */
const THUMB_CONCURRENCY = 4
const thumbWaiters: Array<() => void> = []
let activeThumbs = 0

function requestThumbSlot(): Promise<void> {
  if (activeThumbs < THUMB_CONCURRENCY) {
    activeThumbs += 1
    return Promise.resolve()
  }
  return new Promise<void>((resolve) => thumbWaiters.push(resolve))
}

function releaseThumbSlot() {
  const next = thumbWaiters.shift()
  // 槽位直接转交给下一个等待者，计数不变
  if (next) next()
  else activeThumbs = Math.max(0, activeThumbs - 1)
}

function ThumbPlaceholder() {
  return (
    <span className="template-thumb-placeholder">
      <i className="thumb-title">Aa</i>
      <i className="thumb-line" />
    </span>
  )
}

function TemplateThumb({ doc, templateId }: { doc: PosterDoc; templateId: TemplateId }) {
  const hostRef = useRef<HTMLSpanElement | null>(null)
  const stageRef = useRef<HTMLSpanElement | null>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')
  const [mounted, setMounted] = useState(false)
  const [failed, setFailed] = useState(false)
  const canvas = getCanvas(doc.ratio)
  const [size, setSize] = useState([THUMB_WIDTH, 90])
  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return
    const observer = new ResizeObserver(([entry]) =>
      setSize([entry.contentRect.width, entry.contentRect.height]),
    )
    observer.observe(host)
    return () => observer.disconnect()
  }, [])
  const scale = Math.min(size[0] / canvas.width, size[1] / canvas.height)
  const previewDoc = useMemo(() => {
    if (doc.templateId === templateId) return doc
    const { color, dim, shadow } = getTemplate(templateId).defaults
    return {
      ...doc,
      templateId,
      bg: doc.kind === 'apps' && doc.followTemplateBg ? getTemplate(templateId).recommendBg : doc.bg,
      ...resolveTemplateLayout(templateId, doc.ratio, doc.categories),
      color,
      dim,
      shadow,
      fontPairing: defaultFontPairing(templateId),
      fonts: undefined,
    }
  }, [doc, templateId])

  useEffect(() => {
    const node = hostRef.current
    if (!node) return
    if (typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  // 进入视口后排队拿槽位；挂载并过一帧后归还，避免长期占位导致后面的卡片永远是占位图。
  useEffect(() => {
    if (!visible) return
    let cancelled = false
    let held = false
    let frame = 0
    void requestThumbSlot().then(() => {
      held = true
      if (cancelled) {
        releaseThumbSlot()
        return
      }
      setMounted(true)
      // 两帧之后再放行下一张：限制同一帧里一起布局的 Poster 数量，又不把槽位留到卸载
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          held = false
          releaseThumbSlot()
        })
      })
    })
    return () => {
      cancelled = true
      if (frame) cancelAnimationFrame(frame)
      if (held) releaseThumbSlot()
    }
  }, [visible])

  // `Poster` 自带错误兜底会渲染 `.poster-crash`：缩略图里不要它，换回 Aa 占位。
  // 用 layout effect 在绘制前检查，避免兜底界面闪一帧。
  useLayoutEffect(() => {
    if (!mounted) return
    const node = stageRef.current
    if (!node) return
    setFailed(Boolean(node.querySelector('.poster-crash')))
  }, [mounted, previewDoc])

  return (
    <span className="template-thumb is-live" ref={hostRef} aria-hidden="true">
      {mounted && !failed ? (
        <span
          className="template-thumb-stage"
          ref={stageRef}
          style={{
            transform: `scale(${scale})`,
            left: (size[0] - canvas.width * scale) / 2,
            top: (size[1] - canvas.height * scale) / 2,
            width: canvas.width,
            height: canvas.height,
          }}
        >
          <Poster doc={previewDoc} />
        </span>
      ) : (
        <ThumbPlaceholder />
      )}
    </span>
  )
}

export function ThemePanel() {
  const doc = usePosterStore((state) => state.doc)
  const setField = usePosterStore((state) => state.setField)
  const applyTemplate = usePosterStore((state) => state.applyTemplate)
  const setFontPairing = usePosterStore((state) => state.setFontPairing)
  const setFontField = usePosterStore((state) => state.setFontField)
  const followBackground = usePosterStore((state) => state.followBackground)
  const selectBackground = useBackgroundSelection()
  const showToast = useUiStore((state) => state.showToast)
  const favorites = usePrefsStore((state) => state.favoriteTemplates)
  const toggleFavorite = usePrefsStore((state) => state.toggleFavorite)
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const [onlyFit, setOnlyFit] = useState(false)
  const classic = usePrefsStore((state) => state.classic)
  const toggleClassic = usePrefsStore((state) => state.toggleClassic)
  const current = getTemplate(doc.templateId)
  const isCreators = doc.kind === 'creators'
  const isTier = doc.kind === 'tier'
  const pairingScope = fontPairingScope(doc)
  const activePairing = sanitizeFontPairing(doc.fontPairing, pairingScope)
  const fonts = getPosterFonts(doc)
  const titleStack = fontRoleStack(fonts, 'title')
  const catStack = fontRoleStack(fonts, 'category')
  const isCustomFonts = Boolean(doc.fonts)
  const isWorkLayout = doc.templateId === 'coverWall' || doc.templateId === 'shelf'
  const kindSpec = CONTENT_KINDS[doc.kind]
  const supports = (template: (typeof THEMES)[number]) => kindSpec.recommendedThemes.includes(template.id)
  const fitTemplates = THEMES.filter(supports)
  const showFit = !isTier
  const visibleTemplates = THEMES.filter(
    (template) => (!onlyFavorites || favorites.includes(template.id)) && (!onlyFit || supports(template)),
  )
  const degradeHint = DEGRADE_HINT[doc.kind]
  const degraded =
    showFit && Boolean(degradeHint) && fitTemplates.length > 0 && fitTemplates.length < THEMES.length

  const fit = computeFit(doc)

  const bounds = sliderBounds(doc.ratio)
  const chrome = current.chrome
  // 面板上的对比度提示与画布使用同一份判断（SPEC §3.1）：自定义背景的采样在面板里拿不到，
  // 这里只按内置背景的 light 标记 + dim 估算，画布内仍会用采样值精算。
  const inkDecision = pickInk(doc.color, {
    paper: chrome.paper ? chrome.paperColor : undefined,
    bgLight: getBackground(doc.bg).light,
    dim: doc.dim,
  })

  return (
    <>
      <div className="panel-section">
        <SectionTitle icon={<Palette size={13} />}>风格</SectionTitle>
        <div className="style-filter">
          <span className="panel-note">
            {THEMES.length} 套风格 · 收藏 {favorites.length} 套
            {showFit && fitTemplates.length > 0 && ` · 适配 ${fitTemplates.length} 套`}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {showFit && (onlyFit || (fitTemplates.length > 0 && fitTemplates.length < THEMES.length)) && (
              <button
                className={`chip ${onlyFit ? 'active' : ''}`}
                type="button"
                aria-pressed={onlyFit}
                onClick={() => setOnlyFit((value) => !value)}
              >
                只看适配
              </button>
            )}
            <button
              className={`chip ${onlyFavorites ? 'active' : ''}`}
              type="button"
              aria-pressed={onlyFavorites}
              onClick={() => setOnlyFavorites((value) => !value)}
            >
              <Star size={11} fill={onlyFavorites ? 'currentColor' : 'none'} />
              只看收藏
            </button>
            {!isTier && (
              <button type="button" className="chip" aria-pressed={classic} onClick={toggleClassic}>
                {classic ? '切回新版' : '对照旧版'}
              </button>
            )}
          </div>
        </div>

        {isCreators && doc.templateId !== 'index' && (
          <button type="button" className="btn" onClick={() => applyTemplate('index')}>
            恢复名录版式
          </button>
        )}
        {isTier && (
          <p className="style-lock-note">年度榜单使用专用分档版式。换到其他内容类型后可选择风格。</p>
        )}
        {degraded && !isTier && (
          <p className="style-lock-note">
            当前内容是「{kindSpec.name}」，只有
            {fitTemplates.map((template) => `「${template.name}」`).join(' / ')}
            保留完整版式；其他风格下，{degradeHint}。
          </p>
        )}
        {isCreators && !isTier && (
          <p className="style-lock-note">
            当前内容是「AI
            创作者与信息源」，完整版式是「名录」；其他风格会把内容按图标网格重排，标「需微调」但仍可切换。
          </p>
        )}
        {!isTier && (
          <div className="recommend-row">
            <span>推荐背景</span>
            <button
              className="chip"
              type="button"
              onClick={async () => {
                if (await selectBackground(current.recommendBg))
                  showToast(`已搭配「${current.recommendBgName}」背景`)
              }}
            >
              {current.recommendBgName}
            </button>
            {chrome.recommendedRatio && (
              <span className="recommend-hint">推荐画幅 {chrome.recommendedRatio}</span>
            )}
            {doc.kind === 'apps' && (
              <label className="follow-bg">
                <input
                  type="checkbox"
                  checked={!!doc.followTemplateBg}
                  onChange={(event) => followBackground(event.target.checked)}
                />
                自动搭配
              </label>
            )}
          </div>
        )}
        <div className={`template-grid ${isTier ? 'is-locked' : ''}`}>
          {visibleTemplates.map((template) => {
            const isFavorite = favorites.includes(template.id)
            const compatibility = templateCompatibility(doc.kind, template.id)
            return (
              <div
                key={template.id}
                className={`template-card ${doc.templateId === template.id ? 'active' : ''}`}
                data-template-id={template.id}
              >
                <button
                  type="button"
                  className="template-select"
                  aria-pressed={doc.templateId === template.id}
                  // 缩略图 aria-hidden，读屏只念得到名字和描述；把适配状态并进可访问名称，
                  // 否则「适配 / 需微调」这两个纯视觉标记在无障碍树里是丢失的（SPEC §3.5）。
                  aria-label={`${template.name} 风格${
                    showFit && compatibility.level === 'fallback'
                      ? '，需微调'
                      : showFit
                        ? '，适配当前内容'
                        : ''
                  }`}
                  disabled={isTier}
                  onClick={() => {
                    applyTemplate(template.id)
                    showToast(`已切换到「${template.name}」风格`)
                  }}
                >
                  <TemplateThumb doc={doc} templateId={template.id} />
                  <span className="template-meta">
                    <b>
                      {template.name}
                      <em>{template.english}</em>
                    </b>
                    {showFit && compatibility.level === 'fallback' && (
                      <span className="template-fit is-tuned" title={compatibility.reason}>
                        需微调
                      </span>
                    )}
                    {showFit &&
                      (compatibility.level === 'native' || compatibility.level === 'recommended') && (
                        <span className="template-fit" title={compatibility.reason}>
                          适配
                        </span>
                      )}
                    <small>{template.description}</small>
                  </span>
                </button>
                <button
                  type="button"
                  className={`template-fav ${isFavorite ? 'on' : ''}`}
                  aria-label={isFavorite ? `取消收藏 ${template.name}` : `收藏 ${template.name}`}
                  aria-pressed={isFavorite}
                  onClick={() => toggleFavorite(template.id)}
                >
                  <Star size={11} fill={isFavorite ? 'currentColor' : 'none'} />
                </button>
              </div>
            )
          })}
        </div>
        {!visibleTemplates.length && (
          <p className="panel-note mt-2">
            {onlyFavorites
              ? '还没有收藏的风格，点击卡片右上角的星标即可收藏。'
              : '当前筛选下没有风格，试试关掉「只看适配」。'}
          </p>
        )}
      </div>

      <div className="panel-section">
        <SectionTitle icon={<Type size={13} />}>字体</SectionTitle>
        <p className="panel-note">中文 10 款、英文 / 数字 18 款；标题与分类分开设置。</p>

        <div className="font-preview-pair">
          <div className="font-preview" style={{ fontFamily: titleStack }}>
            <small>标题</small>
            <b>{doc.title || '年度软件'}</b>
            <span>2026 / ABC</span>
          </div>
          <div className="font-preview" style={{ fontFamily: catStack }}>
            <small>分类</small>
            <b>{doc.categories[0]?.name || '效率'}</b>
            <span>2026 / ABC</span>
          </div>
        </div>

        <label className="font-preset-row">
          <span>快速搭配</span>
          <select
            className="font-select"
            value={isCustomFonts ? 'custom' : activePairing}
            onChange={(event) => {
              if (event.target.value === 'custom') return
              setFontPairing(event.target.value as (typeof ALL_FONT_PAIRING_IDS)[number])
            }}
          >
            {isCustomFonts && <option value="custom">自定义（当前）</option>}
            {ALL_FONT_PAIRING_IDS.map((id) => {
              const pairing = FONT_PAIRINGS[id]
              return (
                <option key={id} value={id}>
                  {pairing.name} · {pairing.note}
                </option>
              )
            })}
          </select>
        </label>

        <div className="font-role-grid">
          <div className="font-role">
            <div className="font-role-head">
              <b>标题</b>
              <span style={{ fontFamily: titleStack }}>Aa 2026</span>
            </div>
            <label>
              中文
              <select
                className="font-select"
                value={fonts.titleCjk}
                onChange={(event) => setFontField('titleCjk', event.target.value as FontCjkId)}
              >
                {CJK_FONT_OPTIONS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.name} / {font.english}
                  </option>
                ))}
              </select>
            </label>
            <label>
              英文 / 数字
              <select
                className="font-select"
                value={fonts.titleLatin}
                onChange={(event) => setFontField('titleLatin', event.target.value as FontLatinChoice)}
              >
                <option value="same">跟随中文（同字族西文）</option>
                {LATIN_FONT_OPTIONS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="font-role">
            <div className="font-role-head">
              <b>分类</b>
              <span style={{ fontFamily: catStack }}>Aa 2026</span>
            </div>
            <label>
              中文
              <select
                className="font-select"
                value={fonts.categoryCjk}
                onChange={(event) => setFontField('categoryCjk', event.target.value as FontCjkId)}
              >
                {CJK_FONT_OPTIONS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.name} / {font.english}
                  </option>
                ))}
              </select>
            </label>
            <label>
              英文 / 数字
              <select
                className="font-select"
                value={fonts.categoryLatin}
                onChange={(event) => setFontField('categoryLatin', event.target.value as FontLatinChoice)}
              >
                <option value="same">跟随中文（同字族西文）</option>
                {LATIN_FONT_OPTIONS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      <div className="panel-section">
        <SectionTitle icon={<LayoutGrid size={13} />}>排版</SectionTitle>
        {isTier && (
          <p className="panel-note">榜单会按画幅自动缩放图标并收窄分栏，下面的滑杆在此基础上微调。</p>
        )}
        {!chrome.columnsLocked && (
          <RangeField
            label="每行图标数"
            value={doc.columns}
            min={bounds.columns.min}
            max={bounds.columns.max}
            onChange={(value) => setField('columns', value, 'columns')}
            suffix=" 个"
          />
        )}
        {!(doc.templateId === 'coverWall' || doc.templateId === 'shelf') && (
          <RangeField
            label="图标大小"
            value={doc.iconSize}
            min={bounds.iconSize.min}
            max={bounds.iconSize.max}
            onChange={(value) => setField('iconSize', value, 'iconSize')}
            suffix="px"
          />
        )}
        {chrome.layout === 'absolute' && doc.templateId === 'elegant' && (
          <>
            <RangeField
              label="横向间距"
              value={doc.gapX}
              min={bounds.gapX.min}
              max={bounds.gapX.max}
              onChange={(value) => setField('gapX', value, 'gapX')}
            />
            <RangeField
              label="行间距"
              value={doc.gapY}
              min={bounds.gapY.min}
              max={bounds.gapY.max}
              onChange={(value) => setField('gapY', value, 'gapY')}
            />
            <RangeField
              label="图标起始 X"
              value={doc.startX}
              min={bounds.startX.min}
              max={bounds.startX.max}
              onChange={(value) => setField('startX', value, 'startX')}
            />
            <RangeField
              label="首行 Y"
              value={doc.startY}
              min={bounds.startY.min}
              max={bounds.startY.max}
              onChange={(value) => setField('startY', value, 'startY')}
            />
          </>
        )}
        {!isWorkLayout && (
          <>
            <RangeField
              label="标题字号"
              value={doc.titleSize}
              min={bounds.titleSize.min}
              max={bounds.titleSize.max}
              onChange={(value) => setField('titleSize', value, 'titleSize')}
              suffix="px"
            />
            <RangeField
              label={`${kindSpec.sectionLabel}字号`}
              value={doc.catSize}
              min={bounds.catSize.min}
              max={bounds.catSize.max}
              onChange={(value) => setField('catSize', value, 'catSize')}
              suffix="px"
            />
            <RangeField
              label={`${kindSpec.entryLabel}名字号`}
              value={doc.nameSize}
              min={bounds.nameSize.min}
              max={bounds.nameSize.max}
              onChange={(value) => setField('nameSize', value, 'nameSize')}
              suffix="px"
            />
          </>
        )}

        {fit.overflow && (
          <p className="panel-warning">
            当前内容约 {fit.rows}{' '}
            行，超出这个画幅能容纳的高度，底部会被裁切。可以增加每行图标数、缩小图标，或减少条目。
          </p>
        )}
        {chrome.columnsLocked && (
          <p className="panel-note mt-2">
            该模板按自身版式自动排版，字号、间距与图标开关不适用；封面裁切在「内容」面板调整。
          </p>
        )}
        {!fit.overflow && fit.shrunk && (
          <p className="panel-note">
            内容较多，图标已按可用高度自动缩小到 {fit.iconSize}px；继续增加条目会开始裁切。
          </p>
        )}

        {!isWorkLayout && (
          <>
            <div className="flex flex-wrap gap-2">
              <button
                className={`chip ${doc.names ? 'active' : ''}`}
                type="button"
                onClick={() => setField('names', !doc.names, 'names')}
              >
                {doc.names && <Check size={12} />}
                显示应用名
              </button>
              <button
                className={`chip ${doc.shadow ? 'active' : ''}`}
                type="button"
                onClick={() => setField('shadow', !doc.shadow, 'shadow')}
              >
                {doc.shadow && <Check size={12} />}
                图标投影
              </button>
              <button
                className={`chip ${doc.showMeta ? 'active' : ''}`}
                type="button"
                onClick={() => setField('showMeta', !doc.showMeta, 'showMeta')}
              >
                {doc.showMeta && <Check size={12} />}
                评分与标签
              </button>
              <button
                className={`chip ${doc.iconShape === 'circle' ? 'active' : ''}`}
                type="button"
                onClick={() =>
                  setField('iconShape', doc.iconShape === 'circle' ? 'squircle' : 'circle', 'iconShape')
                }
              >
                {doc.iconShape === 'circle' && <Check size={12} />}
                圆形图标
              </button>
            </div>
            {doc.showMeta && (
              <p className="panel-note mt-2">
                {chrome.supportsMeta
                  ? '评分和首个标签会跟在名称后，备注也会一起展示。'
                  : '评分和首个标签会跟在名称后；当前模板不展示备注文字。'}
              </p>
            )}
          </>
        )}
      </div>

      <div className="panel-section">
        <SectionTitle icon={<Palette size={13} />}>文字颜色</SectionTitle>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {COLOR_PRESETS.map((preset) => (
            <button
              key={preset.value}
              className={`chip ${doc.color.toLowerCase() === preset.value ? 'active' : ''}`}
              type="button"
              onClick={() => setField('color', preset.value, 'color')}
            >
              <span
                className="inline-block h-2.5 w-2.5 rounded-full border border-black/10"
                style={{ background: preset.value }}
              />
              {preset.name}
            </button>
          ))}
          <label className="chip cursor-pointer">
            自定义
            <input
              type="color"
              className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
              value={doc.color}
              onChange={(event) => setField('color', event.target.value, 'color')}
              aria-label="自定义文字颜色"
            />
          </label>
        </div>
        <p className="panel-note">
          你选的颜色会原样保存；渲染时如果与背景对比不足 4.5:1，会自动改用深色或浅色文字。
        </p>
        {inkDecision.flipped && (
          <p className="panel-note">
            当前文字色与背景对比不足 4.5:1，预览与导出已自动改用 {inkDecision.color} 渲染； 调亮 /
            调暗背景或换一个颜色即可恢复你选的颜色。
          </p>
        )}
        <button
          className="btn btn-ghost mt-2 px-0 text-[11.5px]"
          type="button"
          onClick={() => {
            applyTemplate(doc.templateId)
            showToast('已恢复当前模板的默认样式')
          }}
        >
          <RotateCcw size={13} />
          恢复模板默认样式
        </button>
      </div>
    </>
  )
}
