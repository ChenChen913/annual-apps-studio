/**
 * 预览拖拽的纯计算部分。
 *
 * 模板把每个条目的图标矩形交给这里，由 `pickDropTarget` 选最近的一个；
 * 指针落在条目左半边就插到它前面，右半边插到它后面。DOM 读取留在组件里，
 * 这样排序规则可以单独测。
 */

export type DropSide = 'before' | 'after'

export type DropRect = {
  left: number
  top: number
  width: number
  height: number
}

export type DropCandidate = {
  appId: string
  categoryId: string
  index: number
  rect: DropRect
}

export type DropTarget = DropCandidate & { side: DropSide }

/** 指针到矩形的距离；落在矩形内为 0。 */
export function distanceToRect(x: number, y: number, rect: DropRect): number {
  const dx = Math.max(rect.left - x, 0, x - (rect.left + rect.width))
  const dy = Math.max(rect.top - y, 0, y - (rect.top + rect.height))
  return Math.hypot(dx, dy)
}

/** 命中阈值：图标很小的时候也要留出足够的吸附距离 */
export function snapThreshold(rect: DropRect): number {
  return Math.max(34, Math.min(72, Math.max(rect.width, rect.height) * 0.9))
}

/**
 * 选最近的条目。超出吸附距离返回 null，交给分类级落点处理。
 * 同距离时取数组里靠前的，保证结果稳定。
 */
export function pickDropTarget(
  x: number,
  y: number,
  candidates: DropCandidate[],
  threshold?: number,
): DropTarget | null {
  let best: { candidate: DropCandidate; distance: number } | null = null

  for (const candidate of candidates) {
    if (candidate.rect.width <= 0 || candidate.rect.height <= 0) continue
    const distance = distanceToRect(x, y, candidate.rect)
    const limit = threshold ?? snapThreshold(candidate.rect)
    if (distance > limit) continue
    if (!best || distance < best.distance) best = { candidate, distance }
  }

  if (!best) return null
  const { rect } = best.candidate
  const side: DropSide = x < rect.left + rect.width / 2 ? 'before' : 'after'
  return { ...best.candidate, side }
}

/**
 * `moveAppTo` 的 targetIndex 是「插入到原数组的第几个之前」，
 * 所以落点在条目右侧时要 +1。
 */
export function resolveInsertIndex(target: Pick<DropTarget, 'index' | 'side'>): number {
  return target.side === 'before' ? target.index : target.index + 1
}
