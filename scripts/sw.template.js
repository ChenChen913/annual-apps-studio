/**
 * Service Worker 模板。
 *
 * 构建时由 `vite.config.ts` 里的 `serviceWorkerPlugin` 读取，在文件最前面插入三个
 * 构建常量后输出到 `dist/sw.js`：
 *  - SW_VERSION：本次构建的内容哈希，决定缓存名；
 *  - SW_BASE：部署基址（`/` 或 GitHub Pages 的 `/<repo>/`），离线回退页要用它；
 *  - SW_ASSETS：构建产出的 hashed 资源（js / css）；
 *  - SW_PRECACHE：公共目录里需要离线可用的固定资源（已含基址）。
 *
 * 相比旧版的两个关键改动：
 *  1. 缓存名带构建哈希。旧版固定 `annual-apps-studio-v1`，发版后旧缓存永远不失效。
 *  2. 预缓存逐条 `add` 并各自 catch。旧版用 `cache.addAll`，它是原子的，
 *     任何一个图标改名都会让整个 install 失败，离线能力静默消失。
 */
const PREFIX = 'annual-apps-studio:' + encodeURIComponent(SW_BASE) + ':'
const CACHE_NAME = PREFIX + SW_VERSION
const BUILD_ASSETS = SW_ASSETS
const PRECACHE = SW_PRECACHE

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      // 入口页必须一起预缓存：首次访问时 SW 还没接管页面，导航响应不会被
      // fetch 处理器写入缓存；只缓存 JS/CSS 的话，用户装完直接离线刷新会失败。
      const urls = [...new Set([SW_BASE, ...PRECACHE, ...BUILD_ASSETS])]
      await Promise.all(
        urls.map(async (url) => {
          try {
            await cache.add(new Request(url, { cache: 'reload' }))
          } catch (error) {
            // 入口和运行时不可缺，安装失败时继续使用旧版本。
            if (url === SW_BASE || BUILD_ASSETS.includes(url)) throw error
            console.warn('[sw] 预缓存跳过', url, error)
          }
        }),
      )
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  // 在线图标搜索等跨域请求交给浏览器直接走网络
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SW_BASE)) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (!response.ok || url.pathname !== SW_BASE) return response
          const copy = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(SW_BASE, copy))
          return response
        })
        .catch(async () => (await (await caches.open(CACHE_NAME)).match(SW_BASE, { ignoreVary: true })) ?? Response.error()),
    )
    return
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(cache => cache.match(request, { ignoreVary: true })).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() => cached ?? Response.error())
      return cached ?? network
    }),
  )
})
