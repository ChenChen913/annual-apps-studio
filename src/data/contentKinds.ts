import type { ContentKind, PosterDoc } from '../types'
import { createAiIndexDoc } from './aiIndex'
import { createDefaultDoc } from './defaultProject'
import { createTierBlankDoc, createTierDoc } from './tierSample'
import { createListBlankDoc, createListDoc } from './listSample'
import { uid } from '../lib/id'

/**
 * 内容类型注册表（P1）。
 *
 * 每种内容只描述「有哪些字段、叫什么、默认怎么建」，不描述「长什么样」——
 * 视觉交给风格与版式。P2 拆出 Layout 之后，这里再加 `layouts` 与
 * `recommendedThemes` 两个白名单字段（见 docs/content-model.md D2）。
 */
export type ContentKindSpec = {
  id: ContentKind
  name: string
  summary: string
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
    sectionLabel: '分类',
    entryLabel: '软件',
    noteLabel: '备注',
    noteMax: 90,
    notePlaceholder: '一句话记住它，例如：每天开机第一个打开',
    showRating: true,
    showSiteUrl: false,
    showChecklist: false,
    sampleLabel: '新建软件海报',
    createSample: createDefaultDoc,
    createBlank: createBlankApps,
  },
  creators: {
    id: 'creators',
    name: 'AI 创作者与信息源',
    summary: '索引网格 · 头像 + 平台 / 网址',
    sectionLabel: '分类',
    entryLabel: '条目',
    noteLabel: '备注 / 网址',
    noteMax: 90,
    notePlaceholder: '例如：B站 · 抖音，或 www.reddit.com',
    showRating: false,
    showSiteUrl: true,
    showChecklist: false,
    sampleLabel: '载入示例',
    createSample: createAiIndexDoc,
    createBlank: createBlankCreators,
  },
  tier: {
    id: 'tier',
    name: '年度榜单',
    summary: '分档排布 · S/A/B/C + 一句话理由',
    sectionLabel: '分档',
    entryLabel: '条目',
    noteLabel: '一句话理由',
    noteMax: 30,
    notePlaceholder: '为什么放这一档？例如：改稿不乱动结构',
    showRating: false,
    showSiteUrl: false,
    showChecklist: false,
    sampleLabel: '载入示例',
    createSample: createTierDoc,
    createBlank: createTierBlankDoc,
  },
  list: {
    id: 'list',
    name: '清单 / 待办',
    summary: '单列行式 · 勾选 + 备注',
    sectionLabel: '分组',
    entryLabel: '条目',
    noteLabel: '备注',
    noteMax: 60,
    notePlaceholder: '写一句备注，例如：等降价再买',
    showRating: false,
    showSiteUrl: false,
    showChecklist: true,
    sampleLabel: '载入示例',
    createSample: createListDoc,
    createBlank: createListBlankDoc,
  },
}

export const CONTENT_KIND_LIST: ContentKindSpec[] = [
  CONTENT_KINDS.apps,
  CONTENT_KINDS.creators,
  CONTENT_KINDS.tier,
  CONTENT_KINDS.list,
]

export function contentKind(kind: ContentKind): ContentKindSpec {
  return CONTENT_KINDS[kind] ?? CONTENT_KINDS.apps
}
