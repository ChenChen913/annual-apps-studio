import type { ContentKind, PosterDoc } from '../types'

/**
 * Markdown / 纯文本导出（P2）。
 *
 * 规则见 docs/content-model.md §6.2：
 *  - 空字段整列省略；
 *  - 评分转 ★☆；
 *  - 清单类内容输出任务列表，保留勾选状态；
 *  - 其他内容输出表格，分组按海报顺序；
 *  - 文件名 `<年份>-<标题>-<kind>`，与图片导出同一套命名。
 */
export type MarkdownOptions = {
  /** 由调用方注入，测试里固定时间 */
  generatedAt?: Date
  /** 是否把图片写成相对路径（默认 false，见 O4） */
  includeImages?: boolean
}

const NOTE_HEADER: Record<ContentKind, string> = {
  apps: '备注',
  creators: '备注 / 网址',
  tier: '理由',
  list: '备注',
  films: '一句话推荐',
  books: '一句话推荐',
  music: '一句话推荐',
}

const SUBTITLE_HEADER: Record<ContentKind, string> = {
  apps: '副标题',
  creators: '副标题',
  tier: '副标题',
  list: '副标题',
  films: '导演',
  books: '作者',
  music: '歌手',
}

export function ratingStars(rating: number): string {
  if (!rating) return ''
  const full = Math.max(0, Math.min(5, Math.round(rating)))
  return '★'.repeat(full) + '☆'.repeat(5 - full)
}

function safeFileName(value: string): string {
  return value
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60)
}

export function markdownFileName(doc: PosterDoc, extension = 'md'): string {
  const title = safeFileName(doc.title || '我的年度软件')
  // 标题常以年份开头（「2026 想换的设备…」），此时不再重复年份
  const base = title.startsWith(String(doc.year)) ? title : `${doc.year}-${title}`
  return `${base}-${doc.kind}.${extension}`
}

function yamlString(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
}

function cell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim()
}

function totalCount(doc: PosterDoc): number {
  return doc.categories.reduce((sum, category) => sum + category.apps.length, 0)
}

function localIso(date: Date): string {
  const offset = -date.getTimezoneOffset()
  const sign = offset >= 0 ? '+' : '-'
  const pad = (value: number) => String(Math.floor(Math.abs(value))).padStart(2, '0')
  const stamp = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return `${stamp.toISOString().slice(0, 19)}${sign}${pad(offset / 60)}:${pad(offset % 60)}`
}

export function buildMarkdown(doc: PosterDoc, options: MarkdownOptions = {}): string {
  const generated = options.generatedAt ?? new Date()
  const count = totalCount(doc)
  const lines: string[] = [
    '---',
    `title: ${yamlString(doc.title)}`,
    `kind: ${doc.kind}`,
    `year: ${doc.year}`,
    `generated: ${localIso(generated)}`,
    `count: ${count}`,
    '---',
    '',
    `# ${doc.title}`,
    '',
  ]

  if (count === 0) {
    lines.push('_还没有条目。_', '')
    return lines.join('\n')
  }

  const apps = doc.categories.flatMap((category) => category.apps)
  const hasRating = apps.some((app) => app.rating > 0)
  const hasNote = apps.some((app) => app.note.trim())
  const hasSubtitle = apps.some((app) => app.subtitle?.trim())
  const hasTags = apps.some((app) => app.tags.length > 0)

  for (const category of doc.categories) {
    if (!category.apps.length) continue
    lines.push(`## ${category.name || '未命名'}`, '')

    if (doc.kind === 'list') {
      for (const app of category.apps) {
        const check = app.done ? '[x]' : '[ ]'
        const note = app.note.trim() ? ` —— ${app.note.trim()}` : ''
        lines.push(`- ${check} ${app.name}${note}`)
      }
      lines.push('')
      continue
    }

    const headers = ['#', '名称']
    if (hasSubtitle) headers.push(SUBTITLE_HEADER[doc.kind])
    if (hasRating) headers.push('评分')
    if (hasNote) headers.push(NOTE_HEADER[doc.kind])
    if (hasTags) headers.push('标签')
    lines.push(`| ${headers.join(' | ')} |`)
    lines.push(`|${headers.map(() => '------').join('|')}|`)

    category.apps.forEach((app, index) => {
      const cells = [String(index + 1), cell(app.name)]
      if (hasSubtitle) cells.push(cell(app.subtitle ?? '') || '—')
      if (hasRating) cells.push(ratingStars(app.rating) || '—')
      if (hasNote) cells.push(cell(app.note) || '—')
      if (hasTags) cells.push(cell(app.tags.map((tag) => `#${tag}`).join(' ')) || '—')
      lines.push(`| ${cells.join(' | ')} |`)
    })
    lines.push('')
  }

  if (doc.footer.credit.trim()) {
    lines.push('---', '', `_${doc.footer.credit.trim()}_`, '')
  }
  if (doc.footer.promo.trim()) {
    lines.push(`${doc.footer.promo.trim()}${doc.footer.promoName ? ` ${doc.footer.promoName}` : ''}`, '')
  }

  return lines.join('\n')
}

export function buildPlainText(doc: PosterDoc): string {
  const lines: string[] = [doc.title, '']
  for (const category of doc.categories) {
    if (!category.apps.length) continue
    lines.push(`【${category.name || '未命名'}】`)
    for (const app of category.apps) {
      const check = app.done ? '[x]' : '[ ]'
      const subtitle = app.subtitle?.trim() ? `（${app.subtitle.trim()}）` : ''
      const note = app.note.trim() ? ` —— ${app.note.trim()}` : ''
      lines.push(`- ${check} ${app.name}${subtitle}${note}`)
    }
    lines.push('')
  }
  return lines.join('\n').trimEnd() + '\n'
}

export function downloadTextFile(fileName: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadMarkdown(doc: PosterDoc) {
  downloadTextFile(markdownFileName(doc), buildMarkdown(doc), 'text/markdown')
}

export function downloadPlainText(doc: PosterDoc) {
  downloadTextFile(markdownFileName(doc, 'txt'), buildPlainText(doc), 'text/plain')
}
