import { describe, expect, it } from 'vitest'
import { distanceToRect, pickDropTarget, resolveInsertIndex, snapThreshold } from '../src/lib/previewDrag'

const rect = (left: number, top: number, width = 40, height = 40) => ({ left, top, width, height })

const candidate = (appId: string, left: number, top: number, width = 40, height = 40) => ({
  appId,
  categoryId: 'cat',
  index: Number(appId.replace(/\D/g, '')) || 0,
  rect: rect(left, top, width, height),
})

describe('预览拖拽落点', () => {
  it('指针在矩形内时距离为 0，在矩形外按边距计算', () => {
    expect(distanceToRect(10, 10, rect(0, 0))).toBe(0)
    expect(distanceToRect(50, 20, rect(0, 0))).toBe(10)
    expect(distanceToRect(50, 50, rect(0, 0))).toBeCloseTo(Math.hypot(10, 10))
  })

  it('按图标尺寸给出吸附距离，并限制在 34–72 之间', () => {
    expect(snapThreshold(rect(0, 0, 10, 10))).toBe(34)
    expect(snapThreshold(rect(0, 0, 40, 40))).toBe(36)
    expect(snapThreshold(rect(0, 0, 300, 300))).toBe(72)
  })

  it('多个候选时取最近的一个', () => {
    const hit = pickDropTarget(70, 20, [candidate('a1', 0, 0), candidate('a2', 60, 0)], 100)
    expect(hit?.appId).toBe('a2')
  })

  it('超出吸附距离返回 null，不误吞远处图标', () => {
    expect(pickDropTarget(200, 200, [candidate('a1', 0, 0)], 40)).toBeNull()
  })

  it('左半边插到条目前面，右半边插到后面', () => {
    const icons = [candidate('a1', 0, 0)]
    expect(pickDropTarget(5, 20, icons, 40)?.side).toBe('before')
    expect(pickDropTarget(35, 20, icons, 40)?.side).toBe('after')
  })

  it('落点换算成 moveAppTo 的插入下标', () => {
    expect(resolveInsertIndex({ index: 2, side: 'before' })).toBe(2)
    expect(resolveInsertIndex({ index: 2, side: 'after' })).toBe(3)
  })
})
