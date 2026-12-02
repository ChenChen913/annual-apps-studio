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
const NAME_MAX = 30
const NOTE_MAX = 90

function stripListMarker(line: string): string {
  return line
    .replace(/^\s*(?:[-*·•]|\d{1,3}[.、)）])\s*/, '')
    .trim()
}

function splitEntry(line: string, allowSubtitle: boolean): BatchEntry {
  const parts = line.split(/\s*[|｜\t]\s*/)
  const name = (parts[0] ?? '').trim().slice(0, NAME_MAX)
  if (allowSubtitle) {
    return {
      name,
      subtitle: (parts[1] ?? '').trim().slice(0, NOTE_MAX),
      note: parts.slice(2).join(' ').trim().slice(0, NOTE_MAX),
    }
  }
  return { name, note: parts.slice(1).join(' ').trim().slice(0, NOTE_MAX) }
}

export function parseBatchInput(
  text: string,
  options: { defaultGroup: string; allowNote?: boolean; allowSubtitle?: boolean },
): BatchGroup[] {
  const allowNote = options.allowNote !== false
  const allowSubtitle = Boolean(options.allowSubtitle)
  const groups: BatchGroup[] = []
  const seen = new Set<string>()
  let current: BatchGroup | null = null
  let count = 0

  for (const raw of text.split(/\r?\n/)) {
    const line = stripListMarker(raw)
    if (!line) continue

    if (line.startsWith('#')) {
      const name = line.replace(/^#+\s*/, '').trim().slice(0, NAME_MAX)
      if (!name) continue
      current = { name, entries: [] }
      groups.push(current)
      continue
    }

    if (count >= BATCH_MAX_ENTRIES) break

    const entry = splitEntry(line, allowSubtitle)
    if (!entry.name) continue
    const key = entry.name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    if (!current) {
      current = { name: options.defaultGroup.slice(0, NAME_MAX), entries: [] }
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
