// 沿原始阅读顺序分栏，选两列所需高度最大值最小的那个断点。
export function splitAt(weights: number[]) {
  const total = weights.reduce((sum, n) => sum + n, 0)
  let left = 0,
    best = Infinity,
    cut = 0
  for (let i = 0; i < weights.length - 1; i++) {
    left += weights[i]
    const score = Math.abs(total - 2 * left)
    if (score < best) {
      best = score
      cut = i + 1
    }
  }
  return cut
}
