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
  assert(timeoutError.code === 'RENDER_TIMEOUT', `超时错误码错误：${timeoutError.code}`)
  assert(/渲染超时/.test(timeoutError.message), `超时错误信息不明确：${timeoutError.message}`)
  console.log(`超时已触发：${timeoutError.message}`)

  const result = await renderer.render(BRIEF, { timeoutMs: 60_000, format: 'png', scale: 1 })
  assert(result.width > 0 && result.height > 0, '恢复后的渲染没有有效尺寸')
  assert(
    typeof result.dataUrl === 'string' && result.dataUrl.startsWith('data:image/png;base64,'),
    '恢复后的渲染没有返回 PNG Data URL',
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
