// 浏览器与 Playwright 共用。函数必须可独立在 page.evaluate 执行。
export function measurePoster(root) {
  const box = root.getBoundingClientRect()
  const tolerance = box.width / root.offsetWidth
  const expected = JSON.parse(root.dataset.entries || '[]')
  const missing = new Set(expected)
  const invalid = new Set()
  const escaped = new Set()
  const overlaps = new Set()
  const clipped = new Set()
  const names = new Map()
  const parts = []
  const intersects = (a, b) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > tolerance &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > tolerance
  const outside = (a, b) =>
    a.left < b.left - tolerance ||
    a.top < b.top - tolerance ||
    a.right > b.right + tolerance ||
    a.bottom > b.bottom + tolerance
  const title = root.querySelector('h1')
  const foot = root.querySelector('.poster-foot')
  const edges = [title, foot].filter(Boolean).map((e) => e.getBoundingClientRect())
  for (const e of root.querySelectorAll('[data-app-id]')) {
    const id = e.dataset.appId
    names.set(id, e.dataset.appName || e.textContent.trim().slice(0, 16))
    if (!missing.delete(id)) invalid.add(id)
    const parent = e.closest('.tier-band,.todo-sheet,.receipt-sheet')
    const boundary = parent?.getBoundingClientRect() || box
    const children = e.querySelectorAll(
      '.icon-frame,.poster-label,.tier-icon,.tier-text,.entry-copy,.idx2-name,.idx2-site-copy,.cover-frame,.cover-caption,.todo-text,.receipt-name,.receipt-note,.shelf-spine-text',
    )
    let visible = false
    for (const child of children.length ? children : [e]) {
      const rect = child.getBoundingClientRect()
      if (!rect.width || !rect.height) continue
      visible = true
      if (!intersects(box, rect) || !intersects(boundary, rect)) invalid.add(id)
      if (outside(rect, box) || outside(rect, boundary)) escaped.add(id)
      if (edges.some((edge) => intersects(edge, rect))) overlaps.add(id)
      parts.push({ id, rect })
    }
    if (!visible) invalid.add(id)
    for (const t of e.querySelectorAll(
      '.poster-label,.entry-copy > span,.tier-name,.tier-note,.cover-caption b,.cover-caption span,.shelf-spine-text b,.shelf-spine-text span,.todo-note,.receipt-note,.idx2-site-url,.idx2-name',
    )) {
      if (!t.clientWidth) continue
      // 单行文本的字体下沿可能比 line-height 高几个像素，单行只检查实际横向省略。
      const style = getComputedStyle(t)
      const truncatedLine =
        style.whiteSpace !== 'nowrap' &&
        t.scrollHeight > t.clientHeight + Math.max(2, parseFloat(style.fontSize) * 0.35)
      if (t.scrollWidth > t.clientWidth + 1 || truncatedLine) clipped.add(id)
    }
  }
  parts.sort((a, b) => a.rect.top - b.rect.top)
  for (let i = 0; i < parts.length; i++) {
    const a = parts[i]
    for (let j = i + 1; j < parts.length && parts[j].rect.top < a.rect.bottom; j++) {
      const b = parts[j]
      if (a.id !== b.id && intersects(a.rect, b.rect)) {
        overlaps.add(a.id)
        overlaps.add(b.id)
      }
    }
  }
  for (const id of missing) invalid.add(id)
  const damaged = new Set([...invalid, ...escaped, ...overlaps])
  const examples = [...new Set([...damaged, ...clipped])].slice(0, 3).map((id) => names.get(id) || id)
  const media = [...root.querySelectorAll('img')].some((img) => img.complete && !img.naturalWidth)
  const failed =
    !root.hasAttribute('data-entries') ||
    Boolean(root.querySelector('.poster-crash')) ||
    media ||
    !box.width
  const header = [title, foot].some(
    (e) =>
      e && e.offsetWidth && (outside(e.getBoundingClientRect(), box) || e.scrollWidth > e.clientWidth + 1),
  )
  const message = [
    failed && '素材未加载或渲染失败',
    invalid.size && invalid.size + ' 项缺失或不可见',
    escaped.size && escaped.size + ' 项越界',
    overlaps.size && overlaps.size + ' 项相互遮挡',
    clipped.size && clipped.size + ' 项文字省略',
    header && '标题或页脚超出空间',
  ]
    .filter(Boolean)
    .join(' · ')
  const firstId = [...damaged, ...clipped][0]
  return {
    firstId,
    escaped: damaged.size,
    examples,
    clipped: clipped.size,
    header,
    message,
    blocked: failed || invalid.size > 0,
  }
}
