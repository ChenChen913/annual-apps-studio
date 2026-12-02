import type { ContentKind, FontPairingId, TemplateId } from '../types'

/**
 * 字体搭配预设。
 *
 * 这一层只负责「标题 / 分类」两个角色；正文、图标名、备注仍由各模板自己的
 * CSS 决定，避免换标题字体时把票据、终端这类版式的等宽正文也带跑。
 * 需要新增字体时，先在 styles/fonts.css 里声明 @font-face 和 --font-* 变量，
 * 再在这里登记一个 FONT_STACKS 项和一个搭配即可。
 */
export type FontStackId =
  | 'body'
  | 'huiwen'
  | 'zhuque'
  | 'chill'
  | 'smiley'
  | 'mashan'
  | 'gumo'
  | 'huosong'
  | 'pixel'
  | 'mono'
  | 'space'
  | 'anton'
  | 'bungee'
  | 'audiowide'
  | 'orbitron'
  | 'display'
  | 'playfair'

export const FONT_STACKS: Record<FontStackId, string> = {
  body: 'var(--font-body)',
  huiwen: 'var(--font-huiwen)',
  zhuque: 'var(--font-zhuque)',
  chill: 'var(--font-round)',
  smiley: 'var(--font-smiley)',
  mashan: 'var(--font-brush)',
  gumo: 'var(--font-gumo)',
  huosong: 'var(--font-huosong)',
  pixel: 'var(--font-pixel)',
  mono: 'var(--font-mono)',
  space: 'var(--font-space)',
  anton: 'var(--font-anton)',
  bungee: 'var(--font-bungee)',
  audiowide: 'var(--font-audiowide)',
  orbitron: 'var(--font-orbitron)',
  display: 'var(--font-display)',
  playfair: 'var(--font-playfair)',
}

export type FontPairing = {
  id: FontPairingId
  name: string
  note: string
  title: FontStackId
  category: FontStackId
}

export const FONT_PAIRINGS: Record<FontPairingId, FontPairing> = {
  'huiwen-editorial': {
    id: 'huiwen-editorial',
    name: '汇文编辑体',
    note: '旧印刷 / 报头',
    title: 'huiwen',
    category: 'huiwen',
  },
  'zhuque-editorial': {
    id: 'zhuque-editorial',
    name: '朱雀仿宋',
    note: '书卷 / 清瘦',
    title: 'zhuque',
    category: 'zhuque',
  },
  'index-song': {
    id: 'index-song',
    name: '名录宋体',
    note: '标题宋 / 分类圆',
    title: 'zhuque',
    category: 'chill',
  },
  'gumo-print': {
    id: 'gumo-print',
    name: '古墨做旧',
    note: '重墨 / 斑驳',
    title: 'gumo',
    category: 'huosong',
  },
  'newspaper-print': {
    id: 'newspaper-print',
    name: '报纸铅字',
    note: '报头 / 宋体',
    title: 'huiwen',
    category: 'zhuque',
  },
  'coverwall-print': {
    id: 'coverwall-print',
    name: '封面汇文',
    note: '片名 / 旧印',
    title: 'huiwen',
    category: 'zhuque',
  },
  'shelf-print': {
    id: 'shelf-print',
    name: '书脊宋体',
    note: '书名 / 分类',
    title: 'huiwen',
    category: 'zhuque',
  },
  'modern-sans': {
    id: 'modern-sans',
    name: '现代无衬线',
    note: '干净 / 极简',
    title: 'space',
    category: 'chill',
  },
  'soft-round': {
    id: 'soft-round',
    name: '圆润手账',
    note: '轻松 / 亲和',
    title: 'chill',
    category: 'chill',
  },
  'brush-note': {
    id: 'brush-note',
    name: '毛笔手写',
    note: '手账 / 便签',
    title: 'mashan',
    category: 'chill',
  },
  'todo-note': {
    id: 'todo-note',
    name: '便签手写',
    note: '毛笔 / 文楷',
    title: 'mashan',
    category: 'body',
  },
  'mono-terminal': {
    id: 'mono-terminal',
    name: '等宽终端',
    note: '代码 / 票据',
    title: 'mono',
    category: 'mono',
  },
  'pixel-arcade': {
    id: 'pixel-arcade',
    name: '像素街机',
    note: '8-bit / 点阵',
    title: 'pixel',
    category: 'pixel',
  },
  'cyber-display': {
    id: 'cyber-display',
    name: '赛博显示',
    note: '科技 / HUD',
    title: 'orbitron',
    category: 'mono',
  },
  'brutal-display': {
    id: 'brutal-display',
    name: '粗野显示',
    note: '重黑 / 冲击',
    title: 'anton',
    category: 'smiley',
  },
  'y2k-display': {
    id: 'y2k-display',
    name: 'Y2K 未来',
    note: '气泡 / 金属',
    title: 'bungee',
    category: 'audiowide',
  },
  'film-poster': {
    id: 'film-poster',
    name: '电影海报',
    note: '窄体 / 衬线',
    title: 'display',
    category: 'zhuque',
  },
  'magazine-serif': {
    id: 'magazine-serif',
    name: '杂志衬线',
    note: '编辑 / 封面',
    title: 'playfair',
    category: 'zhuque',
  },
  'tier-bold': {
    id: 'tier-bold',
    name: '榜单粗体',
    note: '醒目 / 层级',
    title: 'smiley',
    category: 'body',
  },
}

export type FontPairingScope = TemplateId | 'tier'

export const TEMPLATE_FONT_PAIRINGS: Record<
  FontPairingScope,
  { default: FontPairingId; options: FontPairingId[] }
> = {
  elegant: {
    default: 'huiwen-editorial',
    options: ['huiwen-editorial', 'zhuque-editorial', 'gumo-print'],
  },
  index: {
    default: 'index-song',
    options: ['index-song', 'huiwen-editorial', 'modern-sans'],
  },
  pixel: {
    default: 'pixel-arcade',
    options: ['pixel-arcade', 'mono-terminal', 'brutal-display'],
  },
  cute: {
    default: 'soft-round',
    options: ['soft-round', 'brush-note', 'huiwen-editorial'],
  },
  magazine: {
    default: 'magazine-serif',
    options: ['magazine-serif', 'huiwen-editorial', 'modern-sans'],
  },
  minimal: {
    default: 'modern-sans',
    options: ['modern-sans', 'zhuque-editorial', 'huiwen-editorial'],
  },
  cyber: {
    default: 'cyber-display',
    options: ['cyber-display', 'mono-terminal', 'pixel-arcade'],
  },
  journal: {
    default: 'brush-note',
    options: ['brush-note', 'soft-round', 'huiwen-editorial'],
  },
  brutalist: {
    default: 'brutal-display',
    options: ['brutal-display', 'zhuque-editorial', 'soft-round'],
  },
  terminal: {
    default: 'mono-terminal',
    options: ['mono-terminal', 'pixel-arcade', 'modern-sans'],
  },
  y2k: {
    default: 'y2k-display',
    options: ['y2k-display', 'pixel-arcade', 'soft-round'],
  },
  film: {
    default: 'film-poster',
    options: ['film-poster', 'huiwen-editorial', 'zhuque-editorial'],
  },
  newspaper: {
    default: 'newspaper-print',
    options: ['newspaper-print', 'huiwen-editorial', 'gumo-print'],
  },
  receipt: {
    default: 'mono-terminal',
    options: ['mono-terminal', 'pixel-arcade', 'modern-sans'],
  },
  todo: {
    default: 'todo-note',
    options: ['todo-note', 'brush-note', 'soft-round'],
  },
  coverWall: {
    default: 'coverwall-print',
    options: ['coverwall-print', 'gumo-print', 'zhuque-editorial'],
  },
  shelf: {
    default: 'shelf-print',
    options: ['shelf-print', 'gumo-print', 'zhuque-editorial'],
  },
  tier: {
    default: 'tier-bold',
    options: ['tier-bold', 'brutal-display', 'huiwen-editorial'],
  },
}

export function fontPairingScope(doc: { kind: ContentKind; templateId: TemplateId }): FontPairingScope {
  return doc.kind === 'tier' ? 'tier' : doc.templateId
}

export function defaultFontPairing(scope: FontPairingScope): FontPairingId {
  return TEMPLATE_FONT_PAIRINGS[scope].default
}

/** 导入或切换模板时把不属于当前模板的搭配收回默认值，避免配色/气质错位。 */
export function sanitizeFontPairing(value: unknown, scope: FontPairingScope): FontPairingId {
  const options = TEMPLATE_FONT_PAIRINGS[scope].options
  return typeof value === 'string' && options.includes(value as FontPairingId)
    ? (value as FontPairingId)
    : defaultFontPairing(scope)
}

export function getFontPairing(
  value: FontPairingId | undefined,
  scope: FontPairingScope,
): FontPairing {
  return FONT_PAIRINGS[sanitizeFontPairing(value, scope)]
}
