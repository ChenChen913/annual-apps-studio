import type {
  ContentKind,
  FontCjkId,
  FontLatinChoice,
  FontLatinId,
  FontPairingId,
  PosterFonts,
  TemplateId,
} from '../types'

/**
 * 字体注册表。
 *
 * 中文和英文 / 数字分开选：中文从 10 个中文字族里选，英文 / 数字从 18 个
 * 西文字族里选；same 表示英文 / 数字沿用中文字族自带的西文字形。
 * 每个模板仍有默认搭配，但所有搭配对所有模板开放，不再出现「只有三款」。
 */
export type FontStackId = FontCjkId | FontLatinId

export const FONT_STACKS: Record<FontStackId, string> = {
  lxgw: 'var(--font-body)',
  huiwen: 'var(--font-huiwen)',
  zhuque: 'var(--font-zhuque)',
  chill: 'var(--font-round)',
  smiley: 'var(--font-smiley)',
  mashan: 'var(--font-brush)',
  gumo: 'var(--font-gumo)',
  huosong: 'var(--font-huosong)',
  nanxi: 'var(--font-nanxi)',
  pixel: 'var(--font-pixel)',

  bebas: 'var(--font-display)',
  anton: 'var(--font-anton)',
  archivo: 'var(--font-archivo)',
  playfair: 'var(--font-playfair)',
  'dm-serif': 'var(--font-dm-serif)',
  cormorant: 'var(--font-cormorant)',
  space: 'var(--font-space)',
  inter: 'var(--font-inter)',
  jetbrains: 'var(--font-mono)',
  'ibm-plex': 'var(--font-plex-mono)',
  vt323: 'var(--font-vt323)',
  'press-start': 'var(--font-press-start)',
  orbitron: 'var(--font-orbitron)',
  bungee: 'var(--font-bungee)',
  audiowide: 'var(--font-audiowide)',
  caveat: 'var(--font-caveat)',
  kalam: 'var(--font-kalam)',
  unifraktur: 'var(--font-unifraktur)',
}

export type FontFamily = {
  id: FontStackId
  name: string
  english: string
  script: 'cjk' | 'latin'
}

export const FONT_FAMILIES: Record<FontStackId, FontFamily> = {
  lxgw: { id: 'lxgw', name: '霞鹜文楷', english: 'LXGW WenKai', script: 'cjk' },
  huiwen: { id: 'huiwen', name: '汇文明朝体', english: 'Huiwen Mincho', script: 'cjk' },
  zhuque: { id: 'zhuque', name: '朱雀仿宋', english: 'Zhuque Fangsong', script: 'cjk' },
  chill: { id: 'chill', name: '寒蝉全圆', english: 'ChillRound', script: 'cjk' },
  smiley: { id: 'smiley', name: '得意黑', english: 'Smiley Sans', script: 'cjk' },
  mashan: { id: 'mashan', name: '马善政毛笔楷书', english: 'Ma Shan Zheng', script: 'cjk' },
  gumo: { id: 'gumo', name: '南西古墨宋', english: 'Nanxi Gumo', script: 'cjk' },
  huosong: { id: 'huosong', name: '寒蝉活宋体', english: 'HuoSong', script: 'cjk' },
  nanxi: { id: 'nanxi', name: '南西油墨宋', english: 'Nanxi Youmo', script: 'cjk' },
  pixel: { id: 'pixel', name: '方舟像素', english: 'Ark Pixel', script: 'cjk' },

  bebas: { id: 'bebas', name: 'Bebas Neue', english: 'Bebas Neue', script: 'latin' },
  anton: { id: 'anton', name: 'Anton', english: 'Anton', script: 'latin' },
  archivo: { id: 'archivo', name: 'Archivo Black', english: 'Archivo Black', script: 'latin' },
  playfair: { id: 'playfair', name: 'Playfair Display', english: 'Playfair Display', script: 'latin' },
  'dm-serif': { id: 'dm-serif', name: 'DM Serif Display', english: 'DM Serif Display', script: 'latin' },
  cormorant: { id: 'cormorant', name: 'Cormorant Garamond', english: 'Cormorant Garamond', script: 'latin' },
  space: { id: 'space', name: 'Space Grotesk', english: 'Space Grotesk', script: 'latin' },
  inter: { id: 'inter', name: 'Inter', english: 'Inter', script: 'latin' },
  jetbrains: { id: 'jetbrains', name: 'JetBrains Mono', english: 'JetBrains Mono', script: 'latin' },
  'ibm-plex': { id: 'ibm-plex', name: 'IBM Plex Mono', english: 'IBM Plex Mono', script: 'latin' },
  vt323: { id: 'vt323', name: 'VT323', english: 'VT323', script: 'latin' },
  'press-start': { id: 'press-start', name: 'Press Start 2P', english: 'Press Start 2P', script: 'latin' },
  orbitron: { id: 'orbitron', name: 'Orbitron', english: 'Orbitron', script: 'latin' },
  bungee: { id: 'bungee', name: 'Bungee', english: 'Bungee', script: 'latin' },
  audiowide: { id: 'audiowide', name: 'Audiowide', english: 'Audiowide', script: 'latin' },
  caveat: { id: 'caveat', name: 'Caveat', english: 'Caveat', script: 'latin' },
  kalam: { id: 'kalam', name: 'Kalam', english: 'Kalam', script: 'latin' },
  unifraktur: { id: 'unifraktur', name: 'UnifrakturMaguntia', english: 'UnifrakturMaguntia', script: 'latin' },
}

export const CJK_FONT_IDS = Object.values(FONT_FAMILIES)
  .filter((font) => font.script === 'cjk')
  .map((font) => font.id) as FontCjkId[]

export const LATIN_FONT_IDS = Object.values(FONT_FAMILIES)
  .filter((font) => font.script === 'latin')
  .map((font) => font.id) as FontLatinId[]

export const CJK_FONT_OPTIONS = CJK_FONT_IDS.map((id) => FONT_FAMILIES[id])
export const LATIN_FONT_OPTIONS = LATIN_FONT_IDS.map((id) => FONT_FAMILIES[id])

export type FontPairing = {
  id: FontPairingId
  name: string
  note: string
  fonts: PosterFonts
}

export const FONT_PAIRINGS: Record<FontPairingId, FontPairing> = {
  'huiwen-editorial': {
    id: 'huiwen-editorial',
    name: '汇文编辑体',
    note: '旧印刷 / 报头',
    fonts: {
      titleCjk: 'huiwen',
      titleLatin: 'same',
      categoryCjk: 'huiwen',
      categoryLatin: 'same',
    },
  },
  'zhuque-editorial': {
    id: 'zhuque-editorial',
    name: '朱雀仿宋',
    note: '书卷 / 清瘦',
    fonts: {
      titleCjk: 'zhuque',
      titleLatin: 'same',
      categoryCjk: 'zhuque',
      categoryLatin: 'same',
    },
  },
  'index-song': {
    id: 'index-song',
    name: '名录宋体',
    note: '标题宋 / 分类圆',
    fonts: {
      titleCjk: 'zhuque',
      titleLatin: 'same',
      categoryCjk: 'chill',
      categoryLatin: 'same',
    },
  },
  'gumo-print': {
    id: 'gumo-print',
    name: '古墨做旧',
    note: '重墨 / 斑驳',
    fonts: {
      titleCjk: 'gumo',
      titleLatin: 'same',
      categoryCjk: 'huosong',
      categoryLatin: 'same',
    },
  },
  'newspaper-print': {
    id: 'newspaper-print',
    name: '报纸铅字',
    note: '报头 / 宋体',
    fonts: {
      titleCjk: 'huiwen',
      titleLatin: 'same',
      categoryCjk: 'zhuque',
      categoryLatin: 'same',
    },
  },
  'coverwall-print': {
    id: 'coverwall-print',
    name: '封面汇文',
    note: '片名 / 旧印',
    fonts: {
      titleCjk: 'huiwen',
      titleLatin: 'same',
      categoryCjk: 'zhuque',
      categoryLatin: 'same',
    },
  },
  'shelf-print': {
    id: 'shelf-print',
    name: '书脊宋体',
    note: '书名 / 分类',
    fonts: {
      titleCjk: 'huiwen',
      titleLatin: 'same',
      categoryCjk: 'zhuque',
      categoryLatin: 'same',
    },
  },
  'modern-sans': {
    id: 'modern-sans',
    name: '现代无衬线',
    note: 'Space Grotesk / 圆体',
    fonts: {
      titleCjk: 'chill',
      titleLatin: 'space',
      categoryCjk: 'chill',
      categoryLatin: 'same',
    },
  },
  'soft-round': {
    id: 'soft-round',
    name: '圆润手账',
    note: '轻松 / 亲和',
    fonts: {
      titleCjk: 'chill',
      titleLatin: 'same',
      categoryCjk: 'chill',
      categoryLatin: 'same',
    },
  },
  'brush-note': {
    id: 'brush-note',
    name: '毛笔手写',
    note: '手账 / 便签',
    fonts: {
      titleCjk: 'mashan',
      titleLatin: 'same',
      categoryCjk: 'chill',
      categoryLatin: 'same',
    },
  },
  'todo-note': {
    id: 'todo-note',
    name: '便签手写',
    note: '毛笔 / 文楷',
    fonts: {
      titleCjk: 'mashan',
      titleLatin: 'same',
      categoryCjk: 'lxgw',
      categoryLatin: 'same',
    },
  },
  'mono-terminal': {
    id: 'mono-terminal',
    name: '等宽终端',
    note: 'JetBrains Mono / 代码',
    fonts: {
      titleCjk: 'chill',
      titleLatin: 'jetbrains',
      categoryCjk: 'chill',
      categoryLatin: 'jetbrains',
    },
  },
  'pixel-arcade': {
    id: 'pixel-arcade',
    name: '像素街机',
    note: '8-bit / 点阵',
    fonts: {
      titleCjk: 'pixel',
      titleLatin: 'same',
      categoryCjk: 'pixel',
      categoryLatin: 'same',
    },
  },
  'cyber-display': {
    id: 'cyber-display',
    name: '赛博显示',
    note: 'Orbitron / HUD',
    fonts: {
      titleCjk: 'chill',
      titleLatin: 'orbitron',
      categoryCjk: 'chill',
      categoryLatin: 'jetbrains',
    },
  },
  'brutal-display': {
    id: 'brutal-display',
    name: '粗野显示',
    note: 'Anton / 得意黑',
    fonts: {
      titleCjk: 'smiley',
      titleLatin: 'anton',
      categoryCjk: 'smiley',
      categoryLatin: 'same',
    },
  },
  'y2k-display': {
    id: 'y2k-display',
    name: 'Y2K 未来',
    note: 'Bungee / Audiowide',
    fonts: {
      titleCjk: 'smiley',
      titleLatin: 'bungee',
      categoryCjk: 'chill',
      categoryLatin: 'audiowide',
    },
  },
  'film-poster': {
    id: 'film-poster',
    name: '电影海报',
    note: 'Bebas Neue / 仿宋',
    fonts: {
      titleCjk: 'zhuque',
      titleLatin: 'bebas',
      categoryCjk: 'zhuque',
      categoryLatin: 'same',
    },
  },
  'magazine-serif': {
    id: 'magazine-serif',
    name: '杂志衬线',
    note: 'Playfair / 仿宋',
    fonts: {
      titleCjk: 'zhuque',
      titleLatin: 'playfair',
      categoryCjk: 'zhuque',
      categoryLatin: 'same',
    },
  },
  'tier-bold': {
    id: 'tier-bold',
    name: '榜单粗体',
    note: '得意黑 / 醒目',
    fonts: {
      titleCjk: 'smiley',
      titleLatin: 'same',
      categoryCjk: 'smiley',
      categoryLatin: 'same',
    },
  },
}

export const ALL_FONT_PAIRING_IDS = Object.keys(FONT_PAIRINGS) as FontPairingId[]

export const FONT_PAIRING_OPTIONS = ALL_FONT_PAIRING_IDS.map((id) => FONT_PAIRINGS[id])

export type FontPairingScope = TemplateId | 'tier'

/** 每个模板只保留默认值；所有搭配已对所有模板开放，不再做三选一限制。 */
export const TEMPLATE_FONT_PAIRINGS: Record<
  FontPairingScope,
  { default: FontPairingId; options: FontPairingId[] }
> = {
  elegant: { default: 'huiwen-editorial', options: ALL_FONT_PAIRING_IDS },
  index: { default: 'index-song', options: ALL_FONT_PAIRING_IDS },
  pixel: { default: 'pixel-arcade', options: ALL_FONT_PAIRING_IDS },
  cute: { default: 'soft-round', options: ALL_FONT_PAIRING_IDS },
  magazine: { default: 'magazine-serif', options: ALL_FONT_PAIRING_IDS },
  minimal: { default: 'modern-sans', options: ALL_FONT_PAIRING_IDS },
  cyber: { default: 'cyber-display', options: ALL_FONT_PAIRING_IDS },
  journal: { default: 'brush-note', options: ALL_FONT_PAIRING_IDS },
  brutalist: { default: 'brutal-display', options: ALL_FONT_PAIRING_IDS },
  terminal: { default: 'mono-terminal', options: ALL_FONT_PAIRING_IDS },
  y2k: { default: 'y2k-display', options: ALL_FONT_PAIRING_IDS },
  film: { default: 'film-poster', options: ALL_FONT_PAIRING_IDS },
  newspaper: { default: 'newspaper-print', options: ALL_FONT_PAIRING_IDS },
  receipt: { default: 'mono-terminal', options: ALL_FONT_PAIRING_IDS },
  todo: { default: 'todo-note', options: ALL_FONT_PAIRING_IDS },
  coverWall: { default: 'coverwall-print', options: ALL_FONT_PAIRING_IDS },
  shelf: { default: 'shelf-print', options: ALL_FONT_PAIRING_IDS },
  tier: { default: 'tier-bold', options: ALL_FONT_PAIRING_IDS },
}

export function fontPairingScope(doc: { kind: ContentKind; templateId: TemplateId }): FontPairingScope {
  return doc.kind === 'tier' ? 'tier' : doc.templateId
}

export function defaultFontPairing(scope: FontPairingScope): FontPairingId {
  return TEMPLATE_FONT_PAIRINGS[scope].default
}

/** 只校验搭配 id 是否存在；不再按模板裁掉其他搭配。 */
export function sanitizeFontPairing(
  value: unknown,
  scope: FontPairingScope,
): FontPairingId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(FONT_PAIRINGS, value)
    ? (value as FontPairingId)
    : defaultFontPairing(scope)
}

export function getFontPairing(
  value: FontPairingId | undefined,
  scope: FontPairingScope,
): FontPairing {
  return FONT_PAIRINGS[sanitizeFontPairing(value, scope)]
}

function isCjkId(value: unknown): value is FontCjkId {
  return typeof value === 'string' && value in FONT_STACKS && CJK_FONT_IDS.includes(value as FontCjkId)
}

function isLatinChoice(value: unknown): value is FontLatinChoice {
  return value === 'same' || (typeof value === 'string' && LATIN_FONT_IDS.includes(value as FontLatinId))
}

/**
 * 把项目文件里的自定义字体收敛到合法值。
 * 没带 fonts 的旧文档返回 undefined，继续使用 fontPairing 的默认值。
 */
export function sanitizePosterFonts(
  value: unknown,
  fallback: PosterFonts,
): PosterFonts | undefined {
  if (!value || typeof value !== 'object') return undefined
  const raw = value as Record<string, unknown>
  const next: PosterFonts = {
    titleCjk: isCjkId(raw.titleCjk) ? raw.titleCjk : fallback.titleCjk,
    titleLatin: isLatinChoice(raw.titleLatin) ? raw.titleLatin : fallback.titleLatin,
    categoryCjk: isCjkId(raw.categoryCjk) ? raw.categoryCjk : fallback.categoryCjk,
    categoryLatin: isLatinChoice(raw.categoryLatin)
      ? raw.categoryLatin
      : fallback.categoryLatin,
  }
  const touched =
    isCjkId(raw.titleCjk) ||
    isLatinChoice(raw.titleLatin) ||
    isCjkId(raw.categoryCjk) ||
    isLatinChoice(raw.categoryLatin)
  return touched ? next : undefined
}

export function getPosterFonts(doc: {
  fontPairing: FontPairingId | undefined
  fonts?: PosterFonts
  kind: ContentKind
  templateId: TemplateId
}): PosterFonts {
  const pairing = getFontPairing(doc.fontPairing, fontPairingScope(doc))
  return sanitizePosterFonts(doc.fonts, pairing.fonts) ?? pairing.fonts
}

/** 把中文和西文合成一条 font-family：西文优先，中文兜底。 */
export function fontChoiceStack(cjk: FontCjkId, latin: FontLatinChoice): string {
  const cjkStack = FONT_STACKS[cjk]
  return latin === 'same' ? cjkStack : `${FONT_STACKS[latin]}, ${cjkStack}`
}

export function fontRoleStack(fonts: PosterFonts, role: 'title' | 'category'): string {
  return role === 'title'
    ? fontChoiceStack(fonts.titleCjk, fonts.titleLatin)
    : fontChoiceStack(fonts.categoryCjk, fonts.categoryLatin)
}
