import type { ContentKind, TemplateId } from '../types'
import type { RatioId } from './ratios'

/**
 * 模板的静态排版契约。
 *
 * 这些信息原先分散在三处，改一处忘一处就会出问题：
 *  - `lib/layout.ts` 的 `FLOW_CHROME`（流程式模板的标题区/页脚占位）；
 *  - `store/posterStore.ts` 里判断「纸面模板」的模板 id 数组；
 *  - `panels/TemplatePanel.tsx` 里「备注只在哪些模板展示」的文案。
 *
 * 集中到这里之后，新增模板只需要补一条记录，三处自动生效。
 * 单独成文件而不是放进 `templates.ts`，是为了避免 `templates.ts ↔ layout.ts`
 * 的循环依赖（模板要算布局，布局要读模板参数）。
 */
export type TemplateLayoutKind = 'absolute' | 'flow'

export type TemplateChrome = {
  /**
   * absolute：模板自己用 `left/top` 绝对定位（雅致、名录），
   * 行距与首行 Y 由 doc 直接控制；
   * flow：模板用 CSS Grid 自上而下排版，`computeFit` 只负责推导图标大小。
   */
  layout: TemplateLayoutKind
  /** 标题区高度（设计像素），flow 模板计算可用高度时扣除 */
  top: number
  /** 页脚与底部留白（设计像素） */
  bottom: number
  /** 分类标题与图标之间的额外间距 */
  labelGap: number
  /** 纸面模板：纸面不透明，护栏按纸色推文字色，不跟背景明暗走 */
  paper: boolean
  /**
   * 纸面装裱方式（SPEC `docs/spec/style-consistency.md` §3.2）。
   *
   * - `full`：纸面铺满画布，纸外不露背景；
   * - `mat`：装饰性卡纸，保留一圈留边但**必须不透明**，并带投影，读起来像装裱而不是「图没铺满」；
   * - `sheet`：一张纸居中放在画布上（小票、便签），纸外四周露背景。不透明度同样要 ≥0.99，
   *   覆盖面积允许 15%–85%；这是「本来就没打算铺满」，不是漏铺。
   *
   * 未填时按 `paper` 推断：`paper` 且未填 → `mat`。
   */
  paperFill?: 'full' | 'mat' | 'sheet'
  /** 纸色：用于对比度护栏推算表面亮度，也用于 mat 投影的取色 */
  paperColor?: string
  /** mat 留边，占画布短边比例（会被 `--paper-margin` 上限钳制，避免竖版纸面被挤小） */
  paperMargin?: number
  /**
   * 页脚落点（SPEC §3.3）。
   *
   * - `auto`（默认）：渲染层在 `Poster` 里画一条统一页脚，落在安全区内；
   * - inside：模板自带版式已经给页脚留了位置，由模板把共享的 `<PosterFooter>`
   *   放进自己的流里，避免固定定位盖住最后一行内容。17 个模板里 15 个是 inside
   *   （只有雅致、可爱走 `auto`），榜单 Tier 也走 inside。
   *
   * 两种都是同一份实现，区别只在「谁来定位」。
   */
  footerPlacement?: 'auto' | 'inside'
  /** 是否支持在海报上展示评分/标签/备注 */
  supportsMeta: boolean
  /**
   * 该模板的网格列数不受 `doc.columns` 控制（例如终端模板是「两栏分类 + 竖排清单」）。
   * 面板据此隐藏「每行图标数」滑块，避免出现拖动无反应的控件。
   */
  columnsLocked: boolean
  /** 该模板效果最好的画幅，只在面板上作为提示展示 */
  recommendedRatio?: RatioId
  /**
   * 这套模板「设计目标」的内容类型。
   *
   * 不在列表里的组合仍然可以渲染（内容不会丢），但版式会降级：
   * 书单的 2:3 封面会被压成方形图标、清单的勾选框不显示。
   * 风格面板据此标「适配」与提示，避免用户把降级当成 bug。
   */
  kinds: ContentKind[]
}

const APPS = ['apps', 'creators'] as const

export const TEMPLATE_CHROME: Record<TemplateId, TemplateChrome> = {
  elegant: {
    layout: 'absolute',
    top: 0,
    bottom: 0,
    labelGap: 0,
    paper: false,
    supportsMeta: false,
    columnsLocked: false,
    kinds: [...APPS],
  },
  index: {
    layout: 'absolute',
    top: 430,
    bottom: 96,
    labelGap: 14,
    paper: false,
    footerPlacement: 'inside',
    supportsMeta: true,
    columnsLocked: false,
    recommendedRatio: '4:5',
    kinds: ['creators'],
  },
  pixel: {
    layout: 'flow',
    top: 208,
    bottom: 58,
    labelGap: 8,
    paper: false,
    footerPlacement: 'inside',
    supportsMeta: false,
    columnsLocked: false,
    kinds: [...APPS],
  },
  cute: {
    layout: 'flow',
    top: 210,
    bottom: 90,
    labelGap: 10,
    paper: true,
    paperFill: 'mat',
    paperColor: '#fffbf8',
    paperMargin: 0.042,
    supportsMeta: false,
    columnsLocked: false,
    kinds: [...APPS],
  },
  magazine: {
    layout: 'flow',
    top: 150,
    bottom: 100,
    labelGap: 8,
    paper: true,
    paperFill: 'mat',
    paperColor: '#f6efe2',
    paperMargin: 0.038,
    footerPlacement: 'inside',
    supportsMeta: true,
    columnsLocked: false,
    kinds: [...APPS],
  },
  minimal: {
    layout: 'flow',
    top: 190,
    bottom: 96,
    labelGap: 10,
    paper: true,
    paperFill: 'full',
    paperColor: '#fcfcf9',
    paperMargin: 0,
    footerPlacement: 'inside',
    supportsMeta: true,
    columnsLocked: false,
    kinds: [...APPS],
  },
  cyber: {
    layout: 'flow',
    top: 214,
    bottom: 76,
    labelGap: 10,
    paper: false,
    footerPlacement: 'inside',
    supportsMeta: false,
    columnsLocked: false,
    kinds: [...APPS],
  },
  journal: {
    layout: 'flow',
    top: 224,
    bottom: 96,
    labelGap: 12,
    paper: true,
    paperFill: 'full',
    paperColor: '#f6efdf',
    paperMargin: 0,
    footerPlacement: 'inside',
    supportsMeta: true,
    columnsLocked: false,
    kinds: [...APPS],
  },
  brutalist: {
    layout: 'flow',
    top: 196,
    bottom: 92,
    labelGap: 10,
    paper: true,
    paperFill: 'mat',
    paperColor: '#f3f0e6',
    paperMargin: 0.03,
    footerPlacement: 'inside',
    supportsMeta: false,
    columnsLocked: false,
    kinds: [...APPS],
  },
  terminal: {
    layout: 'flow',
    top: 214,
    bottom: 82,
    labelGap: 8,
    paper: true,
    paperFill: 'mat',
    paperColor: '#0b1410',
    paperMargin: 0.036,
    footerPlacement: 'inside',
    supportsMeta: true,
    columnsLocked: true,
    kinds: [...APPS],
  },
  y2k: {
    layout: 'flow',
    top: 226,
    bottom: 92,
    labelGap: 10,
    paper: false,
    footerPlacement: 'inside',
    supportsMeta: false,
    columnsLocked: false,
    kinds: [...APPS],
  },
  film: {
    layout: 'flow',
    top: 218,
    bottom: 100,
    labelGap: 10,
    paper: false,
    footerPlacement: 'inside',
    supportsMeta: true,
    columnsLocked: false,
    kinds: [...APPS],
  },
  newspaper: {
    layout: 'flow',
    top: 300,
    bottom: 96,
    labelGap: 8,
    paper: true,
    paperFill: 'mat',
    paperColor: '#f0e7d5',
    paperMargin: 0.026,
    footerPlacement: 'inside',
    supportsMeta: true,
    columnsLocked: false,
    kinds: [...APPS],
  },
  receipt: {
    layout: 'flow',
    top: 250,
    bottom: 150,
    labelGap: 6,
    paper: true,
    paperFill: 'sheet',
    paperColor: '#f6f2e7',
    paperMargin: 0,
    footerPlacement: 'inside',
    supportsMeta: true,
    columnsLocked: true,
    recommendedRatio: '9:16',
    kinds: ['list'],
  },
  todo: {
    layout: 'flow',
    top: 240,
    bottom: 120,
    labelGap: 8,
    paper: true,
    paperFill: 'sheet',
    paperColor: '#d8cdb2',
    paperMargin: 0,
    footerPlacement: 'inside',
    supportsMeta: true,
    columnsLocked: true,
    recommendedRatio: '4:5',
    kinds: ['list'],
  },
  coverWall: {
    layout: 'flow',
    top: 180,
    bottom: 90,
    labelGap: 12,
    paper: false,
    footerPlacement: 'inside',
    supportsMeta: true,
    columnsLocked: true,
    recommendedRatio: '4:5',
    kinds: ['films', 'music'],
  },
  shelf: {
    layout: 'flow',
    top: 190,
    bottom: 90,
    labelGap: 12,
    // 货架没有不透明纸层：背景图上只有一层随墨色自适应的罩层（`.tpl-shelf` 的
    // `--shelf-scrim`），所以对比度必须按背景算，不能按纸色算（审查报告 §9.2 第 4 条）。
    paper: false,
    footerPlacement: 'inside',
    supportsMeta: true,
    columnsLocked: true,
    recommendedRatio: '16:9',
    kinds: ['books'],
  },
}

export function templateChrome(id: TemplateId): TemplateChrome {
  return TEMPLATE_CHROME[id] ?? TEMPLATE_CHROME.elegant
}

/** 某套模板是否完整支持这类内容（遍历风格面板、AI brief 提示共用）。 */
export function templateSupports(id: TemplateId, kind: ContentKind): boolean {
  return templateChrome(id).kinds.includes(kind)
}
