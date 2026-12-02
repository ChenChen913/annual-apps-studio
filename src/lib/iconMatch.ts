import { ICON_LIBRARY } from '../data/icons'

/** 去掉空格、标点与大小写差异，便于「Notion AI」「notion」互相命中。 */
export function normalizeIconName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '')
}

const ICON_BY_NAME = new Map<string, string>()
for (const icon of ICON_LIBRARY) {
  const names = [icon.id, icon.label, ...icon.keywords.split(/\s+/)]
  for (const name of names) {
    const normalized = normalizeIconName(name)
    if (normalized && !ICON_BY_NAME.has(normalized)) ICON_BY_NAME.set(normalized, icon.id)
  }
}

/**
 * 按名称找内置图标：先精确匹配 id / 中文名 / 关键词，再尝试去掉「AI」后缀。
 * 找不到返回 null，调用方回落到首字占位。
 */
export function matchLibraryIcon(name: string): string | null {
  const normalized = normalizeIconName(name)
  if (!normalized) return null
  if (ICON_BY_NAME.has(normalized)) return ICON_BY_NAME.get(normalized) ?? null
  if (normalized.endsWith('ai')) {
    const withoutSuffix = normalized.slice(0, -2)
    if (ICON_BY_NAME.has(withoutSuffix)) return ICON_BY_NAME.get(withoutSuffix) ?? null
  }
  return null
}
