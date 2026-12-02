import type { AppItem, Category, PosterDoc } from '../types'
import { uid } from '../lib/id'
import { createDefaultDoc } from './defaultProject'

type ListSeed = {
  group: string
  items: Array<[name: string, note: string, done?: boolean]>
}

/** 清单示例：2026 想换的设备与想完成的事，带两条已完成项，方便看勾选效果。 */
const LIST_SEEDS: ListSeed[] = [
  {
    group: '数码',
    items: [
      ['显示器', '等 27 寸 5K 降价，现在的色准不够修图'],
      ['键盘', '换了静音的，手感一般', true],
      ['移动硬盘', '备份这一年的照片和工程文件'],
      ['相机', '先租两次再决定买不买'],
    ],
  },
  {
    group: '生活',
    items: [
      ['空气炸锅', '已经用了一整年，出场率最高', true],
      ['咖啡机', '手冲还没喝明白，先不升级'],
    ],
  },
  {
    group: '学习',
    items: [
      ['日语 N2', '每天 20 分钟，先把听力稳住'],
      ['读完 12 本书', '非虚构和小说各一半'],
    ],
  },
]

function toApp(name: string, note: string, done = false): AppItem {
  return {
    id: uid('app'),
    name,
    libraryId: null,
    iconSrc: null,
    note,
    rating: 0,
    tags: [],
    done,
  }
}

function toCategory(seed: ListSeed): Category {
  return {
    id: uid('cat'),
    name: seed.group,
    apps: seed.items.map(([name, note, done]) => toApp(name, note, done)),
  }
}

function createListBase(): PosterDoc {
  const base = createDefaultDoc()
  return {
    ...base,
    kind: 'list',
    title: `${base.year} 想换的设备与想做的事`,
    templateId: 'todo',
    fontPairing: 'todo-note',
    ratio: '4:5',
    bg: 'paper',
    dim: 0,
    color: '#3a3226',
    names: true,
    showMeta: true,
    columns: 1,
    iconSize: 48,
    nameSize: 18,
    catSize: 24,
    titleSize: 64,
    exportScale: 2,
    categories: [],
  }
}

/** 载入示例：三组共 8 条，含 2 条已完成。 */
export function createListDoc(): PosterDoc {
  return {
    ...createListBase(),
    categories: LIST_SEEDS.map(toCategory),
  }
}

/** 空白清单：保留一个空分组。 */
export function createListBlankDoc(): PosterDoc {
  return {
    ...createListBase(),
    title: '我的年度清单',
    categories: [{ id: uid('cat'), name: '新分组', apps: [] }],
  }
}
