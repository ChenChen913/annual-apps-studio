import type { PosterProject } from '../types'

const MB = 1024 * 1024

export type ImageKind = 'icon' | 'cover' | 'background'

export const IMAGE_LIMITS = {
  icon: { fileBytes: 5 * MB, dataUrlChars: 5 * MB, label: '图标' },
  cover: { fileBytes: 5 * MB, dataUrlChars: 5 * MB, label: '封面' },
  background: { fileBytes: 20 * MB, dataUrlChars: 20 * MB, label: '背景图片' },
} as const

/** 项目文件上限。JSON 里还包含文字和排版字段，所以不能只看图片体积。 */
export const MAX_PROJECT_FILE_BYTES = 32 * MB
/** 项目内所有 data URL 字符串的合计上限，避免多个 5MB 图标绕过单图限制。 */
export const MAX_PROJECT_ASSET_CHARS = 32 * MB

export function formatLimit(bytes: number) {
  return `${Math.round(bytes / MB)}MB`
}

export function assertImageFileSize(file: Pick<File, 'size'>, kind: ImageKind) {
  const limit = IMAGE_LIMITS[kind]
  if (file.size > limit.fileBytes) {
    throw new Error(`${limit.label}文件请控制在 ${formatLimit(limit.fileBytes)} 以内`)
  }
}

export function assertDataImageSize(value: string, kind: ImageKind) {
  const limit = IMAGE_LIMITS[kind]
  if (value.length > limit.dataUrlChars) {
    throw new Error(`${limit.label}数据超过 ${formatLimit(limit.dataUrlChars)}，请换一张更小的图片`)
  }
}

export function assertProjectFileSize(size: number, action: '导入' | '导出' = '导入') {
  if (size > MAX_PROJECT_FILE_BYTES) {
    throw new Error(
      `项目文件超过 ${formatLimit(MAX_PROJECT_FILE_BYTES)}，已取消${action}，避免浏览器卡死`,
    )
  }
}

/**
 * 校验项目里的图片 data URL。
 *
 * sanitizeDoc 仍然保留旧数据（不在 hydrate 时丢图），这里只在导入/导出边界
 * 拒绝超限文件，避免用户原有本地草稿被静默清空。
 */
export function assertProjectAssets(project: PosterProject, action: '导入' | '导出' = '导入') {
  let total = 0
  for (const page of project.pages) {
    if (page.doc.customBg) {
      assertDataImageSize(page.doc.customBg, 'background')
      total += page.doc.customBg.length
    }
    for (const category of page.doc.categories) {
      for (const app of category.apps) {
        if (!app.iconSrc) continue
        assertDataImageSize(app.iconSrc, 'icon')
        total += app.iconSrc.length
      }
    }
  }
  if (total > MAX_PROJECT_ASSET_CHARS) {
    throw new Error(
      `项目内图片数据超过 ${formatLimit(MAX_PROJECT_ASSET_CHARS)}，已取消${action}，避免浏览器卡死`,
    )
  }
}
