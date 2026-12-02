import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const fontsDir = join(root, 'public', 'fonts')
const manifestPath = join(root, 'FONT-SOURCES.md')
const cssPath = join(root, 'src', 'styles', 'fonts.css')

const manifest = readFileSync(manifestPath, 'utf8')
const css = readFileSync(cssPath, 'utf8')

const fontFiles = readdirSync(fontsDir)
  .filter((name) => name.endsWith('.woff2'))
  .sort()

const missingInManifest = fontFiles.filter((name) => !manifest.includes(name))
const cssRefs = [...css.matchAll(/url\("\/fonts\/([^"]+\.woff2)"\)/g)].map((m) => m[1])
const missingFiles = [...new Set(cssRefs)].filter((name) => !existsSync(join(fontsDir, name)))
const unusedFonts = fontFiles.filter((name) => !cssRefs.includes(name))

if (missingInManifest.length || missingFiles.length) {
  if (missingInManifest.length) {
    console.error('[fonts] FONT-SOURCES.md 缺少以下字体文件的来源记录：')
    for (const name of missingInManifest) console.error(`  - public/fonts/${name}`)
  }
  if (missingFiles.length) {
    console.error('[fonts] fonts.css 引用了不存在的字体文件：')
    for (const name of missingFiles) console.error(`  - public/fonts/${name}`)
  }
  process.exit(1)
}

console.log(`[fonts] ${fontFiles.length} 个字体文件均有来源记录，${cssRefs.length} 条 @font-face 引用均存在。`)
if (unusedFonts.length) {
  console.log(`[fonts] 未在 fonts.css 中引用的文件（仅提示）：${unusedFonts.join(', ')}`)
}
