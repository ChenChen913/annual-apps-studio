import { uid } from '../lib/id'
import type { AppItem, Category, PosterDoc } from '../types'
import { createDefaultDoc } from './defaultProject'

type TierSeed = {
  tier: string
  tierNote: string
  items: Array<[libraryId: string, name: string, reason: string]>
}

/**
 * 榜单示例：2026 年 AI 工具，按 S/A/B/C 四档。
 * 理由（note）控制在 30 字内，对应 D3 决策；不写也能正常排版。
 */
const TIER_SEEDS: TierSeed[] = [
  {
    tier: 'S',
    tierNote: '重写了我的工作流',
    items: [
      ['chatgpt', 'ChatGPT', '问答与长文梳理的默认入口'],
      ['claude', 'Claude', '写长稿最稳，改稿不乱动结构'],
    ],
  },
  {
    tier: 'A',
    tierNote: '几乎每天都在用',
    items: [
      ['cursor', 'Cursor', '整仓改代码，比手动翻文件快'],
      ['claude_code', 'Claude Code', '终端里跑长任务，适合重构'],
      ['perplexity', 'Perplexity', '查资料先看它给的来源'],
    ],
  },
  {
    tier: 'B',
    tierNote: '特定场景才打开',
    items: [
      ['notion', 'Notion', '项目文档归档，写得慢但好找'],
      ['obsidian', 'Obsidian', '本地笔记，双链用来串素材'],
      ['figma', 'Figma', '海报稿与封面，改版方便'],
      ['trae', 'Trae', '试新模型时的轻量编辑器'],
    ],
  },
  {
    tier: 'C',
    tierNote: '留着但不常用',
    items: [
      ['arc', 'Arc', '浏览体验好，但吃内存'],
      ['linear', 'Linear', '个人项目用不上它的流程'],
      ['midjourney', 'Midjourney', '出图好看，改细节麻烦'],
    ],
  },
]

function toApp(libraryId: string, name: string, note: string): AppItem {
  return {
    id: uid('app'),
    name,
    libraryId,
    iconSrc: null,
    note: note.slice(0, 30),
    rating: 0,
    tags: [],
  }
}

function toCategory(seed: TierSeed): Category {
  return {
    id: uid('cat'),
    name: seed.tier,
    apps: seed.items.map(([libraryId, name, note]) => toApp(libraryId, name, note)),
  }
}

function createTierBase(): PosterDoc {
  const base = createDefaultDoc()
  return {
    ...base,
    kind: 'tier',
    title: `${base.year} 年我的 AI 工具榜单`,
    templateId: 'minimal',
    fontPairing: 'tier-bold',
    ratio: '4:5',
    bg: 'forest',
    dim: 30,
    color: '#ffffff',
    names: true,
    showMeta: false,
    columns: 4,
    iconSize: 68,
    nameSize: 22,
    titleSize: 76,
    catSize: 40,
    exportScale: 2,
    categories: [],
  }
}

/** 载入示例：四档共 12 条 AI 工具。 */
export function createTierDoc(): PosterDoc {
  return {
    ...createTierBase(),
    categories: TIER_SEEDS.map(toCategory),
  }
}

/** 空白榜单：保留 S/A/B/C 四个档位，条目清空。 */
export function createTierBlankDoc(): PosterDoc {
  return {
    ...createTierBase(),
    title: '我的年度榜单',
    categories: ['S', 'A', 'B', 'C'].map((tier) => ({
      id: uid('cat'),
      name: tier,
      apps: [],
    })),
  }
}
