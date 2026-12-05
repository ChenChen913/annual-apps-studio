import { describe, expect, it } from 'vitest'
import {
  distanceToRect,
  pickNearestCandidate,
  resolveDrop,
  resolveDropIndex,
} from '../src/lib/previewDrag'

const rect = (left: number, top: number, width = 40, height = 40) => ({ left, top, width, height })

const candidate = (appId: string, index: number, left: number, top: number, width = 40, height = 40) => ({
  appId,
  categoryId: 'cat',
  index,
  rect: rect(left, top, width, height),
})

/** 两行两列的图标网格 */
const GRID = [
  candidate('a', 0, 0, 0),
  candidate('b', 1, 100, 0),
  candidate('c', 2, 0, 100),
  candidate('d', 3, 100, 100),
]

describe('预览拖拽落点', () => {
  it('指针在矩形内时距离为 0，在矩形外按边距计算', () => {
    expect(distanceToRect(10, 10, rect(0, 0))).toBe(0)
    expect(distanceToRect(50, 20, rect(0, 0))).toBe(10)
    expect(distanceToRect(50, 50, rect(0, 0))).toBeCloseTo(Math.hypot(10, 10))
  })

  it('默认不设距离上限：图标间的空隙也会吸到最近条目', () => {
    expect(pickNearestCandidate(160, 160, GRID)?.appId).toBe('d')
    expect(pickNearestCandidate(1000, 1000, GRID, 40)).toBeNull()
  })

  it('落在行与行之间时按列算下标，而不是简单取上一条或下一条', () => {
    // 指针在第二行、C 和 D 之间
    expect(resolveDropIndex(110, 80, GRID, 'cat')).toBe(3)
    // 指针在第二行最左侧，插到 C 前面
    expect(resolveDropIndex(-30, 120, GRID, 'cat')).toBe(2)
    // 指针在第二行最右侧，追加到 D 后面
    expect(resolveDropIndex(220, 120, GRID, 'cat')).toBe(4)
  })

  it('指针正落在两行中线时归下一行，不会与上一行同列变成原地不动', () => {
    // 两行中心 20 / 120，y=70 正好在中点；x 在 D 中心左侧 → 插到 D 前面
    expect(resolveDropIndex(110, 70, GRID, 'cat')).toBe(3)
  })

  it('同一行里拖动非首条时，插到后一条目前面不会差一位', () => {
    const row = [
      candidate('a', 0, 0, 0),
      candidate('b', 1, 100, 0),
      candidate('c', 2, 200, 0),
      candidate('d', 3, 300, 0),
    ]
    // b 被拖走，剩下 a / c / d；指针落在 c、d 之间
    const peers = [row[0], row[2], row[3]]
    expect(resolveDropIndex(290, 20, peers, 'cat')).toBe(3)
  })

  it('落点在图标间隙也会给出确定的插入位置', () => {
    const hit = resolveDrop(110, 80, GRID)
    expect(hit?.index).toBe(3)
    expect(hit?.anchor.side).toBe('before')
    expect(hit?.anchor.rect.left).toBe(100)
  })

  it('追加到末尾时指示线贴在最后一条右侧', () => {
    const hit = resolveDrop(240, 130, GRID)
    expect(hit?.index).toBe(4)
    expect(hit?.anchor.side).toBe('after')
    expect(hit?.anchor.rect.left).toBe(100)
  })

  it('拖到最后一个图标正下方时追加到末尾', () => {
    expect(resolveDropIndex(120, 220, GRID, 'cat')).toBe(4)
  })

  it('同分类里被拖走的条目会让下标跳号，仍按原数组坐标计算', () => {
    // a 被拖走，剩下 b(1) c(2) d(3)；指针在 C、D 之间
    const peers = GRID.slice(1)
    expect(resolveDropIndex(110, 80, peers, 'cat')).toBe(3)
  })

  it('空分类没有可落条目', () => {
    expect(resolveDrop(10, 10, [])).toBeNull()
  })

  it('指针离图标很远时仍吸附最近条目', () => {
    const hit = resolveDrop(700, 700, GRID)
    expect(hit?.appId).toBe('d')
    expect(hit?.index).toBe(4)
  })
})
