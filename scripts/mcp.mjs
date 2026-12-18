#!/usr/bin/env node
/**
 * annual-apps-studio · MCP server（stdio）
 *
 * 把 scripts/ai.mjs 的 brief → 渲染链路包成 MCP 工具，
 * 让 Claude Desktop / Cursor / 其他 MCP 客户端可以直接生成海报。
 *
 * 注册（Claude Desktop claude_desktop_config.json）：
 *   {
 *     "mcpServers": {
 *       "annual-apps-studio": {
 *         "command": "node",
 *         "args": ["C:/path/to/annual-apps-studio/scripts/mcp.mjs"]
 *       }
 *     }
 *   }
 *
 * 协议：JSON-RPC 2.0，stdin/stdout 按行分隔；日志一律走 stderr，不能污染 stdout。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import {
  ROOT,
  extensionFor,
  normalizeFormat,
  normalizeScale,
  parseDataUrl,
  startRenderer,
} from './lib/renderer.mjs'

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
const SERVER_INFO = { name: 'annual-apps-studio', version: pkg.version || '0.0.0' }
const DEFAULT_PROTOCOL = '2025-06-18'

const TOOLS = [
  {
    name: 'render_poster',
    title: '生成年度海报',
    description:
      '把一份简化 brief 渲染成年海报 PNG/JPG/WebP。brief 只需给内容（kind / title / groups），' +
      '排版、配色、字体、图标匹配由项目完成。先用 get_schema 查可用的 kind、template、ratio、background。',
    inputSchema: {
      type: 'object',
      properties: {
        brief: {
          type: 'object',
          description:
            '海报内容。必填 kind（apps/creators/tier/list/films/books/music），可选 title、year、template、ratio、background、groups、items、footer 等。',
          additionalProperties: true,
        },
        format: { type: 'string', enum: ['png', 'jpg', 'webp'], description: '默认 png。' },
        scale: { type: 'number', enum: [1, 2, 3], description: '导出倍率，默认 1；2 适合高清分享。' },
        out: { type: 'string', description: '可选。保存路径；不传则写到 ai-output/mcp-<时间戳>.<ext>。' },
      },
      required: ['brief'],
    },
  },
  {
    name: 'get_schema',
    title: '查询 brief 规范',
    description:
      '返回完整的 brief 字段说明、7 类内容、16 套风格、6 种画幅、34 张精选背景、数量限制与 3 个示例。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'list_styles',
    title: '列出风格与适配',
    description:
      '列出 16 套风格及各自推荐的内容类型，以及每类内容的默认风格。比 get_schema 更短，适合先选风格。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
]

let rendererPromise = null
let queue = Promise.resolve()

/** 首次调用才启动 Vite + 浏览器，避免 MCP 客户端启动时干等。 */
function ensureRenderer() {
  if (!rendererPromise) {
    rendererPromise = startRenderer({ vitePort: Number(process.env.AI_MCP_VITE_PORT || 4181) })
    rendererPromise.catch(() => {
      rendererPromise = null
    })
  }
  return rendererPromise
}

function serial(task) {
  const run = queue.then(task, task)
  queue = run.catch(() => {})
  return run
}

async function closeRenderer() {
  if (!rendererPromise) return
  const pending = rendererPromise
  rendererPromise = null
  try {
    const renderer = await pending
    await renderer.close()
  } catch {
    // 启动本来就失败时无需再关。
  }
}

function textContent(text) {
  return { type: 'text', text }
}

function errorResult(message) {
  return { content: [textContent(message)], isError: true }
}

async function callRender(args) {
  const brief = args?.brief
  if (!brief || typeof brief !== 'object') {
    return errorResult('缺少 brief 对象。先用 get_schema 查看字段，或参考 examples。')
  }
  const format = normalizeFormat(args.format)
  const scale = normalizeScale(args.scale)
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const out = resolve(
    typeof args.out === 'string' && args.out.trim()
      ? args.out
      : join(ROOT, 'ai-output', `mcp-${stamp}.${extensionFor(format)}`),
  )

  const renderer = await ensureRenderer()
  const result = await serial(() => renderer.render(brief, { format, scale }))
  const { mime, buffer } = parseDataUrl(result.dataUrl)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, buffer)

  const summary = {
    ok: true,
    file: out,
    width: result.width,
    height: result.height,
    scale: result.scale,
    capped: result.capped,
    format,
    bytes: buffer.length,
    kind: result.doc.kind,
    template: result.doc.kind === 'tier' ? 'tier' : result.doc.templateId,
    requestedTemplate: result.diagnostics.template.requested,
    appliedTemplate: result.diagnostics.template.applied,
    templateLevel: result.diagnostics.template.level,
    ratio: result.doc.ratio,
    diagnostics: result.diagnostics,
    consoleErrors: result.consoleErrors,
  }

  return {
    content: [
      textContent(`${JSON.stringify(summary, null, 2)}\n\n海报已保存到：${out}`),
      { type: 'image', data: result.dataUrl.slice(result.dataUrl.indexOf(',') + 1), mimeType: mime },
    ],
  }
}

async function callTools(name, args) {
  if (name === 'render_poster') return callRender(args)
  if (name === 'get_schema' || name === 'list_styles') {
    const renderer = await ensureRenderer()
    if (name === 'get_schema') {
      return { content: [textContent(JSON.stringify(renderer.schema, null, 2))] }
    }
    const compact = {
      contentKinds: renderer.schema.contentKinds.map((kind) => ({
        id: kind.id,
        name: kind.name,
        defaultTemplate: kind.defaultTemplate,
        layouts: kind.layouts,
        recommendedThemes: kind.recommendedThemes,
        suggestedTemplates: kind.suggestedTemplates,
        noteLabel: kind.noteLabel,
      })),
      templates: renderer.schema.templates,
      ratios: renderer.schema.ratios,
      limits: renderer.schema.limits,
    }
    return { content: [textContent(JSON.stringify(compact, null, 2))] }
  }
  return errorResult(`未知工具：${name}`)
}

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`)
}

function reply(id, result) {
  send({ jsonrpc: '2.0', id, result })
}

function replyError(id, code, message) {
  send({ jsonrpc: '2.0', id, error: { code, message } })
}

async function handle(message) {
  const { id, method, params } = message
  const isNotification = id === undefined || id === null

  if (method === 'initialize') {
    reply(id, {
      protocolVersion:
        typeof params?.protocolVersion === 'string' ? params.protocolVersion : DEFAULT_PROTOCOL,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
      instructions:
        '生成年度软件 / 书影音 / 榜单海报。先调用 get_schema 了解 brief 字段，' +
        '再调用 render_poster；返回图片并写入 ai-output/。',
    })
    return
  }

  if (method === 'notifications/initialized' || method === 'initialized') return

  if (method === 'ping') {
    if (!isNotification) reply(id, {})
    return
  }

  if (method === 'tools/list') {
    reply(id, { tools: TOOLS })
    return
  }

  if (method === 'tools/call') {
    const name = params?.name
    const args = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {}
    try {
      const result = await callTools(name, args)
      reply(id, result)
    } catch (error) {
      const messageText = error instanceof Error ? error.message : String(error)
      process.stderr.write(`[mcp] ${name} 失败：${messageText}\n`)
      reply(id, errorResult(messageText))
    }
    return
  }

  if (method === 'resources/list') {
    reply(id, { resources: [] })
    return
  }

  if (method === 'prompts/list') {
    reply(id, { prompts: [] })
    return
  }

  // notifications/* 一律静默；未知请求返回 -32601。
  if (isNotification) return
  replyError(id, -32601, `Method not found: ${method}`)
}

function handleLine(line) {
  let message
  try {
    message = JSON.parse(line)
  } catch {
    replyError(null, -32700, 'Parse error')
    return
  }
  if (!message || typeof message !== 'object' || Array.isArray(message)) {
    replyError(null, -32600, 'Invalid Request')
    return
  }
  track(
    handle(message).catch((error) => {
      const text = error instanceof Error ? error.message : String(error)
      replyError(message.id ?? null, -32603, text)
    }),
  )
}

let buffer = ''
const pending = new Set()

function track(task) {
  pending.add(task)
  task.finally(() => pending.delete(task))
  return task
}

process.stdin.setEncoding('utf8')
process.stdin.on('data', (chunk) => {
  buffer += chunk
  let index = buffer.indexOf('\n')
  while (index >= 0) {
    const line = buffer.slice(0, index).trim()
    buffer = buffer.slice(index + 1)
    if (line) handleLine(line)
    index = buffer.indexOf('\n')
  }
})

let closing = false
async function shutdown(code = 0) {
  if (closing) return
  closing = true
  // stdin 关闭时可能还有渲染在飞，先等它把响应写完再关浏览器。
  await Promise.allSettled([...pending])
  await queue.catch(() => {})
  await closeRenderer()
  process.exit(code)
}

process.stdin.on('end', () => {
  shutdown(0)
})
process.once('SIGINT', () => shutdown(0))
process.once('SIGTERM', () => shutdown(0))

process.stderr.write(`[mcp] ${SERVER_INFO.name} v${SERVER_INFO.version} 已启动（stdio）\n`)
