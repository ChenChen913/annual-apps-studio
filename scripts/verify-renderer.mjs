/**
 * 渲染器超时与自动恢复校验。
 *
 * 这里不 mock 浏览器：先用 1ms 超时强制触发一次超时，确认 renderer 会重建
 * browser/context/page；再用正常超时渲染下一张，确认队列没有被卡死。
 *
 * 用法：
 *   npm run verify:renderer
 */
import process from 'node:process'
import { spawn } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, startRenderer } from './lib/renderer.mjs'

const PORT = Number(process.env.VERIFY_RENDERER_PORT || 4198)
const BRIEF = {
  kind: 'books',
  title: '渲染器恢复测试',
  groups: [{ name: '测试', items: [{ name: '一本书', subtitle: '作者' }] }],
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

let renderer
try {
  renderer = await startRenderer({ vitePort: PORT, renderTimeoutMs: 5000 })

  let timeoutError
  try {
    await renderer.render(BRIEF, { timeoutMs: 1, format: 'png', scale: 1 })
  } catch (error) {
    timeoutError = error
  }
  assert(timeoutError, '1ms 超时没有抛出错误')
  assert(timeoutError.code === 'RENDER_TIMEOUT', `超时错误码错误：${timeoutError.code}，信息：${timeoutError.message}`)
  assert(/渲染超时/.test(timeoutError.message), `超时错误信息不明确：${timeoutError.message}`)
  console.log(`超时已触发：${timeoutError.message}`)

  const result = await renderer.render(BRIEF, { timeoutMs: 60_000, format: 'png', scale: 1 })
  assert(result.width > 0 && result.height > 0, '恢复后的渲染没有有效尺寸')
  assert(
    typeof result.dataUrl === 'string' && result.dataUrl.startsWith('data:image/png;base64,'),
    '恢复后的渲染没有返回 PNG Data URL',
  )
  assert(result.diagnostics, '渲染结果缺少 diagnostics')
  assert(result.diagnostics.template.level === 'native', '书单默认模板的诊断等级应为 native')
  assert(result.diagnostics.template.applied === 'shelf', '书单默认模板应为 shelf')
  assert(result.diagnostics.layout, '渲染结果缺少布局诊断')
  console.log(
    `诊断：template=${result.diagnostics.template.applied}/${result.diagnostics.template.level}，` +
      `overflow=${result.diagnostics.layout.overflow}，warnings=${result.diagnostics.warnings.length}`,
  )
  console.log(`恢复后渲染：${result.width}×${result.height}，PNG ${Math.round(result.dataUrl.length / 1024)} KB`)
  console.log('渲染器超时恢复通过。')
} finally {
  if (renderer) await renderer.close()
}

// CLI 的 render 分支曾因为漏 import dirname 直接失败；这里做一次真实出图烟测。
const cliOut = join(ROOT, '.cache', 'verify-renderer-cli.png')
rmSync(cliOut, { force: true })
const cli = spawn(
  process.execPath,
  [
    join(ROOT, 'scripts', 'ai.mjs'),
    'render',
    '--input',
    join(ROOT, 'examples', 'ai', 'books.json'),
    '--out',
    cliOut,
    '--scale',
    '1',
  ],
  {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, AI_VITE_PORT: String(PORT + 1) },
  },
)

let cliStdout = ''
let cliStderr = ''
cli.stdout.on('data', (chunk) => {
  cliStdout = (cliStdout + chunk.toString()).slice(-4000)
})
cli.stderr.on('data', (chunk) => {
  cliStderr = (cliStderr + chunk.toString()).slice(-4000)
})
const cliCode = await new Promise((resolveExit, rejectExit) => {
  cli.once('error', rejectExit)
  cli.once('exit', resolveExit)
})
assert(cliCode === 0, `CLI render 退出码 ${cliCode}：${cliStderr || cliStdout}`)
assert(existsSync(cliOut), 'CLI render 没有生成输出文件')
assert(cliStdout.includes('"ok": true'), `CLI render 输出异常：${cliStdout}`)
rmSync(cliOut, { force: true })
console.log('CLI render 烟测通过。')

// HTTP 路径也必须把渲染超时暴露为 504，而不是让请求一直挂着。
const HTTP_PORT = PORT + 2
const HTTP_VITE_PORT = PORT + 3
const httpServer = spawn(
  process.execPath,
  [join(ROOT, 'scripts', 'ai.mjs'), 'serve'],
  {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      AI_PORT: String(HTTP_PORT),
      AI_VITE_PORT: String(HTTP_VITE_PORT),
      AI_RENDER_TIMEOUT_MS: '1',
    },
    detached: process.platform !== 'win32',
  },
)
let httpServerOutput = ''
httpServer.stdout.on('data', (chunk) => {
  httpServerOutput = (httpServerOutput + chunk.toString()).slice(-4000)
})
httpServer.stderr.on('data', (chunk) => {
  httpServerOutput = (httpServerOutput + chunk.toString()).slice(-4000)
})

async function stopProcessTree(child) {
  if (!child || child.exitCode !== null) return
  await new Promise((resolveStop) => {
    const killer =
      process.platform === 'win32'
        ? spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
        : null
    if (killer) {
      killer.once('error', resolveStop)
      killer.once('exit', resolveStop)
      return
    }
    try {
      process.kill(-child.pid, 'SIGTERM')
    } catch {
      child.kill('SIGTERM')
    }
    setTimeout(resolveStop, 500)
  })
}

try {
  let httpReady = false
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${HTTP_PORT}/api/schema`, {
        signal: AbortSignal.timeout(2000),
      })
      if (response.ok) {
        httpReady = true
        break
      }
    } catch {
      // 服务尚未启动完成。
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 500))
  }
  assert(httpReady, `HTTP 服务没有启动：${httpServerOutput}`)

  const timeoutResponse = await fetch(`http://127.0.0.1:${HTTP_PORT}/api/render?json=1`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(BRIEF),
    signal: AbortSignal.timeout(30_000),
  })
  const timeoutPayload = await timeoutResponse.json()
  assert(
    timeoutResponse.status === 504,
    `HTTP 渲染超时应返回 504，实际 ${timeoutResponse.status}：${JSON.stringify(timeoutPayload)}`,
  )
  assert(/渲染超时/.test(timeoutPayload.error || ''), `HTTP 超时错误不明确：${JSON.stringify(timeoutPayload)}`)
  console.log('HTTP 渲染超时返回 504。')
} finally {
  await stopProcessTree(httpServer)
}
