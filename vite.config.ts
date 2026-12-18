import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vitest/config'

/**
 * 部署基址。GitHub Pages 的项目站点在子路径下（`/<repo>/`），
 * CI 里通过 `VITE_BASE` 传入；本地与根域部署仍是 `/`。
 */
const BASE = `${(process.env.VITE_BASE ?? '/').replace(/^([^/])/, '/$1').replace(/\/+$/, '')}/`
const withBase = (path: string) => `${BASE.replace(/\/$/, '')}${path}`

/**
 * 需要离线可用的固定资源（不参与 hash 命名，直接来自 `public/`）。
 *
 * 这里仅缓存推荐背景、速选缩略图、默认 20 个软件的图标、常用字体与 PWA 图标。
 * 其余背景与图标在上线后首次使用时由 fetch 处理器写入缓存，避免安装阶段拉 40+ MB。
 */
const PRECACHE = [
  '/manifest.webmanifest',
  '/favicon.svg',
  '/apple-touch-icon.png',
  '/pwa-192.png',
  '/pwa-512.png',
  '/fonts/lxgw-regular.woff2',
  '/fonts/lxgw-medium.woff2',
  // 默认「雅致」与最常用的「名录」用到的字体；其余字体仍按需缓存，
  // 避免把 39 MB 全部塞进 PWA 安装包。
  '/fonts/huiwen-400.woff2',
  '/fonts/chillround-400.woff2',
  '/fonts/inter-400.woff2',
  '/fonts/zhuque-400.woff2',
  ...['ridge','tide','orbit','linen','flux','meadow'].flatMap(key=>['','-thumb'].map(suffix=>'/backgrounds/studio-'+key+suffix+'.webp')),
  ...['elegant','magazine','pixel','cute','film','newspaper','minimal','brutalist','cyber','terminal','journal','y2k'].map(key=>'/previews/'+key+'.webp'),
  '/backgrounds/design-mesh.webp',
  '/backgrounds/design-mesh-thumb.webp',
  '/backgrounds/bg_forest.webp',
  '/backgrounds/bg_bay.webp',
  '/backgrounds/bg_night.webp',
  ...[
    'localsend',
    'faststone',
    'typeless',
    'wetype',
    'doubao_ime',
    'v2rayn',
    'trae',
    'workbuddy',
    'claude_code',
    'hermes',
    'deepseek_harness',
    'notepadpp',
    'obsidian',
    'typora',
    'feishu',
    'chrome',
    'edge',
    'douyin',
    'yuanbao',
    'wechat',
  ].map((id) => `/icons/${id}.webp`),
]

/**
 * 预缓存清单是手写的，图标改名或背景替换时最容易漏。
 * 构建前逐条核对 `public/` 是否真的存在：失败在构建期，而不是上线后由
 * Service Worker 的 `.catch()` 静默跳过（那会让离线能力悄悄缺一块）。
 */
const PUBLIC_DIR = fileURLToPath(new URL('./public', import.meta.url))
const missingAssets = PRECACHE.filter((path) => !existsSync(join(PUBLIC_DIR, path)))
if (missingAssets.length > 0) {
  throw new Error(
    `[precache] public/ 下缺少 ${missingAssets.length} 个预缓存文件，构建已中止：\n` +
      missingAssets.map((path) => `  - ${path}`).join('\n') +
      '\n如果是资源改名，请同步更新 vite.config.ts 的 PRECACHE。',
  )
}

/**
 * 构建时生成 `dist/sw.js`。
 *
 * 手写 Service Worker 的问题有两个：缓存名永远不变，以及预缓存列表要靠人同步。
 * 这里把「本次构建产出的 hashed 资源」直接注入模板，缓存名用内容哈希，发版即失效。
 */
function serviceWorkerPlugin(): Plugin {
  return {
    name: 'annual-apps-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).sort()
      const assets = files
        .filter((file) => file.startsWith('assets/'))
        .map((file) => withBase(`/${file}`))
      const precache = PRECACHE.map(withBase)
      const version = createHash('sha256')
        .update(files.join('|'))
        .update(precache.join('|'))
        .update(readFileSync(fileURLToPath(new URL('./scripts/sw.template.js', import.meta.url))))
        .update(PRECACHE.map(file => createHash('sha256').update(readFileSync(join(PUBLIC_DIR, file))).digest('hex')).join('|'))
        .update(BASE)
        .digest('hex')
        .slice(0, 10)

      const template = readFileSync(
        fileURLToPath(new URL('./scripts/sw.template.js', import.meta.url)),
        'utf8',
      )
      // 常量必须放在模板前面：CACHE_NAME 在模块顶层就会读到 SW_VERSION
      const source = `/* ---------- build-time constants ---------- */
const SW_VERSION = ${JSON.stringify(version)}
const SW_BASE = ${JSON.stringify(BASE)}
const SW_ASSETS = ${JSON.stringify(assets, null, 2)}
const SW_PRECACHE = ${JSON.stringify(precache, null, 2)}

${template}`

      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: BASE,
  plugins: [react(), tailwindcss(), serviceWorkerPlugin()],
  test: {
    // `.cache/` 放改动前的备份与看图记录：默认排除规则没有覆盖到它，
    // 备份里的 tests/*.test.* 会被当成用例跑起来。
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/cypress/**',
      '**/.cache/**',
      '**/.idea/**',
      '**/.git/**',
      '**/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build,eslint,prettier}.config.*',
    ],
  },
  build: {
    // 把 React 与导出库拆成独立 chunk，首屏只下载应用代码
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          if (id.includes('node_modules/modern-screenshot')) return 'exporter'
          return undefined
        },
      },
    },
  },
})
