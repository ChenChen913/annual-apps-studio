import { describe, expect, it } from 'vitest'
import {
  IMAGE_LIMITS,
  MAX_PROJECT_FILE_BYTES,
  assertDataImageSize,
  assertImageFileSize,
  assertProjectAssets,
  assertProjectFileSize,
} from '../src/lib/limits'
import { createDefaultDoc } from '../src/data/defaultProject'
import { createProjectFile } from '../src/lib/project'

describe('素材与项目体积上限', () => {
  it('图标 / 封面上限 5MB，背景上限 20MB', () => {
    expect(() => assertImageFileSize({ size: IMAGE_LIMITS.icon.fileBytes }, 'icon')).not.toThrow()
    expect(() => assertImageFileSize({ size: IMAGE_LIMITS.cover.fileBytes }, 'cover')).not.toThrow()
    expect(() =>
      assertImageFileSize({ size: IMAGE_LIMITS.background.fileBytes }, 'background'),
    ).not.toThrow()

    expect(() =>
      assertImageFileSize({ size: IMAGE_LIMITS.icon.fileBytes + 1 }, 'icon'),
    ).toThrow(/5MB/)
    expect(() =>
      assertImageFileSize({ size: IMAGE_LIMITS.background.fileBytes + 1 }, 'background'),
    ).toThrow(/20MB/)
  })

  it('图片 data URL 也按素材类型限制', () => {
    const oversized = `data:image/png;base64,${'A'.repeat(IMAGE_LIMITS.icon.dataUrlChars)}`
    expect(() => assertDataImageSize(oversized, 'icon')).toThrow(/图标数据超过 5MB/)
  })

  it('项目文件上限 32MB 在读取前生效', () => {
    expect(() => assertProjectFileSize(MAX_PROJECT_FILE_BYTES)).not.toThrow()
    expect(() => assertProjectFileSize(MAX_PROJECT_FILE_BYTES + 1)).toThrow(/32MB/)
  })

  it('项目内多张图合计超限时拒绝导出', () => {
    const project = createProjectFile(createDefaultDoc())
    const iconPrefix = 'data:image/png;base64,'
    const icon = `${iconPrefix}${'A'.repeat(IMAGE_LIMITS.icon.dataUrlChars - iconPrefix.length)}`
    project.pages[0].doc.categories[0].apps = Array.from({ length: 7 }, (_, index) => ({
      ...createDefaultDoc().categories[0].apps[0],
      id: `over-limit-${index}`,
      iconSrc: icon,
    }))
    expect(() => assertProjectAssets(project, '导出')).toThrow(/32MB/)
  })
})
