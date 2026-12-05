/**
 * 本地 HTTP 服务的访问边界。
 *
 * 仅监听 127.0.0.1 并不能阻止用户正在浏览的任意网页向 localhost 发请求。
 * 这里同时校验 Host（防 DNS rebinding）和 Origin（防跨源读取），
 * 无 Origin 的请求（curl、CLI、Agent）仍然放行。
 */
const LOCAL_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '::1', '[::1]'])

export function isAllowedHost(hostHeader, port) {
  if (typeof hostHeader !== 'string') return false
  const value = hostHeader.trim().toLowerCase()
  return (
    value === `127.0.0.1:${port}` ||
    value === `localhost:${port}` ||
    value === `[::1]:${port}`
  )
}

export function isAllowedOrigin(origin) {
  // 非浏览器客户端通常不带 Origin；这类请求不是跨源浏览器请求。
  if (!origin) return true
  try {
    const url = new URL(origin)
    if (url.protocol !== 'http:') return false
    return LOCAL_HOSTNAMES.has(url.hostname)
  } catch {
    return false
  }
}
