/**
 * public/ 静态资源的部署基址。
 *
 * 本地开发与根域部署时 `import.meta.env.BASE_URL` 是 `/`，返回值与传入路径一致；
 * 部署到 GitHub Pages 的子路径（`/annual-apps-studio/`）时自动补上前缀。
 * 只处理以 `/` 开头的站内路径，data: / http(s): 原样返回。
 */
export function asset(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path
  const base = import.meta.env.BASE_URL || '/'
  return `${base.replace(/\/$/, '')}${path}`
}
