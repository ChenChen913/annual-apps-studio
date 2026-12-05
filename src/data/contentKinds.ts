import type { ContentKind, PosterDoc, TemplateId } from '../types'
import { createAiIndexDoc } from './aiIndex'
import { createDefaultDoc } from './defaultProject'
import { createTierBlankDoc, createTierDoc } from './tierSample'
import { createListBlankDoc, createListDoc } from './listSample'
import {
  createBooksBlankDoc,
  createBooksDoc,
  createFilmsBlankDoc,
  createFilmsDoc,
  createMusicBlankDoc,
  createMusicDoc,
} from './workSample'
import { uid } from '../lib/id'

/**
 * 内容类型注册表（P1）。
 *
 * 每种内容只描述「有哪些字段、叫什么、默认怎么建」，不描述「长什么样」——
 * 视觉交给风格与版式。`layouts` 是允许/已声明的版式，`recommendedThemes`
 * 是完整支持的风格；非推荐组合仍可选，只在 UI 标「需微调」，不拦截。
 */
export type ContentLayoutId = 'grid' | 'index' | 'tier' | 'list' | 'coverWall' | 'shelf'

export type ContentKindSpec = {
  id: ContentKind
  name: string
  summary: string
  /** 该内容声明支持的版式；非声明版式仍可渲染，但会标为需手动微调 */
  layouts: ContentLayoutId[]
  /** 完整支持该内容的风格；第一项通常是默认版式 */
  recommendedThemes: TemplateId[]
  /** 不传 template 时使用的风格 */
  defaultTemplate: TemplateId
  /** 分组名词：分类 / 分档 */
  sectionLabel: string
  /** 条目名词：软件 / 条目 */
  entryLabel: string
  /** 备注字段的标题与上限 */
  noteLabel: string
  noteMax: number
  notePlaceholder: string
  showRating: boolean
  /** 是否允许「信息站」分类（显示名称 + 网址） */
  showSiteUrl: boolean
  /** 清单类内容：条目带勾选框 */
  showChecklist: boolean
  /** 作品类内容：条目带封面 */
  showCover: boolean
  /** 作品类内容：副标题字段（导演 / 作者 / 歌手） */
  showSubtitle: boolean
  subtitleLabel: string
  sampleLabel: string
  createSample: () => PosterDoc
  createBlank: () => PosterDoc
}

function createBlankApps(): PosterDoc {
  return {
    ...createDefaultDoc(),
    title: '我的年度软件',
    categories: [{ id: uid('cat'), name: '新分类', apps: [] }],
  }
}

function createBlankCreators(): PosterDoc {
  return {
    ...createAiIndexDoc(),
    title: '我的名录',
    categories: [{ id: uid('cat'), name: '新分类', apps: [] }],
  }
}

export const CONTENT_KINDS: Record<ContentKind, ContentKindSpec> = {
  apps: {
    id: 'apps',
    name: '年度软件',
    summary: '图标网格 · 分类 + 软件 + 评分',
    layouts: ['grid'],
    recommendedThemes: [
      'elegant',
      'pixel',
      'cute',
      'magazine',
      'minimal',
      'cyber',
      'journal',
      'brutalist',
      'terminal',
      'y2k',
      'film',
      'newspaper',
    ],
    defaultTemplate: 'elegant',
    sectionLabel: '分类',
    entryLabel: '软件',
    noteLabel: '备注',
    noteMax: 90,
    notePlaceholder: '一句话记住它，例如：每天开机第一个打开',
    showRating: true,
    showSiteUrl: false,
    showChecklist: false,
    showCover: false,
    showSubtitle: false,
    subtitleLabel: '',
    sampleLabel: '新建软件海报',
    createSample: createDefaultDoc,
    createBlank: createBlankApps,
  },
  creators: {
    id: 'creators',
    name: 'AI 创作者与信息源',
    summary: '索引网格 · 头像 + 平台 / 网址',
    layouts: ['index', 'grid'],
    recommendedThemes: ['index'],
    defaultTemplate: 'index',
    sectionLabel: '分类',
    entryLabel: '条目',
    noteLabel: '备注 / 网址',
    noteMax: 90,
    notePlaceholder: '例如：B站 · 抖音，或 www.reddit.com',
    showRating: false,
    showSiteUrl: true,
    showChecklist: false,
    showCover: false,
    showSubtitle: false,
    subtitleLabel: '',
    sampleLabel: '载入示例',
    createSample: createAiIndexDoc,
    createBlank: createBlankCreators,
  },
  tier: {
    id: 'tier',
    name: '年度榜单',
    summary: '分档排布 · S/A/B/C + 一句话理由',
    layouts: ['tier'],
    recommendedThemes: ['minimal'],
    defaultTemplate: 'minimal',
    sectionLabel: '分档',
    entryLabel: '条目',
    noteLabel: '一句话理由',
    noteMax: 30,
    notePlaceholder: '为什么放这一档？例如：改稿不乱动结构',
    showRating: false,
    showSiteUrl: false,
    showChecklist: false,
    showCover: false,
    showSubtitle: false,
    subtitleLabel: '',
    sampleLabel: '载入示例',
    createSample: createTierDoc,
    createBlank: createTierBlankDoc,
  },
  list: {
    id: 'list',
    name: '清单 / 待办',
    summary: '单列行式 · 勾选 + 备注',
    layouts: ['list'],
    recommendedThemes: ['todo', 'receipt'],
    defaultTemplate: 'todo',
    sectionLabel: '分组',
    entryLabel: '条目',
    noteLabel: '备注',
    noteMax: 60,
    notePlaceholder: '写一句备注，例如：等降价再买',
    showRating: false,
    showSiteUrl: false,
    showChecklist: true,
    showCover: false,
    showSubtitle: false,
    subtitleLabel: '',
    sampleLabel: '载入示例',
    createSample: createListDoc,
    createBlank: createListBlankDoc,
  },
  films: {
    id: 'films',
    name: '年度片单',
    summary: '封面墙 · 海报 + 导演 / 评分',
    layouts: ['coverWall', 'grid'],
    recommendedThemes: ['coverWall'],
    defaultTemplate: 'coverWall',
    sectionLabel: '分组',
    entryLabel: '电影',
    noteLabel: '一句话推荐',
    noteMax: 60,
    notePlaceholder: '为什么值得看？例如：声音比画面更让人不安',
    showRating: true,
    showSiteUrl: false,
    showChecklist: false,
    showCover: true,
    showSubtitle: true,
    subtitleLabel: '导演',
    sampleLabel: '载入示例',
    createSample: createFilmsDoc,
    createBlank: createFilmsBlankDoc,
  },
  books: {
    id: 'books',
    name: '年度书单',
    summary: '书脊货架 · 封面 + 作者 / 评分',
    layouts: ['shelf', 'grid'],
    recommendedThemes: ['shelf'],
    defaultTemplate: 'shelf',
    sectionLabel: '分组',
    entryLabel: '书',
    noteLabel: '一句话推荐',
    noteMax: 60,
    notePlaceholder: '为什么值得读？例如：短，但余味很长',
    showRating: true,
    showSiteUrl: false,
    showChecklist: false,
    showCover: true,
    showSubtitle: true,
    subtitleLabel: '作者',
    sampleLabel: '载入示例',
    createSample: createBooksDoc,
    createBlank: createBooksBlankDoc,
  },
  music: {
    id: 'music',
    name: '年度音乐',
    summary: '封面墙 · 专辑 + 歌手',
    layouts: ['coverWall', 'grid'],
    recommendedThemes: ['coverWall'],
    defaultTemplate: 'coverWall',
    sectionLabel: '分组',
    entryLabel: '专辑',
    noteLabel: '一句话推荐',
    noteMax: 60,
    notePlaceholder: '适合什么时候听？例如：适合深夜，也适合长途',
    showRating: false,
    showSiteUrl: false,
    showChecklist: false,
    showCover: true,
    showSubtitle: true,
    subtitleLabel: '歌手',
    sampleLabel: '载入示例',
    createSample: createMusicDoc,
    createBlank: createMusicBlankDoc,
  },
}

export const CONTENT_KIND_LIST: ContentKindSpec[] = [
  CONTENT_KINDS.apps,
  CONTENT_KINDS.creators,
  CONTENT_KINDS.tier,
  CONTENT_KINDS.list,
  CONTENT_KINDS.films,
  CONTENT_KINDS.books,
  CONTENT_KINDS.music,
]

export function contentKind(kind: ContentKind): ContentKindSpec {
  return CONTENT_KINDS[kind] ?? CONTENT_KINDS.apps
}
