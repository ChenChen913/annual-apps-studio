import type { RatioId } from './data/ratios'

export type TemplateId =
  | 'elegant'
  | 'index'
  | 'pixel'
  | 'cute'
  | 'magazine'
  | 'minimal'
  | 'cyber'
  | 'journal'
  | 'brutalist'
  | 'terminal'
  | 'y2k'
  | 'film'
  | 'newspaper'
  | 'receipt'
  | 'todo'
  | 'coverWall'
  | 'shelf'

export type ExportFormat = 'png' | 'jpg' | 'webp'

/**
 * 内容类型：这张海报在讲什么。
 * P1 落地软件 / 名录 / 榜单 / 清单；P3 接入作品类——电影、书、音乐。
 */
export type ContentKind = 'apps' | 'creators' | 'tier' | 'list' | 'films' | 'books' | 'music'

/** 标题 / 分类的字体搭配预设，具体栈定义在 data/fonts.ts。 */
export type FontPairingId =
  | 'huiwen-editorial'
  | 'zhuque-editorial'
  | 'index-song'
  | 'gumo-print'
  | 'newspaper-print'
  | 'coverwall-print'
  | 'shelf-print'
  | 'modern-sans'
  | 'soft-round'
  | 'brush-note'
  | 'todo-note'
  | 'mono-terminal'
  | 'pixel-arcade'
  | 'cyber-display'
  | 'brutal-display'
  | 'y2k-display'
  | 'film-poster'
  | 'magazine-serif'
  | 'tier-bold'

/** 可用中文字族。每款都有中文字形，换字时不会把标题变成方框。 */
export type FontCjkId =
  | 'lxgw'
  | 'huiwen'
  | 'zhuque'
  | 'chill'
  | 'smiley'
  | 'mashan'
  | 'gumo'
  | 'huosong'
  | 'nanxi'
  | 'pixel'

/** 可用西文 / 数字字族。数字跟随西文字体，不再被动继承中文字体的西文部分。 */
export type FontLatinId =
  | 'bebas'
  | 'anton'
  | 'archivo'
  | 'playfair'
  | 'dm-serif'
  | 'cormorant'
  | 'space'
  | 'inter'
  | 'jetbrains'
  | 'ibm-plex'
  | 'vt323'
  | 'press-start'
  | 'orbitron'
  | 'bungee'
  | 'audiowide'
  | 'caveat'
  | 'kalam'
  | 'unifraktur'

/** same = 英文 / 数字沿用中文字族自带的西文字形。 */
export type FontLatinChoice = FontLatinId | 'same'

export type PosterFonts = {
  titleCjk: FontCjkId
  titleLatin: FontLatinChoice
  categoryCjk: FontCjkId
  categoryLatin: FontLatinChoice
}

export type AppItem = {
  id: string
  name: string
  /** 内置图标库的 id；上传图标时为 null */
  libraryId: string | null
  /** 上传处理后的图片 data URL；使用内置图标时为 null */
  iconSrc: string | null
  note: string
  rating: number
  tags: string[]
  /** 作品类内容：导演 / 作者 / 歌手 */
  subtitle?: string
  /** 作品发布年，留空表示不标 */
  year?: number | null
  /** 封面裁切焦点（0–100，50 为居中） */
  focusX?: number
  focusY?: number
  /** 清单类内容：是否已完成（D5，勾选状态可进导出图） */
  done?: boolean
}

export type Category = {
  id: string
  name: string
  apps: AppItem[]
}

/**
 * 海报文档。schemaVersion 4 引入 kind（内容类型）：名录不再是一种风格，
 * 而是 creators 内容；v3 及更早的文档在 sanitizeDoc 里按 templateId 推导 kind。
 */
/** 海报页脚里的可选文案。留空时对应位置不渲染，换人复用模板时不需要改代码。 */
export type PosterFooter = {
  /** 左下角小字，例如「* 未注明来源的默认去抖音搜索」 */
  note: string
  /** 整理人 / 署名 */
  credit: string
  /** 引导关注文案，例如「欢迎关注我的公众号」 */
  promo: string
  /** 公众号 / 站点名，会加粗显示在 promo 后面 */
  promoName: string
}

export type PosterDoc = {
  schemaVersion: 4
  kind: ContentKind
  title: string
  /** 海报年份。模板里的年份装饰、文件命名都由它派生，不再写死 2026。 */
  year: number
  footer: PosterFooter
  templateId: TemplateId
  /** 标题 / 分类字体搭配；旧文档在 sanitizeDoc 里补当前模板默认值 */
  fontPairing: FontPairingId
  /** 自定义标题 / 分类的中文与西文字体；缺省时完全使用 fontPairing */
  fonts?: PosterFonts
  ratio: RatioId
  exportFormat: ExportFormat
  bg: string
  /** 新建软件海报跟随模板配图，手动选择背景后锁定。 */
  followTemplateBg?: boolean
  customBg: string | null
  dim: number
  /** 背景缩放，100 = 铺满 */
  bgZoom: number
  /** 背景水平位置，0-100（%），50 居中 */
  bgX: number
  /** 背景垂直位置，0-100（%），50 居中 */
  bgY: number
  /** 背景模糊，设计像素 */
  bgBlur: number
  /** 背景不透明度，0-100 */
  bgOpacity: number
  /** 叠色，十六进制 */
  bgTint: string
  /** 叠色强度，0-100 */
  bgTintOpacity: number
  color: string
  names: boolean
  shadow: boolean
  showMeta: boolean
  iconShape: 'squircle' | 'circle'
  columns: number
  iconSize: number
  gapX: number
  gapY: number
  startX: number
  startY: number
  titleSize: number
  catSize: number
  nameSize: number
  exportScale: 1 | 2 | 3
  categories: Category[]
}

/**
 * 项目文件里的一页。
 *
 * P1 过渡结构：页内仍是一整份 `PosterDoc`（内容 / 版式 / 风格 / 画布还没拆开），
 * 这样迁移风险最小；P2 把 doc 拆成 content / layout / style / canvas 时，
 * 页面结构不用再变。
 */
export type PosterPage = {
  id: string
  doc: PosterDoc
}

/**
 * `.yearapps` 项目文件（schemaVersion 4）。
 *
 * D1 决策：一个文件 = 一个项目，可以有多页；P1/P2 的 UI 只渲染 `pages[0]`，
 * P4 再开放页签、批量导出。v3 的单页文件 `{ doc }` 在 sanitizeProject 里包成
 * `pages: [{ id, doc }]`，内容零丢失。
 */
export type PosterProject = {
  kind: 'annual-apps-project'
  schemaVersion: 4
  savedAt: string
  pages: PosterPage[]
  activePageId: string
}

export type CategoryView = {
  id: string
  name: string
  apps: {
    id: string
    name: string
    src: string | null
    note: string
    rating: number
    tags: string[]
    subtitle: string
    focusX: number
    focusY: number
    done: boolean
  }[]
}
