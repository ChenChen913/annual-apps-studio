import type { RatioId } from './ratios'
import { getCanvas, getLayoutBounds, RATIO_COLUMNS, RATIO_FRAME } from './ratios'
import { TEMPLATE_CHROME, type TemplateChrome } from './templateChrome'
import { createDefaultFooter, currentYear } from './defaultProject'
import { defaultFontPairing } from './fonts'
import { computeFit, countRows } from '../lib/layout'
import type { Category, PosterDoc, TemplateId } from '../types'

export type TemplateDefaults = {
  columns: number
  color: string
  dim: number
  shadow: boolean
  titleSize: number
  catSize: number
  nameSize: number
  iconSize: number
  gapX: number
  gapY: number
  startX: number
  startY: number
}

/**
 * 排版字段（SPEC `docs/spec/style-consistency.md` §6 边界）。
 *
 * `resolveTemplateLayout` 只返回这一组：切换画幅 / 导出预设 / 自动适配只允许改排版，
 * 文字色、压暗、阴影由 `applyTemplate` 显式决定。否则用户在 4:5 调好的颜色
 * 会在切到 9:16 时被模板默认值静默覆盖（审查报告 P0-1）。
 */
export type TemplateLayout = Omit<TemplateDefaults, 'color' | 'dim' | 'shadow'>

function toLayout(layout: TemplateDefaults): TemplateLayout {
  return {
    columns: layout.columns,
    titleSize: layout.titleSize,
    catSize: layout.catSize,
    nameSize: layout.nameSize,
    iconSize: layout.iconSize,
    gapX: layout.gapX,
    gapY: layout.gapY,
    startX: layout.startX,
    startY: layout.startY,
  }
}

type TemplateSeed = {
  id: TemplateId
  name: string
  english: string
  description: string
  tags: string[]
  recommendBg: string
  recommendBgName: string
  defaults: TemplateDefaults
}

export type TemplateDefinition = TemplateSeed & { chrome: TemplateChrome }

const TEMPLATE_SEEDS: TemplateSeed[] = [
  {
    id: 'elegant',
    name: '雅致',
    english: 'ELEGANT',
    description: '雾林留白，汇文明朝体题字。',
    tags: ['默认', '夜灯'],
    recommendBg: 'studio-ridge',
    recommendBgName: '杉林入暮',
    defaults: {
      columns: 6,
      color: '#ffffff',
      dim: 16,
      shadow: true,
      titleSize: 78,
      catSize: 31,
      nameSize: 16,
      iconSize: 100,
      gapX: 232,
      gapY: 160,
      startX: 248,
      startY: 210,
    },
  },
  {
    id: 'index',
    name: '名录',
    english: 'INDEX',
    description: '分类网格与站点目录，按画幅分栏，分别统计人数和站点数。',
    tags: ['AI', '名录', '可编辑'],
    recommendBg: 'photo-forestfog',
    recommendBgName: '雾锁林海',
    defaults: {
      columns: 8,
      color: '#ffffff',
      dim: 30,
      shadow: true,
      titleSize: 82,
      catSize: 32,
      nameSize: 16,
      iconSize: 88,
      gapX: 176,
      gapY: 166,
      startX: 88,
      startY: 310,
    },
  },
  {
    id: 'pixel',
    name: '像素',
    english: 'PIXEL',
    description: '月夜山谷，琥珀编号与像素物品栏。',
    tags: ['复古', '游戏'],
    recommendBg: 'studio-orbit',
    recommendBgName: '月下小町',
    defaults: {
      columns: 6,
      color: '#eaf6ff',
      dim: 20,
      shadow: false,
      titleSize: 64,
      catSize: 22,
      nameSize: 14,
      iconSize: 84,
      gapX: 232,
      gapY: 164,
      startX: 248,
      startY: 254,
    },
  },
  {
    id: 'cute',
    name: '可爱',
    english: 'CUTE',
    description: '手绘小兔与四色便签，衬以春野花田。',
    tags: ['贴纸', '手账'],
    recommendBg: 'studio-meadow',
    recommendBgName: '南法春野',
    defaults: {
      columns: 5,
      color: '#4c3b45',
      dim: 0,
      shadow: false,
      titleSize: 68,
      catSize: 22,
      nameSize: 14,
      iconSize: 74,
      gapX: 232,
      gapY: 164,
      startX: 248,
      startY: 254,
    },
  },
  {
    id: 'magazine',
    name: '杂志',
    english: 'MAGAZINE',
    description: '朱红版画与衬线刊名，横版独立题头。',
    tags: ['封面', '编辑'],
    recommendBg: 'studio-linen',
    recommendBgName: '枫影和纸',
    defaults: {
      columns: 5,
      color: '#232a25',
      dim: 20,
      shadow: false,
      titleSize: 96,
      catSize: 20,
      nameSize: 14,
      iconSize: 96,
      gapX: 232,
      gapY: 164,
      startX: 248,
      startY: 254,
    },
  },
  {
    id: 'minimal',
    name: '极简',
    english: 'MINIMAL',
    description: '蓝色索引、留白和细线，让名称与图标并排。',
    tags: ['白', '秩序'],
    recommendBg: 'paper',
    recommendBgName: '米白纸',
    defaults: {
      columns: 5,
      color: '#232a25',
      dim: 0,
      shadow: false,
      titleSize: 62,
      catSize: 17,
      nameSize: 13,
      iconSize: 92,
      gapX: 232,
      gapY: 164,
      startX: 248,
      startY: 254,
    },
  },
  {
    id: 'cyber',
    name: '赛博',
    english: 'CYBER',
    description: '冷光玻璃与频谱标记，分区展示。',
    tags: ['终端', '霓虹'],
    recommendBg: 'studio-flux',
    recommendBgName: '蓝调折光',
    defaults: {
      columns: 5,
      color: '#c9fff3',
      dim: 38,
      shadow: false,
      titleSize: 60,
      catSize: 20,
      nameSize: 14,
      iconSize: 78,
      gapX: 232,
      gapY: 164,
      startX: 248,
      startY: 254,
    },
  },
  {
    id: 'journal',
    name: '手账',
    english: 'JOURNAL',
    description: '手写题头、花枝和纸胶带拼贴。',
    tags: ['纸张', '贴纸'],
    recommendBg: 'paper',
    recommendBgName: '米白纸',
    defaults: {
      columns: 5,
      color: '#4a3b33',
      dim: 0,
      shadow: true,
      titleSize: 72,
      catSize: 23,
      nameSize: 14,
      iconSize: 84,
      gapX: 232,
      gapY: 164,
      startX: 248,
      startY: 254,
    },
  },
  {
    id: 'brutalist',
    name: '新粗野',
    english: 'BRUTAL',
    description: '柠檬黄版面、黑体大字与钢印式序号。',
    tags: ['高饱和', '潮流'],
    recommendBg: 'blush',
    recommendBgName: '浅粉',
    defaults: {
      columns: 5,
      color: '#17150f',
      dim: 0,
      shadow: false,
      titleSize: 78,
      catSize: 22,
      nameSize: 14,
      iconSize: 80,
      gapX: 232,
      gapY: 164,
      startX: 248,
      startY: 254,
    },
  },
  {
    id: 'terminal',
    name: '终端',
    english: 'TERMINAL',
    description: '深绿底、命令提示符与连续行号。',
    tags: ['开发者', 'CLI'],
    recommendBg: 'ink',
    recommendBgName: '墨黑',
    defaults: {
      columns: 5,
      color: '#9dffbf',
      dim: 45,
      shadow: false,
      titleSize: 54,
      catSize: 19,
      nameSize: 15,
      iconSize: 52,
      gapX: 232,
      gapY: 164,
      startX: 248,
      startY: 254,
    },
  },
  {
    id: 'y2k',
    name: 'Y2K',
    english: 'Y2K',
    description: '银紫唱片与曲目式分组，编号跟随排序。',
    tags: ['千禧', '金属'],
    recommendBg: 'design-mesh',
    recommendBgName: '极光网格',
    defaults: {
      columns: 5,
      color: '#f6f9ff',
      dim: 26,
      shadow: true,
      titleSize: 76,
      catSize: 24,
      nameSize: 14,
      iconSize: 68,
      gapX: 232,
      gapY: 164,
      startX: 248,
      startY: 254,
    },
  },
  {
    id: 'film',
    name: '电影',
    english: 'FILM',
    description: '背景大图与片尾名单式分组，横版题头靠左下。',
    tags: ['银幕', '大片'],
    recommendBg: 'studio-tide',
    recommendBgName: '暮色归帆',
    defaults: {
      columns: 5,
      color: '#f3ecd9',
      dim: 13,
      shadow: false,
      titleSize: 78,
      catSize: 18,
      nameSize: 12,
      iconSize: 72,
      gapX: 232,
      gapY: 164,
      startX: 248,
      startY: 254,
    },
  },
  {
    id: 'newspaper',
    name: '报纸',
    english: 'PRESS',
    description: '双线报头、新闻纸与分栏，按原顺序排成特刊。',
    tags: ['纸张', '分栏'],
    recommendBg: 'paper',
    recommendBgName: '米白纸',
    defaults: {
      columns: 5,
      color: '#241f1a',
      dim: 6,
      shadow: false,
      titleSize: 96,
      catSize: 20,
      nameSize: 13,
      iconSize: 70,
      gapX: 232,
      gapY: 164,
      startX: 248,
      startY: 254,
    },
  },
  {
    id: 'receipt',
    name: '热敏小票',
    english: 'RECEIPT',
    description: '等宽字、点线与撕边，票尾汇总完成数和剩余项。',
    tags: ['清单', '纸感'],
    recommendBg: 'paper',
    recommendBgName: '米白纸',
    defaults: {
      columns: 1,
      color: '#2b2a26',
      dim: 0,
      shadow: false,
      titleSize: 64,
      catSize: 20,
      nameSize: 17,
      iconSize: 48,
      gapX: 0,
      gapY: 120,
      startX: 80,
      startY: 240,
    },
  },
  {
    id: 'todo',
    name: '待办便签',
    english: 'TODO',
    description: '奶油纸张配松绿进度条，完成后划去名称。',
    tags: ['清单', '便签'],
    recommendBg: 'paper',
    recommendBgName: '米白纸',
    defaults: {
      columns: 1,
      color: '#3a3226',
      dim: 0,
      shadow: false,
      titleSize: 66,
      catSize: 22,
      nameSize: 18,
      iconSize: 48,
      gapX: 0,
      gapY: 120,
      startX: 80,
      startY: 230,
    },
  },
  {
    id: 'coverWall',
    name: '封面墙',
    english: 'COVER WALL',
    description: '保留分组与焦点，电影用 2∶3 海报，音乐用方形封面。',
    tags: ['作品', '封面'],
    recommendBg: 'midnight',
    recommendBgName: '午夜蓝',
    defaults: {
      columns: 5,
      color: '#f4f0e6',
      dim: 0,
      shadow: false,
      titleSize: 78,
      catSize: 20,
      nameSize: 16,
      iconSize: 120,
      gapX: 240,
      gapY: 340,
      startX: 88,
      startY: 180,
    },
  },
  {
    id: 'shelf',
    name: '书脊货架',
    english: 'SHELF',
    description: '分组书架配编号书目，同页显示完整书名与作者。',
    tags: ['作品', '书'],
    recommendBg: 'paper',
    recommendBgName: '米白纸',
    defaults: {
      columns: 5,
      color: '#2a241c',
      dim: 0,
      shadow: false,
      titleSize: 74,
      catSize: 24,
      nameSize: 14,
      iconSize: 120,
      gapX: 240,
      gapY: 300,
      startX: 90,
      startY: 190,
    },
  },
]

/** 模板元信息 = 模板自身的默认值 + 静态排版契约（chrome）。新增模板只需补一条 seed。 */
export const TEMPLATES: TemplateDefinition[] = TEMPLATE_SEEDS.map((seed) => ({
  ...seed,
  chrome: TEMPLATE_CHROME[seed.id],
}))

/**
 * 视觉风格列表：不含 index。
 * 「名录」是一类内容（AI 创作者与信息源），不是风格；入口在「内容 → 内容类型」。
 * 见 docs/content-model.md 的 P0。
 */
export const THEMES: TemplateDefinition[] = TEMPLATES.filter((template) => template.id !== 'index')

export const TEMPLATE_MAP = new Map(TEMPLATES.map((template) => [template.id, template]))

export function getTemplate(id: TemplateId): TemplateDefinition {
  return TEMPLATE_MAP.get(id) ?? TEMPLATES[0]
}

/**
 * 模板切换或画幅切换时，套用当前画幅下的默认排版。
 *
 * 旧实现只给「雅致」写了逐画幅坐标，其余模板无论什么画幅都用 16:9 的固定参数，
 * 竖版会出现标题下方留白过大、内容被裁切。这里统一按画布尺寸与当前内容行数推导。
 */
export function resolveTemplateLayout(
  id: TemplateId,
  ratio: RatioId,
  categories?: Category[],
): TemplateLayout {
  const template = getTemplate(id)
  const canvas = getCanvas(ratio)
  const frame = RATIO_FRAME[ratio]
  const scale = Math.min(1.06, Math.max(0.72, canvas.width / 1600))

  const columns =
    id === 'index'
      ? ({ '16:9': 8, '4:5': 8, '3:4': 6, '1:1': 7, '9:16': 5, '2:3': 5 } as Record<RatioId, number>)[ratio]
      : id === 'receipt' || id === 'todo'
        ? 1
        : Math.min(8, Math.max(3, RATIO_COLUMNS[ratio]))
  // 字号下限来自 SPEC §3.4：1600 宽基准下标题 64 / 分类 20 / 条目名 18，按画布宽度折算
  const bounds = getLayoutBounds(ratio)
  const titleSize = Math.max(bounds.titleSize[0], Math.round(template.defaults.titleSize * scale))
  const catSize = Math.max(bounds.catSize[0], Math.round(template.defaults.catSize * scale))
  const nameSize = Math.max(bounds.nameSize[0], Math.round(template.defaults.nameSize * scale))
  const cellW = (canvas.width - frame.padX * 2) / columns
  const iconSize = Math.min(
    Math.round(template.defaults.iconSize * scale),
    Math.round(cellW * 0.78),
  )
  const startX = id === 'index'
    ? frame.padX
    : Math.round(frame.padX + Math.max(0, cellW * 0.12))
  const startY = id === 'index'
    ? ({ '16:9': 230, '4:5': 310, '3:4': 280, '1:1': 280, '9:16': 250, '2:3': 300 } as Record<RatioId, number>)[ratio]
    : Math.round(frame.titleY + titleSize * 1.05 + 26)
  const gapX = Math.round(cellW)

  const totalApps = categories?.reduce((total, category) => total + category.apps.length, 0) ?? 0
  const rows = categories
    ? id === 'index'
      ? Math.max(1, Math.ceil(totalApps / columns))
      : countRows(categories, columns)
    : 0
  const available = canvas.height - startY - frame.bottom
  const perRow = rows ? available / rows : 160
  const gapY = Math.round(
    Math.max(iconSize + nameSize * 2 + 30, Math.min(perRow, iconSize + nameSize * 2 + 168)),
  )

  const base: TemplateDefaults = {
    ...template.defaults,
    columns,
    titleSize,
    catSize,
    nameSize,
    iconSize,
    gapX,
    gapY,
    startX,
    startY,
  }

  // 封面墙 / 书脊货架由组件自己算行列，间距与首行不参与通用网格收敛
  if (id === 'coverWall' || id === 'shelf') {
    return toLayout({
      ...base,
      iconSize: template.defaults.iconSize,
      gapY: template.defaults.gapY,
      startY: template.defaults.startY,
    })
  }

  if (!categories) return toLayout(base)

  const candidate = {
    ...createLayoutDoc(base, ratio, id),
    categories,
  } as PosterDoc
  const fit = computeFit(candidate as PosterDoc)
  return toLayout({
    ...base,
    iconSize: fit.iconSize,
    gapY: fit.gapY,
    startY: id === 'elegant' ? fit.startY : base.startY,
  })
}

function createLayoutDoc(layout: TemplateDefaults, ratio: RatioId, templateId: TemplateId): PosterDoc {
  return {
    schemaVersion: 4,
    kind:
      templateId === 'index'
        ? 'creators'
        : templateId === 'receipt' || templateId === 'todo'
          ? 'list'
          : templateId === 'shelf'
            ? 'books'
            : templateId === 'coverWall'
              ? 'films'
              : 'apps',
    ...layout,
    title: '',
    year: currentYear(),
    footer: createDefaultFooter(),
    templateId,
    fontPairing: defaultFontPairing(templateId),
    ratio,
    exportFormat: 'png',
    bg: 'forest',
    customBg: null,
    bgZoom: 100,
    bgX: 50,
    bgY: 50,
    bgBlur: 0,
    bgOpacity: 100,
    bgTint: '#0b1220',
    bgTintOpacity: 0,
    names: true,
    showMeta: false,
    iconShape: 'squircle',
    exportScale: 2,
    categories: [],
  }
}
