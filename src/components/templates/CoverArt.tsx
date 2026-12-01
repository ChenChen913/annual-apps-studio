import type { CSSProperties } from 'react'
import type { CategoryView } from '../../types'

type CoverItem = CategoryView['apps'][number]

function hueOf(value: string): number {
  let hash = 0
  for (let index = 0; index < value.length; index++) hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  return hash % 360
}

/**
 * 封面：有图时按焦点裁切，没有图时用名字派生的渐变占位。
 * 焦点用 object-position 表达，导出与预览走同一份 DOM。
 */
export function CoverArt({ item, style }: { item: CoverItem; style?: CSSProperties }) {
  if (item.src) {
    return (
      <img
        className="cover-art"
        src={item.src}
        alt=""
        draggable={false}
        style={{ objectPosition: `${item.focusX}% ${item.focusY}%`, ...style }}
      />
    )
  }
  const hue = hueOf(item.name || item.id)
  return (
    <div
      className="cover-art cover-fallback"
      style={{
        background: `linear-gradient(145deg, hsl(${hue} 32% 22%), hsl(${(hue + 48) % 360} 36% 40%))`,
        ...style,
      }}
      aria-hidden="true"
    >
      <span>{item.name.slice(0, 1) || '?'}</span>
    </div>
  )
}
