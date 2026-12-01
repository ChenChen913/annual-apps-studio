import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

/**
 * 需要离线可用的固定资源（不参与 hash 命名，直接来自 `public/`）。
 *
 * 这里只放「默认海报用得到」的一小份：3 张默认背景 + 默认 20 个软件的图标 + 字体 + PWA 图标。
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
      const assets = files.filter((file) => file.startsWith('assets/')).map((file) => `/${file}`)
      const version = createHash('sha256')
        .update(files.join('|'))
        .update(PRECACHE.join('|'))
        .digest('hex')
        .slice(0, 10)

      const template = readFileSync(
        fileURLToPath(new URL('./scripts/sw.template.js', import.meta.url)),
        'utf8',
      )
      // 常量必须放在模板前面：CACHE_NAME 在模块顶层就会读到 SW_VERSION
      const source = `/* ---------- build-time constants ---------- */
const SW_VERSION = ${JSON.stringify(version)}
const SW_ASSETS = ${JSON.stringify(assets, null, 2)}
const SW_PRECACHE = ${JSON.stringify(PRECACHE, null, 2)}

${template}`

      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorkerPlugin()],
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
