import type { TemplateId } from '../../types'

// 题头图形全部随画布等比缩放，不在导出的文字与图标上叠加装饰层。
export function EditionArt({ id }: { id: TemplateId }) {
  switch (id) {
    case 'magazine':
      return (
        <svg aria-hidden="true" className="ed-art" viewBox="0 0 390 235">
          <circle cx="160" cy="116" r="115" fill="#dd492b" />
          {Array.from({ length: 17 }, (_, i) => (
            <ellipse
              key={i}
              cx="247"
              cy="121"
              rx="127"
              ry={7 + i * 6}
              fill="none"
              stroke="#242f2b"
              strokeWidth="1.9"
              transform="rotate(-29 247 121)"
            />
          ))}
        </svg>
      )
    case 'cute':
      return (
        <svg className="ed-art" viewBox="0 0 172 130" aria-hidden="true">
          <g stroke="#512a24" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
            <path
              fill="#fffaf2"
              d="M32 122C17 105 14 72 43 57C20 -4 52 -5 71 48Q83 44 95 47C107 -9 143 -7 123 58Q162 83 132 122Z"
            />
            <path fill="none" d="M64 78v4m38-4v4m-26 10q4 8 8 0 6 8 9 0" />
            <path fill="#ff9e8a" d="M83 20q-18-12-17 3t17 4q17 12 17 0T83 20Z" />
          </g>
          <ellipse cx="46" cy="91" rx="9" ry="5" fill="#fda092" />
          <ellipse cx="119" cy="91" rx="9" ry="5" fill="#fda092" />
          <path
            fill="#ed915c"
            d="M10 31q1 11 10 12-9 1-10 12Q9 44 0 43q9-1 10-12m146 8q1 13 13 16-12 2-13 16-2-14-13-16 11-3 13-16"
          />
        </svg>
      )
    case 'journal':
      return (
        <svg className="ed-art" viewBox="0 0 160 154" aria-hidden="true">
          <g fill="none" stroke="#445e3d" strokeWidth="3" strokeLinecap="round">
            <path d="M24 151Q79 101 115 29M57 114Q90 90 128 93M69 97Q52 83 49 54" />
            <path
              fill="#849360"
              d="M82 85Q113 65 137 78Q102 91 82 85M48 65Q22 33 25 13Q56 31 48 65M78 82Q59 24 85 13Q95 48 78 82M56 121Q37 78 12 85Q20 108 56 121M52 125Q86 95 112 123Q81 130 52 125"
            />
          </g>
          {Array.from({ length: 7 }, (_, i) => (
            <ellipse
              key={i}
              cx="119"
              cy="16"
              rx="10"
              ry="19"
              fill="#c75139"
              transform={'rotate(' + i * 51.43 + ' 119 36)'}
            />
          ))}
          <circle cx="119" cy="36" r="11" fill="#efa943" />
        </svg>
      )
    case 'cyber':
      return (
        <svg viewBox="0 0 208 64" className="ed-art" aria-hidden="true">
          {Array.from({ length: 28 }, (_, i) => {
            const h = 8 + Math.abs(Math.sin(i * 0.65) * Math.cos(i * 0.16)) * 54
            return <rect x={i * 7} y={(64 - h) / 2} width="4" height={h} key={i} fill="currentColor" />
          })}
        </svg>
      )
    case 'pixel':
      return (
        <svg className="ed-art" viewBox="0 0 24 20" shapeRendering="crispEdges" aria-hidden="true">
          <path fill="#f9b946" d="M10 0h4v6h8v5h-3v3h-3v6h-4v-3H9v3H5v-7H2v-3H0V6h8V3h2Z" />
          <path fill="#fff1a6" d="M10 2h2v4h-2v2H3V6h5V4h2Z" />
          <path fill="#291849" d="M8 9h2v4H8zm5 0h2v4h-2z" />
        </svg>
      )
    case 'brutalist':
      return (
        <svg className="ed-art" viewBox="0 0 90 90" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <rect
              key={i}
              x="40"
              y="0"
              width="10"
              height="90"
              transform={'rotate(' + i * 30 + ' 45 45)'}
              fill="currentColor"
            />
          ))}
        </svg>
      )
    case 'film':
      return (
        <div className="ed-art" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
      )
    case 'terminal':
      return (
        <div className="ed-art" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      )
    default:
      return null
  }
}
