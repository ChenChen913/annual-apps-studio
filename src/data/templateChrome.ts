import type { TemplateId } from '../types'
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
  /** 浅色纸面模板：切换背景时不自动翻转文字颜色，并压低压暗值 */
  paper: boolean
  /** 是否支持在海报上展示评分/标签/备注 */
  supportsMeta: boolean
  /**
   * 该模板的网格列数不受 `doc.columns` 控制（例如终端模板是「两栏分类 + 竖排清单」）。
   * 面板据此隐藏「每行图标数」滑块，避免出现拖动无反应的控件。
   */
  columnsLocked: boolean
  /** 该模板效果最好的画幅，只在面板上作为提示展示 */
  recommendedRatio?: RatioId
}

export const TEMPLATE_CHROME: Record<TemplateId, TemplateChrome> = {
  elegant: {
    layout: 'absolute',
    top: 0,
    bottom: 0,
    labelGap: 0,
    paper: false,
    supportsMeta: false,
    columnsLocked: false,
  },
  index: {
    layout: 'absolute',
    top: 430,
    bottom: 96,
    labelGap: 14,
    paper: false,
    supportsMeta: true,
    columnsLocked: false,
    recommendedRatio: '4:5',
  },
  pixel: {
    layout: 'flow',
    top: 208,
    bottom: 58,
    labelGap: 8,
    paper: false,
    supportsMeta: false,
    columnsLocked: false,
  },
  cute: {
    layout: 'flow',
    top: 210,
    bottom: 90,
    labelGap: 10,
    paper: true,
    supportsMeta: false,
    columnsLocked: false,
  },
  magazine: {
    layout: 'flow',
    top: 150,
    bottom: 100,
    labelGap: 8,
    paper: true,
    supportsMeta: true,
    columnsLocked: false,
  },
  minimal: {
    layout: 'flow',
    top: 190,
    bottom: 96,
    labelGap: 10,
    paper: true,
    supportsMeta: true,
    columnsLocked: false,
  },
  cyber: {
    layout: 'flow',
    top: 214,
    bottom: 76,
    labelGap: 10,
    paper: false,
    supportsMeta: false,
    columnsLocked: false,
  },
  journal: {
    layout: 'flow',
    top: 224,
    bottom: 96,
    labelGap: 12,
    paper: true,
    supportsMeta: true,
    columnsLocked: false,
  },
  brutalist: {
    layout: 'flow',
    top: 196,
    bottom: 92,
    labelGap: 10,
    paper: true,
    supportsMeta: false,
    columnsLocked: false,
  },
  terminal: {
    layout: 'flow',
    top: 214,
    bottom: 82,
    labelGap: 8,
    paper: true,
    supportsMeta: true,
    columnsLocked: true,
  },
  y2k: {
    layout: 'flow',
    top: 226,
    bottom: 92,
    labelGap: 10,
    paper: false,
    supportsMeta: false,
    columnsLocked: false,
  },
  film: {
    layout: 'flow',
    top: 218,
    bottom: 100,
    labelGap: 10,
    paper: false,
    supportsMeta: true,
    columnsLocked: false,
  },
  newspaper: {
    layout: 'flow',
    top: 300,
    bottom: 96,
    labelGap: 8,
    paper: true,
    supportsMeta: true,
    columnsLocked: false,
  },
  receipt: {
    layout: 'flow',
    top: 250,
    bottom: 150,
    labelGap: 6,
    paper: true,
    supportsMeta: true,
    columnsLocked: true,
    recommendedRatio: '9:16',
  },
  todo: {
    layout: 'flow',
    top: 240,
    bottom: 120,
    labelGap: 8,
    paper: true,
    supportsMeta: true,
    columnsLocked: true,
    recommendedRatio: '4:5',
  },
  coverWall: {
    layout: 'flow',
    top: 180,
    bottom: 90,
    labelGap: 12,
    paper: false,
    supportsMeta: true,
    columnsLocked: true,
    recommendedRatio: '4:5',
  },
  shelf: {
    layout: 'flow',
    top: 190,
    bottom: 90,
    labelGap: 12,
    paper: true,
    supportsMeta: true,
    columnsLocked: true,
    recommendedRatio: '16:9',
  },
}

export function templateChrome(id: TemplateId): TemplateChrome {
  return TEMPLATE_CHROME[id] ?? TEMPLATE_CHROME.elegant
}
