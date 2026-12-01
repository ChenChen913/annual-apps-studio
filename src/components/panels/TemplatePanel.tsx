import { Check, FilePlus2, LayoutGrid, Palette, RotateCcw, Sparkles, Star } from 'lucide-react'
import { useState } from 'react'
import { TEMPLATES, getTemplate } from '../../data/templates'
import { computeFit, sliderBounds } from '../../lib/layout'
import { usePosterStore } from '../../store/posterStore'
import { usePrefsStore } from '../../store/prefsStore'
import { useUiStore } from '../../store/uiStore'
import { RangeField, SectionTitle } from '../ui'

const COLOR_PRESETS = [
  { name: '纯白', value: '#ffffff' },
  { name: '暖白', value: '#f4efe2' },
  { name: '墨黑', value: '#232a25' },
  { name: '薄荷', value: '#c9fff3' },
]

export function TemplatePanel() {
  const doc = usePosterStore((state) => state.doc)
  const setField = usePosterStore((state) => state.setField)
  const applyTemplate = usePosterStore((state) => state.applyTemplate)
  const loadAiIndex = usePosterStore((state) => state.loadAiIndex)
  const loadBlankIndex = usePosterStore((state) => state.loadBlankIndex)
  const setBackground = usePosterStore((state) => state.setBackground)
  const showToast = useUiStore((state) => state.showToast)
  const favorites = usePrefsStore((state) => state.favoriteTemplates)
  const toggleFavorite = usePrefsStore((state) => state.toggleFavorite)
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const current = getTemplate(doc.templateId)
  const visibleTemplates = onlyFavorites
    ? TEMPLATES.filter((template) => favorites.includes(template.id))
    : TEMPLATES

  const fit = computeFit(doc)
  const bounds = sliderBounds(doc.ratio)
  const chrome = current.chrome

  return (
    <>
      <div className="panel-section">
        <SectionTitle icon={<LayoutGrid size={13} />}>模板</SectionTitle>
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="panel-note">
            共 {TEMPLATES.length} 套 · 收藏 {favorites.length} 套
          </span>
          <button
            className={`chip ${onlyFavorites ? 'active' : ''}`}
            type="button"
            onClick={() => setOnlyFavorites((value) => !value)}
          >
            <Star size={11} fill={onlyFavorites ? 'currentColor' : 'none'} />
            只看收藏
          </button>
        </div>
        <div className="template-grid">
          {visibleTemplates.map((template) => {
            const isFavorite = favorites.includes(template.id)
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
                  onClick={() => {
                    applyTemplate(template.id)
                    showToast(`已切换到「${template.name}」模板`)
                  }}
                >
                  <span className={`template-thumb thumb-${template.id}`}>
                    <i className="thumb-title">Aa</i>
                    <i className="thumb-line" />
                    <span className="thumb-dots">
                      {Array.from({ length: template.id === 'index' ? 7 : 3 }).map((_, index) => (
                        <i key={index} />
                      ))}
                    </span>
                  </span>
                  <span className="template-meta">
                    <b>
                      {template.name}
                      <em>{template.english}</em>
                    </b>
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
        {onlyFavorites && !visibleTemplates.length && (
          <p className="panel-note mt-2">还没有收藏的模板，点击模板右上角的星标即可收藏。</p>
        )}

        {doc.templateId === 'index' && (
          <div className="index-preset">
            <div>
              <b>AI 创作者与信息源</b>
              <small>内置 66 条示例 · 59 位创作者 / 官号 / 老师 + 7 个信息站</small>
            </div>
            <div className="index-preset-actions">
              <button
                className="btn btn-primary index-preset-btn"
                type="button"
                onClick={() => {
                  loadAiIndex()
                  showToast('已载入 66 条 AI 创作者与信息源')
                }}
              >
                <Sparkles size={13} />
                载入示例
              </button>
              <button
                className="btn index-preset-btn"
                type="button"
                onClick={() => {
                  loadBlankIndex()
                  showToast('已新建空白名录，分类和条目由你添加')
                }}
                title="保留名录排版与背景，清空分类和条目"
              >
                <FilePlus2 size={13} />
                空白名录
              </button>
            </div>
          </div>
        )}

        <div className="recommend-row">
          <span>推荐背景</span>
          <button
            className="chip"
            type="button"
            onClick={() => {
              setBackground(current.recommendBg)
              showToast(`已搭配「${current.recommendBgName}」背景`)
            }}
          >
            {current.recommendBgName}
          </button>
          {chrome.recommendedRatio && (
            <span className="recommend-hint">推荐画幅 {chrome.recommendedRatio}</span>
          )}
          <span className="recommend-hint">切换模板不会改变已选背景</span>
        </div>
      </div>

      <div className="panel-section">
        <SectionTitle icon={<LayoutGrid size={13} />}>排版</SectionTitle>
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
        <RangeField
          label="图标大小"
          value={doc.iconSize}
          min={bounds.iconSize.min}
          max={bounds.iconSize.max}
          onChange={(value) => setField('iconSize', value, 'iconSize')}
          suffix="px"
        />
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
        <RangeField
          label="标题字号"
          value={doc.titleSize}
          min={bounds.titleSize.min}
          max={bounds.titleSize.max}
          onChange={(value) => setField('titleSize', value, 'titleSize')}
          suffix="px"
        />
        <RangeField
          label="分类字号"
          value={doc.catSize}
          min={bounds.catSize.min}
          max={bounds.catSize.max}
          onChange={(value) => setField('catSize', value, 'catSize')}
          suffix="px"
        />
        <RangeField
          label="应用名字号"
          value={doc.nameSize}
          min={bounds.nameSize.min}
          max={bounds.nameSize.max}
          onChange={(value) => setField('nameSize', value, 'nameSize')}
          suffix="px"
        />

        {fit.overflow && (
          <p className="panel-warning">
            当前内容约 {fit.rows} 行，超出这个画幅能容纳的高度，底部会被裁切。可以增加每行图标数、缩小图标，或减少条目。
          </p>
        )}
        {chrome.columnsLocked && (
          <p className="panel-note mt-2">该模板按「两栏分类 + 竖排清单」排版，每行图标数不适用。</p>
        )}
        {!fit.overflow && fit.shrunk && (
          <p className="panel-note">
            内容较多，图标已按可用高度自动缩小到 {fit.iconSize}px；继续增加条目会开始裁切。
          </p>
        )}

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
          切换背景时会自动在深色和浅色文字之间切换；也可以在这里手动覆盖。
        </p>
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
