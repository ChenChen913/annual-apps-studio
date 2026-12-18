import type { CSSProperties } from 'react'
import type { LayoutFit } from '../../lib/layout'
import type { PosterDoc, CategoryView } from '../../types'

export type TemplateProps = {
  doc: PosterDoc
  categories: CategoryView[]
  /** 按画幅与内容行数推导出的实际尺寸，防止软件很多时内容溢出画布 */
  fit: LayoutFit
  /**
   * 对比度护栏派生出的实际文字色（SPEC §3.1）。
   *
   * 需要 JS 判断「深字还是浅字」的模板读它，其余模板直接用 CSS 变量 `--ink`
   * ——两者在 `Poster` 里由同一个 `pickInk` 结果注入，不会出现两套取值。
   */
  ink: string
}

type AppIconViewProps = {
  src: string | null
  name: string
  size: number
  className?: string
  style?: CSSProperties
}

export function AppIconView({ src, name, size, className, style }: AppIconViewProps) {
  // `.icon-frame`：所有模板的图标 / 头像共用同一套几何令牌（圆角、投影、裁切），
  // 品牌原色与原始形状保持不变（SPEC §3.5）。
  const classes = ['icon-frame', className].filter(Boolean).join(' ')
  if (src) {
    return (
      <img
        className={classes}
        src={src}
        alt=""
        draggable={false}
        style={{ width: size, height: size, ...style }}
      />
    )
  }
  return (
    <span
      className={`tile-fallback ${classes}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34), ...style }}
    >
      {(name || '?').slice(0, 1)}
    </span>
  )
}

type AppMeta = {
  name: string
  note: string
  rating: number
  tags: string[]
}

export function AppCaption({
  app,
  className,
  showMeta,
  showNote,
  noteClassName,
}: {
  app: AppMeta
  className?: string
  showMeta: boolean
  showNote?: boolean
  noteClassName?: string
}) {
  return (
    <>
      <span className={className}>
        <span className="cap-name">{app.name}</span>
        {showMeta && app.rating > 0 && <span className="cap-rating">★{app.rating}</span>}
        {showMeta && app.tags.length > 0 && <span className="cap-tag">#{app.tags[0]}</span>}
      </span>
      {showMeta && showNote && app.note && (
        <span className={`cap-note ${noteClassName ?? ''}`}>{app.note}</span>
      )}
    </>
  )
}

/**
 * 页脚（SPEC §3.3）。
 *
 * 17 个模板共用这一份实现：四段文案（来源说明 / 署名 / 引导语 / 站点名）各自为空
 * 则不渲染。位置由各模板的版式决定，但都遵守安全区 `--safe-x` / `--safe-y`。
 *
 * 四段全空时节点仍然保留（`.poster-foot--empty` 零高度），这样 `verify:layout`
 * 可以稳定地取到页脚节点去校验安全区，模板里的流式排版也不依赖「有没有页脚」。
 */
export function PosterFooter({
  doc,
  className,
  style,
}: {
  doc: PosterDoc
  className?: string
  style?: CSSProperties
}) {
  const { note, credit, promo, promoName } = doc.footer
  const empty = !note && !credit && !promo && !promoName
  return (
    <footer
      className={['poster-foot', empty ? 'poster-foot--empty' : '', className].filter(Boolean).join(' ')}
      style={style}
      aria-hidden={empty || undefined}
    >
      {note && <span className="poster-foot-note">{note}</span>}
      <span className="poster-foot-meta">
        {credit && <span className="poster-foot-credit">{credit}</span>}
        {(promo || promoName) && (
          <span className="poster-foot-promo">
            {promo}
            {promoName ? ` ${promoName}` : ''}
          </span>
        )}
      </span>
    </footer>
  )
}
