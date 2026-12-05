import { forwardRef, type CSSProperties } from 'react'
import { getIconSrc } from '../data/icons'
import { fontPairingScope, fontRoleStack, getFontPairing, getPosterFonts } from '../data/fonts'
import { getCanvas, ratioClass } from '../data/ratios'
import { computeFit } from '../lib/layout'
import type { CategoryView, PosterDoc } from '../types'
import { ErrorBoundary } from './ErrorBoundary'
import { PosterBackground } from './PosterBackground'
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
  const props: TemplateProps = { doc, categories: buildCategories(doc), fit: computeFit(doc) }
  const canvas = getCanvas(doc.ratio)
  const totalApps = doc.categories.reduce((total, category) => total + category.apps.length, 0)
  // 榜单是一类内容，有自己的版式；其余内容仍按风格模板渲染
  const isTier = doc.kind === 'tier'
  const pairing = getFontPairing(doc.fontPairing, fontPairingScope(doc))
  const fonts = getPosterFonts(doc)
  const posterStyle = {
    width: canvas.width,
    height: canvas.height,
    '--poster-title-font': fontRoleStack(fonts, 'title'),
    '--poster-cat-font': fontRoleStack(fonts, 'category'),
  } as CSSProperties

  return (
    <div
      ref={ref}
      className={`poster ${isTier ? 'tpl-tier' : `tpl-${doc.templateId}`} shape-${doc.iconShape} ${ratioClass(doc.ratio)} ${props.fit.dense ? 'is-dense' : ''} ${doc.categories.length >= 6 ? 'is-many-cats' : ''} ${totalApps > 30 ? 'is-cat-dense' : ''} ${totalApps > 0 && totalApps <= 6 ? 'is-sparse' : ''}`}
      style={posterStyle}
      data-template={isTier ? 'tier' : doc.templateId}
      data-ratio={doc.ratio}
      data-font-pairing={pairing.id}
    >
      <PosterBackground doc={doc} />
      <div
        className="poster-dim"
        style={{ backgroundColor: `rgba(6,10,12,${doc.dim / 100})` }}
      />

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
    </div>
  )
})
