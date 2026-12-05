/**
 * 预览拖拽的纯计算部分。
 *
 * 指针先吸附到最近的图标（不设距离上限，行距、列距、分类留白都不再是死区），
 * 再按目标分类的行列结构算出插入下标：先找指针所在的「行」，再看它在行内
 * 第几列。这样落在两行之间也能插到正确的列，而不是简单地上一条 / 下一条。
 * 所有 DOM 读取留在组件里，这里只吃矩形，方便单测。
 */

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

export type DropAnchor = {
  /** 插入位置所参照的条目：before 表示插到它前面，after 表示追加到它后面 */
  side: 'before' | 'after'
  rect: DropRect
}

export type DropResolution = {
  appId: string
  categoryId: string
  /** moveAppTo 需要的插入下标（原数组坐标） */
  index: number
  /** 插入位置对应的绿色指示线锚点 */
  anchor: DropAnchor
}

/** 指针到矩形的距离；落在矩形内为 0。 */
export function distanceToRect(x: number, y: number, rect: DropRect): number {
  const dx = Math.max(rect.left - x, 0, x - (rect.left + rect.width))
  const dy = Math.max(rect.top - y, 0, y - (rect.top + rect.height))
  return Math.hypot(dx, dy)
}

/** 取离指针最近的条目；`maxDistance` 默认不限制。 */
export function pickNearestCandidate(
  x: number,
  y: number,
  candidates: DropCandidate[],
  maxDistance = Number.POSITIVE_INFINITY,
): DropCandidate | null {
  let best: { candidate: DropCandidate; distance: number } | null = null

  for (const candidate of candidates) {
    if (candidate.rect.width <= 0 || candidate.rect.height <= 0) continue
    const distance = distanceToRect(x, y, candidate.rect)
    if (distance > maxDistance) continue
    if (!best || distance < best.distance) best = { candidate, distance }
  }

  return best?.candidate ?? null
}

type Row = {
  top: number
  bottom: number
  members: DropCandidate[]
}

/** 同一行的判定：以首条目的顶边为基准，误差不超过半个图标高。 */
function groupRows(candidates: DropCandidate[]): Row[] {
  const sorted = [...candidates].sort((a, b) => a.index - b.index)
  const rows: Row[] = []
  for (const candidate of sorted) {
    const row = rows[rows.length - 1]
    const tolerance = Math.max(8, Math.min(48, candidate.rect.height * 0.6))
    if (row && Math.abs(candidate.rect.top - row.top) <= tolerance) {
      row.members.push(candidate)
      row.top = Math.min(row.top, candidate.rect.top)
      row.bottom = Math.max(row.bottom, candidate.rect.top + candidate.rect.height)
    } else {
      rows.push({
        top: candidate.rect.top,
        bottom: candidate.rect.top + candidate.rect.height,
        members: [candidate],
      })
    }
  }
  return rows
}

/**
 * 落到目标分类里时，按「行 + 列」算插入下标。
 *
 * 先选指针垂直方向最近的一行（按行中心算，正中间时归下一行），再在这一行里
 * 找第一个中心在指针右侧的条目，插到它前面；右边没有条目就追加到行末。
 * 这样图标之间的空隙、行与行之间的缝隙都有确定落点，且不依赖被拖条目原来
 * 在不在这一行（同行的条目被排除后下标仍然准确）。
 */
export function resolveDropIndex(
  x: number,
  y: number,
  candidates: DropCandidate[],
  categoryId: string,
): number {
  const peers = candidates
    .filter((candidate) => candidate.categoryId === categoryId)
    .sort((a, b) => a.index - b.index)
  if (!peers.length) return 0

  const rows = groupRows(peers)
  let targetRow = rows[0]
  let bestDistance = Number.POSITIVE_INFINITY
  for (const row of rows) {
    // 按行中心而不是行边界取最近：落在两行正中间时归下一行，
    // 否则「拖到下一行第二列」会被判成上一行第二列，变成原地不动
    const center = (row.top + row.bottom) / 2
    const distance = Math.abs(y - center)
    if (distance <= bestDistance) {
      bestDistance = distance
      targetRow = row
    }
  }

  // 左边一半算「插到它前面」，右边一半（含正中心）算「插到下一条前面」；
  // 用原数组里的真实下标做锚点，被拖条目本身在同一条里时也不会差一位
  const sorted = [...targetRow.members].sort((a, b) => a.rect.left - b.rect.left)
  for (const member of sorted) {
    if (x < member.rect.left + member.rect.width / 2) return member.index
  }

  return targetRow.members[targetRow.members.length - 1].index + 1
}

/** 插入下标对应的指示线锚点：优先贴在下一条目左侧，追加时贴在最后一条右侧。 */
function resolveAnchor(
  candidates: DropCandidate[],
  categoryId: string,
  index: number,
): DropAnchor | null {
  const peers = candidates
    .filter((candidate) => candidate.categoryId === categoryId)
    .sort((a, b) => a.index - b.index)
  if (!peers.length) return null

  const next = peers.find((candidate) => candidate.index >= index)
  if (next) return { side: 'before', rect: next.rect }
  return { side: 'after', rect: peers[peers.length - 1].rect }
}

/**
 * 一次算完「落在哪个条目附近 + 插到该分类的第几位 + 指示线画在哪」。
 * 返回 null 表示画布内没有任何可落条目（例如空分类），交给分类级追加逻辑。
 */
export function resolveDrop(
  x: number,
  y: number,
  candidates: DropCandidate[],
  maxDistance = Number.POSITIVE_INFINITY,
): DropResolution | null {
  const nearest = pickNearestCandidate(x, y, candidates, maxDistance)
  if (!nearest) return null

  const index = resolveDropIndex(x, y, candidates, nearest.categoryId)
  const anchor = resolveAnchor(candidates, nearest.categoryId, index)
  if (!anchor) return null

  return { appId: nearest.appId, categoryId: nearest.categoryId, index, anchor }
}
