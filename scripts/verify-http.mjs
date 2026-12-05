/**
 * HTTP 背压校验：队列容量必须在读取请求体之前生效。
 *
 * 用 8 个只发送请求头、不发送 body 的连接占满队列，再发第 9 个；
 * 新实现应立即返回 429，而不是先等 40MB body 读完。
 * 然后关闭 8 个连接，确认队列槽位释放，正常请求还能出图。
 *
 * 用法：
 *   npm run verify:http
 */
import process from 'node:process'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { connect } from 'node:net'
import { join } from 'node:path'
import { ROOT } from './lib/renderer.mjs'

const PORT = Number(process.env.VERIFY_HTTP_PORT || 4202)
const VITE_PORT = PORT + 1
const MAX_QUEUE = 8

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms))
}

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

function openPartialBody(port, declaredLength = 100) {
  return new Promise((resolveOpen, rejectOpen) => {
    const socket = connect({ host: '127.0.0.1', port })
    socket.once('error', rejectOpen)
    socket.once('connect', () => {
      socket.write(
        `POST /api/render HTTP/1.1\r\n` +
          `Host: 127.0.0.1:${port}\r\n` +
          `Content-Type: application/json\r\n` +
          `Content-Length: ${declaredLength}\r\n` +
          `Connection: keep-alive\r\n` +
          `\r\n`,
      )
      resolveOpen(socket)
    })
  })
}

function readStatus(socket, timeoutMs = 3000) {
  return new Promise((resolveRead, rejectRead) => {
    let buffer = ''
    const cleanup = () => {
      clearTimeout(timer)
      socket.off('data', onData)
    }
    const timer = setTimeout(() => {
      cleanup()
      rejectRead(new Error('等待 HTTP 响应超时，队列容量检查可能仍在读取请求体'))
    }, timeoutMs)
    const onData = (chunk) => {
      buffer += chunk.toString('utf8')
      const lineEnd = buffer.indexOf('\r\n')
      if (lineEnd < 0) return
      cleanup()
      resolveRead(buffer.slice(0, lineEnd))
    }
    socket.on('data', onData)
    socket.once('error', (error) => {
      cleanup()
      rejectRead(error)
    })
  })
}

const brief = JSON.parse(await readFile(join(ROOT, 'examples', 'ai', 'books.json'), 'utf8'))
const server = spawn(process.execPath, [join(ROOT, 'scripts', 'ai.mjs'), 'serve'], {
  cwd: ROOT,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: {
    ...process.env,
    AI_PORT: String(PORT),
    AI_VITE_PORT: String(VITE_PORT),
  },
  detached: process.platform !== 'win32',
})
let serverOutput = ''
server.stdout.on('data', (chunk) => {
  serverOutput = (serverOutput + chunk.toString()).slice(-6000)
})
server.stderr.on('data', (chunk) => {
  serverOutput = (serverOutput + chunk.toString()).slice(-6000)
})

const partials = []
let ninth
let oversized
try {
  let ready = false
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/api/schema`, {
        signal: AbortSignal.timeout(2000),
      })
      if (response.ok) {
        ready = true
        break
      }
    } catch {
      // 服务尚未启动完成。
    }
    await sleep(500)
  }
  assert(ready, `HTTP 服务没有启动：${serverOutput}`)

  for (let index = 0; index < MAX_QUEUE; index += 1) {
    partials.push(await openPartialBody(PORT))
  }
  await sleep(500)

  ninth = await openPartialBody(PORT)
  const ninthStatus = await readStatus(ninth)
  assert(
    ninthStatus.startsWith('HTTP/1.1 429'),
    `第 ${MAX_QUEUE + 1} 个请求应返回 429，实际：${ninthStatus}`,
  )
  console.log(`队列满时第 ${MAX_QUEUE + 1} 个未读 body 的请求直接返回 429。`)

  // 关闭半截请求，让服务释放 8 个队列槽位。
  for (const socket of partials) socket.destroy()
  await sleep(700)

  // 若槽位没有释放，这里会拿到 429；渲染成功才说明释放逻辑生效。
  const response = await fetch(`http://127.0.0.1:${PORT}/api/render?json=1`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(brief),
    signal: AbortSignal.timeout(30_000),
  })
  const payload = await response.json()
  assert(response.status === 200, `槽位释放后渲染失败：${response.status} ${JSON.stringify(payload)}`)
  assert(payload.ok === true && typeof payload.dataUrl === 'string', '槽位释放后没有返回图片')
  assert(payload.diagnostics?.template?.applied === 'shelf', 'HTTP JSON 缺少模板诊断')
  assert(payload.diagnostics?.layout?.items > 0, 'HTTP JSON 缺少布局诊断')
  assert(payload.templateLevel === 'native', 'HTTP JSON 的模板等级不正确')
  console.log(`槽位释放后正常出图：${payload.width}×${payload.height}。`)

  oversized = await openPartialBody(PORT, 50 * 1024 * 1024)
  const oversizedStatus = await readStatus(oversized)
  assert(
    oversizedStatus.startsWith('HTTP/1.1 413'),
    `声明 50MB 的请求应直接返回 413，实际：${oversizedStatus}`,
  )
  console.log('声明超过 40MB 的请求直接返回 413。')
} finally {
  ninth?.destroy()
  for (const socket of partials) socket.destroy()
  oversized?.destroy()
  await stopProcessTree(server)
}
