/**
 * 批量粘贴导入的解析。
 *
 * 约定尽量少，让「复制一列名字直接粘」就能用：
 *  - 一行一个条目；
 *  - `名称 | 备注`（也接受全角 ｜ 与 Tab）拆两列；作品类内容为 `名称 | 导演/作者/歌手 | 备注`；
 *  - `# 分组名` 另起一个分类；
 *  - 自动去掉 `1.` `-` `·` 这类列表符号，忽略空行与重复项。
 */

export type BatchEntry = { name: string; note: string; subtitle?: string }
export type BatchGroup = { name: string; entries: BatchEntry[] }

export const BATCH_MAX_ENTRIES = 200
export const FIELD_LIMITS = { group: 20, name: 30, subtitle: 30, title: 60 }

function stripListMarker(line: string): string {
  return line
    .replace(/^\s*(?:[-*·•]|\d{1,3}[.、)）])\s*/, '')
    .trim()
}

function splitEntry(line: string, allowSubtitle: boolean): BatchEntry {
  const parts = line.split(/\s*[|｜\t]\s*/)
  const name = (parts[0] ?? '').trim()
  if (allowSubtitle) {
    return {
      name,
      subtitle: (parts[1] ?? '').trim(),
      note: parts.slice(2).join(' ').trim(),
    }
  }
  return { name, note: parts.slice(1).join(' ').trim() }
}

export function parseBatchInput(
  text: string,
  options: { defaultGroup: string; allowNote?: boolean; allowSubtitle?: boolean; noteMax?: number; issues?: string[] },
): BatchGroup[] {
  const allowNote = options.allowNote !== false
  const allowSubtitle = Boolean(options.allowSubtitle)
  const groups: BatchGroup[] = []
  const seen = new Set<string>()
  let current: BatchGroup | null = null
  let count = 0

  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const warn = (reason: string) => options.issues?.push('第 ' + (index + 1) + ' 行' + reason)
    const line = stripListMarker(raw)
    if (!line) continue

    if (line.startsWith('#')) {
      const name = line.replace(/^#+\s*/, '').trim()
      if (!name) continue
      if (name.length > FIELD_LIMITS.group) warn('分类超过 20 字')
      current = { name, entries: [] }
      groups.push(current)
      continue
    }

    if (count >= BATCH_MAX_ENTRIES) { warn('起超过单次 200 条上限，请分批粘贴'); break }

    const entry = splitEntry(line, allowSubtitle)
    if (!entry.name) { warn('缺少名称'); continue }
    if (entry.name.length > FIELD_LIMITS.name || (entry.subtitle?.length ?? 0) > FIELD_LIMITS.subtitle) warn('名称或副标题超过 30 字')
    if (entry.note.length > (options.noteMax ?? 90)) warn('备注过长')
    const key = JSON.stringify([current?.name ?? options.defaultGroup, entry.name.toLowerCase(), entry.subtitle,entry.note])
    if (seen.has(key)) { warn('重复，请检查'); continue }
    seen.add(key)

    if (!current) {
      current = { name: options.defaultGroup, entries: [] }
      groups.push(current)
    }
    current.entries.push({
      name: entry.name,
      note: allowNote ? entry.note : '',
      subtitle: entry.subtitle,
    })
    count += 1
  }

  return groups.filter((group) => group.entries.length > 0)
}

export function countBatchEntries(groups: BatchGroup[]): number {
  return groups.reduce((total, group) => total + group.entries.length, 0)
}
