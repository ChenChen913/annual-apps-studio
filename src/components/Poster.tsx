import { forwardRef, useEffect, useState, type CSSProperties } from 'react'
import { getIconSrc } from '../data/icons'
import { getBackground } from '../data/backgrounds'
import { fontPairingScope, fontRoleStack, getFontPairing, getPosterFonts } from '../data/fonts'
import { fontFloors, getCanvas, ratioClass } from '../data/ratios'
import { templateChrome } from '../data/templateChrome'
import { pickInk, sampleImageLuminance } from '../lib/contrast'
import { computeFit } from '../lib/layout'
import type { CategoryView, PosterDoc } from '../types'
import { ErrorBoundary } from './ErrorBoundary'
import { PosterBackground } from './PosterBackground'
import { PosterFooter } from './templates/shared'
import { Edition } from './templates/Edition'
import { usePrefsStore } from '../store/prefsStore'
import { CuteTemplate } from './templates/Cute'
import { CyberTemplate } from './templates/Cyber'
import { ElegantTemplate } from './templates/Elegant'
import { MagazineTemplate } from './templates/Magazine'
import { MinimalTemplate } from './templates/Minimal'
import { PixelTemplate } from './templates/Pixel'
import type { TemplateProps } from './templates/shared'
import { BrutalistTemplate } from './templates/Brutalist'
import { FilmTemplate } from './templates/Film'
import { IndexTemplate } from './templates/Index'
import { JournalTemplate } from './templates/Journal'
import { NewspaperTemplate } from './templates/Newspaper'
import { TerminalTemplate } from './templates/Terminal'
import { TierTemplate } from './templates/Tier'
import { ReceiptTemplate } from './templates/Receipt'
import { TodoTemplate } from './templates/Todo'
import { Y2KTemplate } from './templates/Y2K'
import { CoverWallTemplate } from './templates/CoverWall'
import { ShelfTemplate } from './templates/Shelf'

type PosterProps = {
  doc: PosterDoc
}

/** mat 装裱留边的上限：竖版按短边比例会过大，纸面被挤小 */
const PAPER_MARGIN_CAP = 52

function buildCategories(doc: PosterDoc): CategoryView[] {
  return doc.categories.map((category) => ({
    id: category.id,
    name: category.name,
    apps: category.apps.map((app) => ({
      id: app.id,
      name: app.name,
      src: getIconSrc(app),
      note: app.note,
      rating: app.rating,
      tags: app.tags,
      subtitle: app.subtitle ?? '',
      focusX: app.focusX ?? 50,
      focusY: app.focusY ?? 50,
      done: app.done === true,
    })),
  }))
}

export const Poster = forwardRef<HTMLDivElement, PosterProps>(function Poster({ doc }, ref) {
  const classic = usePrefsStore((state) => state.classic)
  const edition =
    !classic &&
    !['elegant', 'index', 'receipt', 'todo', 'coverWall', 'shelf'].includes(doc.templateId) &&
    doc.kind !== 'tier'
  const fit = computeFit(doc)
  const canvas = getCanvas(doc.ratio)
  const totalApps = doc.categories.reduce((total, category) => total + category.apps.length, 0)
  // 榜单是一类内容，有自己的版式；其余内容仍按风格模板渲染
  const isTier = doc.kind === 'tier'
  const chrome = isTier ? null : templateChrome(doc.templateId)
  const background = getBackground(doc.bg)
  const customBg = doc.bg === 'custom' && doc.customBg ? doc.customBg : null
  const [bgSample, setBgSample] = useState<number | undefined>(undefined)

  // 自定义背景没有 light 标记：采样一次平均亮度，失败时退回到 light + dim 路径
  useEffect(() => {
    if (!customBg) {
      setBgSample(undefined)
      return
    }
    let alive = true
    void sampleImageLuminance(customBg).then((value) => {
      if (alive) setBgSample(value)
    })
    return () => {
      alive = false
    }
  }, [customBg])

  /**
   * 对比度护栏（SPEC §3.1）：只派生渲染用的文字色，不改 `doc.color`。
   * 纸面模板以纸色为表面，其余模板以背景亮度为表面。
   */
  const inkDecision = pickInk(doc.color, {
    paper: chrome?.paper ? chrome.paperColor : undefined,
    sample: customBg ? bgSample : undefined,
    bgLight: customBg ? undefined : background.light,
    dim: doc.dim,
  })
  const ink = inkDecision.color

  const shortSide = Math.min(canvas.width, canvas.height)
  const paperMargin =
    chrome?.paper && (chrome.paperFill ?? 'mat') === 'mat'
      ? Math.round(Math.min(shortSide * (chrome.paperMargin ?? 0.04), PAPER_MARGIN_CAP))
      : 0

  const pairing = getFontPairing(doc.fontPairing, fontPairingScope(doc))
  const fonts = getPosterFonts(doc)
  // SPEC §3.4 的最小字号：模板 CSS 里把分类标签 / 标题按系数缩小时，用 max() 兜住下限
  const floors = fontFloors(doc.ratio)
  const posterStyle = {
    width: canvas.width,
    height: canvas.height,
    '--ink': ink,
    '--poster-ink': ink,
    '--paper-margin': `${paperMargin}px`,
    '--safe-x': '4%',
    '--safe-y': '3.5%',
    '--title-min': `${floors.title}px`,
    '--cat-min': `${floors.cat}px`,
    '--name-min': `${floors.name}px`,
    '--note-min': `${floors.note}px`,
    '--foot-min': `${floors.foot}px`,
    '--poster-title-font': fontRoleStack(fonts, 'title'),
    '--poster-cat-font': fontRoleStack(fonts, 'category'),
  } as CSSProperties
  const props: TemplateProps = { doc, categories: buildCategories(doc), fit, ink }

  return (
    <div
      ref={ref}
      className={`poster ${isTier ? 'tpl-tier' : `tpl-${doc.templateId}`} shape-${doc.iconShape} ${ratioClass(doc.ratio)} ${props.fit.dense ? 'is-dense' : ''} ${doc.categories.length >= 6 ? 'is-many-cats' : ''} ${totalApps > 30 ? 'is-cat-dense' : ''} ${totalApps > 0 && totalApps <= 6 ? 'is-sparse' : ''}`}
      style={posterStyle}
      data-notes={doc.categories.some((g) => g.apps.some((item) => item.note)) ? 'yes' : undefined}
      data-entries={JSON.stringify(doc.categories.flatMap((group) => group.apps.map((item) => item.id)))}
      data-template={isTier ? 'tier' : doc.templateId}
      data-ratio={doc.ratio}
      data-font-pairing={pairing.id}
      data-ink={ink}
      data-ink-flipped={inkDecision.flipped ? 'true' : 'false'}
      data-paper={chrome?.paper ? (chrome.paperFill ?? 'mat') : 'none'}
    >
      <PosterBackground doc={doc} />
      <div className="poster-dim" style={{ backgroundColor: `rgba(6,10,12,${doc.dim / 100})` }} />

      <ErrorBoundary
        key={`${doc.kind}-${doc.templateId}-${doc.ratio}`}
        fallback={(error, reset) => (
          <div className="poster-crash">
            <b>该模板在当前数据下渲染失败</b>
            <p>{error.message}</p>
            <p>右侧面板仍可使用，切回「雅致」模板或减少条目后点重试。</p>
            <button type="button" className="btn btn-sm" onClick={reset}>
              重试
            </button>
          </div>
        )}
      >
        {isTier ? (
          <TierTemplate {...props} />
        ) : edition ? (
          <Edition {...props} />
        ) : (
          <>
            {doc.templateId === 'elegant' && <ElegantTemplate {...props} />}
            {doc.templateId === 'index' && <IndexTemplate {...props} />}
            {doc.templateId === 'pixel' && <PixelTemplate {...props} />}
            {doc.templateId === 'cute' && <CuteTemplate {...props} />}
            {doc.templateId === 'magazine' && <MagazineTemplate {...props} />}
            {doc.templateId === 'minimal' && <MinimalTemplate {...props} />}
            {doc.templateId === 'cyber' && <CyberTemplate {...props} />}
            {doc.templateId === 'journal' && <JournalTemplate {...props} />}
            {doc.templateId === 'brutalist' && <BrutalistTemplate {...props} />}
            {doc.templateId === 'terminal' && <TerminalTemplate {...props} />}
            {doc.templateId === 'y2k' && <Y2KTemplate {...props} />}
            {doc.templateId === 'film' && <FilmTemplate {...props} />}
            {doc.templateId === 'newspaper' && <NewspaperTemplate {...props} />}
            {doc.templateId === 'receipt' && <ReceiptTemplate {...props} />}
            {doc.templateId === 'todo' && <TodoTemplate {...props} />}
            {doc.templateId === 'coverWall' && <CoverWallTemplate {...props} />}
            {doc.templateId === 'shelf' && <ShelfTemplate {...props} />}
          </>
        )}
      </ErrorBoundary>

      {/* 页脚统一由共享组件负责（SPEC §3.3）：
          雅致 / 可爱由渲染层定位在安全区内；其余 15 套与榜单的自带版式已经给页脚
          留了位置，由模板自己把同一个组件放进流里（榜单固定走自己的 `tier-foot`，
          渲染层不再补一条，否则会出现两条页脚）。 */}
      {!isTier && (chrome?.footerPlacement ?? 'auto') === 'auto' && (
        <PosterFooter doc={doc} className="poster-foot" />
      )}
    </div>
  )
})
