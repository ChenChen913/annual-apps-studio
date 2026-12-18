# AI 接口：让外部 Agent 直接生成海报

## 排版诊断与严格模式

在 brief 里设置 `"strictLayout": true` 可以拒绝有文字省略、局部越界、遮挡或标题超限的图片。默认模式将这些问题放进 `diagnostics.warnings`。预期条目缺失、完全不可见或图片解码失败时，两种模式都会停止渲染。严格模式不会替换输入内容，也不会自动拆页。

CLI、MCP 以及 HTTP 的 `?json=1` 响应提供 `diagnostics`。可查看 `layout.escapedExamples` 和 `layout.adjustments` 定位条目。二进制 HTTP 响应通过 `X-Annual-Layout-Overflow`、`X-Annual-Layout-Warnings` 和 `X-Annual-Template-Level` 说明排版及适配情况。仅文字省略时也应检查警告数量。

标题上限 60 字，分组名 20 字，名称和副标题各 30 字，每项最多 3 个标签，每个标签最多 12 字。备注上限取决于内容类型。超限会收到字段错误。旧工程的历史长文本仍予保留。

## 接口入口

这个项目现在有三种“给 AI 用”的入口：

1. **MCP server**：`npm run mcp`，Claude Desktop / Cursor 等客户端直接挂载，作为工具调用。
2. **HTTP 服务**：`npm run ai:serve`，外部 Agent 调 `POST /api/render`。
3. **单次命令**：`npm run ai -- render --input brief.json`，跑完自动退出。

三者共用同一套浏览器渲染链路：把 brief 归一化成 `PosterDoc` → 导入页面 → 等 React 渲染 → 用项目原有的 DOM → canvas 导出。**不是另写一套模板，也不会出现“AI 生成的图和界面里不一样”。**

> 这个接口不包含大模型。你的 AI Agent 负责理解“给我做一个最喜欢的书单”，把它整理成下面的 brief；项目负责排版、配色、字体和出图。

---

## 1. 启动

```bash
npm install
npm run ai:serve
```

默认只监听本机：

```text
http://127.0.0.1:4310
```

可用环境变量改端口：

```bash
AI_PORT=4310
AI_VITE_PORT=4180
AI_RENDER_TIMEOUT_MS=60000
CHROME_PATH=/path/to/chrome
```

`ai:serve` 会临时启动一个 Vite 页面和一个无头 Chrome / Edge；按 `Ctrl+C` 会一起关掉。

不想常驻服务时，用单次命令：

```bash
npm run ai -- render --input examples/ai/books.json --out ai-output/books.png --scale 2
```

它会启动临时页面、出图、关闭浏览器和 Vite，不会留下后台进程。

---

## 2. HTTP 接口

### `GET /api/schema`

返回当前版本支持的内容类型、模板、画幅、背景、字段说明和示例。**Agent 第一次接入时先读这个接口**，不要硬编码模板列表。

```bash
curl http://127.0.0.1:4310/api/schema
```

### `GET /api/examples`

返回内置示例 brief，适合直接试跑。

### `POST /api/render`

请求体：

```json
{
  "brief": {
    "kind": "books",
    "title": "2026 年我最喜欢的书",
    "ratio": "4:5",
    "groups": [
      {
        "name": "文学",
        "items": [
          { "name": "百年孤独", "subtitle": "加西亚·马尔克斯", "rating": 5, "note": "值得重读" }
        ]
      }
    ]
  },
  "options": { "format": "png", "scale": 2 }
}
```

默认返回 `image/png` 二进制，可以直接重定向到文件：

```bash
curl -X POST http://127.0.0.1:4310/api/render \
  -H "Content-Type: application/json" \
  --data-binary @examples/ai/books.json \
  -o ai-output/books.png
```

响应头包含：

```text
X-Annual-Width: 3200
X-Annual-Height: 4000
X-Annual-Scale: 2
X-Annual-Template: shelf
X-Annual-Template-Level: native
X-Annual-Layout-Overflow: false
X-Annual-Layout-Warnings: 0
X-Annual-Ratio: 4:5
```

需要 JSON 时加 `?json=1`，返回 `dataUrl`、尺寸、`consoleErrors` 和 `diagnostics`：

```json
{
  "ok": true,
  "width": 1600,
  "height": 2000,
  "kind": "books",
  "template": "shelf",
  "requestedTemplate": null,
  "appliedTemplate": "shelf",
  "templateLevel": "native",
  "diagnostics": {
    "template": { "level": "native", "reason": "这是「年度书单」的默认版式。" },
    "layout": {
      "overflow": false,
      "shrunk": false,
      "dense": false,
      "reasons": [],
      "adjustments": []
    },
    "warnings": []
  }
}
```

```bash
curl -X POST "http://127.0.0.1:4310/api/render?json=1" \
  -H "Content-Type: application/json" \
  --data-binary @examples/ai/books.json
```

Windows PowerShell 等价写法：

```powershell
Invoke-WebRequest -Uri http://127.0.0.1:4310/api/render `
  -Method Post -ContentType application/json `
  -InFile examples/ai/books.json -OutFile ai-output/books.png
```

`format` 支持 `png` / `jpg` / `webp`；`scale` 支持 `1` / `2` / `3`，默认 `1`。2 倍适合高清分享，3 倍文件会明显变大。

### 模板兼容与布局诊断

`GET /api/schema` 的 `contentKinds[].recommendedThemes` 是完整支持该内容的风格；`templateMatrix` 同时给出 `layouts`、`defaultTemplate` 和 `nonRecommendedThemes`。不在推荐列表里的组合仍然可以渲染，只是可能降级：

- `templateLevel: "native"`：使用该内容的默认版式；
- `templateLevel: "recommended"`：使用推荐风格；
- `templateLevel: "fallback"`：请求的风格被保留，但字段/版式需要手动微调；`diagnostics.template.reason` 会说明具体降级点；
- `templateLevel: "coerced"`：结构性不兼容（如名录请求其他风格、清单请求图标网格），已替换为可用模板；`requestedTemplate` 与 `appliedTemplate` 会同时返回。

`diagnostics.layout` 的 `overflow` / `shrunk` / `dense` 不是控制台错误，而是可行动告警：`reasons` 说明为什么挤、`adjustments` 给出可修改的 brief 字段（`items` / `groups` / `ratio` / `template` / `title`）。Agent 应先看 `diagnostics.warnings`，再决定是否重试或换模板，不要静默忽略 `templateLevel: "coerced"`。

---

## 3. MCP server

`scripts/mcp.mjs` 用 stdio + JSON-RPC 2.0 把同一条渲染链路暴露成 MCP 工具，零额外依赖。

注册到 Claude Desktop 的 `claude_desktop_config.json`：

```json
{
  "mcpServers": {
    "annual-apps-studio": {
      "command": "node",
      "args": ["C:/Users/11853/Desktop/annual-apps-2026/scripts/mcp.mjs"]
    }
  }
}
```

Cursor 等客户端同理，命令是 `node`，参数指向 `scripts/mcp.mjs`。也可以在项目目录直接 `npm run mcp` 用 MCP Inspector 调试。

提供的工具：

| 工具 | 作用 |
| --- | --- |
| `render_poster` | 输入 `brief`，可选 `format` / `scale` / `out`；返回图片内容和保存路径 |
| `get_schema` | 完整 brief 规范：7 类内容、16 套风格、6 种画幅、34 张精选背景、限制与示例 |
| `list_styles` | 精简版：每类内容的默认风格 + 推荐风格 + 16 套风格列表 |

`render_poster` 不传 `out` 时写到 `ai-output/mcp-<时间戳>.png`；同一次会话里浏览器只启动一次，多次调用复用。

首次调用才启动 Vite（默认 4181）和无头浏览器，所以刚挂载时不会拖慢客户端启动；进程退出时会自动关闭。端口可用 `AI_MCP_VITE_PORT` 改。

> stdio 模式下 stdout 只走协议，日志全部写 stderr。调试时不要把 `console.log` 加进 `mcp.mjs`。

---

## 4. brief 怎么写

最小可用 brief 只有 `kind` 和一组条目：

```json
{
  "kind": "music",
  "title": "我最近循环的专辑",
  "items": [
    { "name": "Blonde", "subtitle": "Frank Ocean", "note": "深夜、耳机、不要说话。" }
  ]
}
```

### 顶层字段

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `kind` | 是 | `apps` / `creators` / `tier` / `list` / `films` / `books` / `music` |
| `title` | 否 | 海报标题，最多 60 字 |
| `year` | 否 | 年份，1970–2999 |
| `template` | 否 | 风格 id，见 `/api/schema`；不传用该内容类型默认版式 |
| `style` | 否 | `template` 的别名 |
| `ratio` | 否 | `16:9` / `4:5` / `3:4` / `1:1` / `9:16` / `2:3` |
| `groups` | 否 | 分组数组，每组 `{ name, items }`；最多 24 组 |
| `categories` | 否 | `groups` 的别名 |
| `items` | 否 | 只有一组时的快捷写法 |
| `groupName` | 否 | 只有一组且未写 `groups` 时的组名 |
| `footer` | 否 | 覆盖页脚：`note` / `credit` / `promo` / `promoName` |
| `background` | 否 | 年度软件未指定时跟随模板推荐图。可选 id 见 `/api/schema` 的 `backgrounds`。已下架的旧 id 仍可显式使用 |
| `backgroundImage` | 否 | 自定义背景图，必须是 `data:image/...` |
| `autoCover` | 否 | 作品类没给封面、创作者没给头像时，是否自动生成抽象封面 / 首字头像，默认 `true` |
| `dim` | 否 | 背景压暗，0–65 |
| `color` | 否 | 文字颜色，`#rrggbb` |
| `names` | 否 | 是否显示条目名称 |
| `showMeta` | 否 | 是否显示评分等元信息 |
| `shadow` | 否 | 是否给文字加阴影 |
| `iconShape` | 否 | `squircle` / `circle` |

### 条目字段

| 字段 | 说明 |
| --- | --- |
| `name` | 条目名，最多 30 字 |
| `note` | 一句话备注 / 推荐语；榜单里是“一句话理由” |
| `subtitle` | 作者 / 导演 / 歌手，最多 30 字 |
| `rating` | 0–5，作品类与软件类可用 |
| `cover` | 封面或图标，必须是 `data:image/...`；也接受 `icon` / `iconSrc` |
| `libraryId` | 内置图标 id；年度软件 / 榜单不传时会按名称自动匹配常见图标 |
| `year` | 作品发布年 |
| `focusX` / `focusY` | 封面裁切焦点 0–100 |
| `done` | 清单条目是否已完成 |
| `tags` | 最多 3 个短标签 |

### 内容类型与默认版式

| kind | 内容 | 默认版式 | 说明 |
| --- | --- | --- | --- |
| `apps` | 年度软件 | `elegant` | 图标网格；可传 `libraryId` 或 `cover` |
| `creators` | AI 创作者 / 信息源 | `index` | 固定索引网格；`note` 可放平台或网址；没头像时自动生成首字渐变头像 |
| `tier` | 年度榜单 | 内置榜单版式 | 分组名就是 S / A / B / C；`note` 建议 ≤30 字 |
| `list` | 清单 / 待办 | `todo` | 可传 `receipt` 切换热敏小票；`done` 控制勾选 |
| `films` | 年度片单 | `coverWall` | 没给封面时自动生成抽象封面；其他风格会标「需微调」，封面可能裁成方形 |
| `books` | 年度书单 | `shelf` | 书脊货架；改用 `magazine` / `minimal` 等网格风格会降级，需手动微调 |
| `music` | 年度音乐 | `coverWall` | 没给封面时自动生成抽象封面；其他风格会标「需微调」 |

风格列表里的 `index` 只用于 `creators`，`tier` 是内容类型不是风格；`tier` 的 `template` 不参与外观。`fallback` 组合不会被拒绝；只有 `coerced` 表示 `template` 被系统替换。

---

## 5. 图片封面

`cover` / `icon` / `backgroundImage` 只接受 data URL：

```json
{
  "name": "某本书",
  "cover": "data:image/webp;base64,UklGR..."
}
```

这样设计的原因：渲染在浏览器里完成，直接传本地文件路径浏览器读不到；传远程 URL 又会遇到跨域污染 canvas。外部 Agent 如果生成了本地封面，先转成 base64 data URL 再放进 brief。

没有封面时：

- `films` / `books` / `music` 默认自动生成抽象 SVG 封面，不会只剩一个占位字。
- `creators` 没头像时自动生成首字渐变头像。
- `apps` / `tier` 会尝试按名称匹配内置图标（例如 `Claude Code`、`ChatGPT`、`Notion AI`）。
- 仍然没有图时，模板会走自己的缺图占位。

---

## 6. 给 AI Agent 的系统提示词

把下面这段交给你的 Agent，它就知道怎么“利用这个项目”：

```text
你可以使用本机的 annual-apps-2026 项目为我生成海报。

项目路径：C:\Users\11853\Desktop\annual-apps-2026
接口文档：C:\Users\11853\Desktop\annual-apps-2026\docs\ai-interface.md

当我说“用这个项目给我做一张书单 / 片单 / 音乐 / 软件 / 榜单 / 清单”时：
1. 先读接口文档；如果本地服务没起，在项目目录运行 npm run ai:serve。
2. 读 GET http://127.0.0.1:4310/api/schema，按当前支持的 kind、template、ratio、background 组织 brief。
3. 内容由你根据我的要求自由发挥：标题、分组、条目、推荐语都可以你来写；但不要编造我未提供的私人事实。
4. 调 POST http://127.0.0.1:4310/api/render，把返回的图片保存到项目的 ai-output/ 目录。
5. 把图片路径、使用的模板和画幅告诉我；如果我想改，再基于同一份 brief 调整。

注意：这个项目只负责排版和出图，不负责理解自然语言；brief 由你生成。
不要把服务暴露到公网，默认只监听 127.0.0.1。
```

---

## 7. 示例文件

| 文件 | 内容 |
| --- | --- |
| `examples/ai/books.json` | 8 本书、两个分组、4:5 书脊货架 |
| `examples/ai/music.json` | 6 张专辑、两个分组、4:5 封面墙 |
| `examples/ai/ranking.json` | 3 档 AI 工具榜单、4:5 |

```bash
npm run ai -- render --input examples/ai/books.json --out ai-output/books.png --scale 2
npm run ai -- render --input examples/ai/music.json --out ai-output/music.png --scale 2
npm run ai -- render --input examples/ai/ranking.json --out ai-output/ranking.png --scale 2
```

---

## 8. 边界与排查

- **只监听本机**：`127.0.0.1`，没有鉴权。不要加 `--host 0.0.0.0` 后暴露到公网。
- **跨源边界**：只接受 Host 为 `127.0.0.1:<AI_PORT>` / `localhost:<AI_PORT>` 的请求（防 DNS rebinding）；浏览器请求的 `Origin` 必须是本机 `http://127.0.0.1:*` 或 `http://localhost:*`，否则返回 403。响应不再发送 `Access-Control-Allow-Origin: *`，只回显通过校验的本机 Origin；curl / CLI / MCP 这类不带 Origin 的请求仍然放行。
- **一次只渲染一张**：服务内部串行排队，最多 8 个请求处于排队/处理状态。队列容量在读取请求体之前检查；超出立即返回 429 并关闭连接，不再继续接收 body。连接数另限制为 16，避免慢连接占满文件描述符。
- **请求体与超时**：JSON 请求体上限 40MB；`Content-Length` 超限会在读取前直接返回 413，chunked 超限会中断连接；请求体不完整返回 400。请求头 15 秒、请求体 60 秒超时。单张渲染默认 60 秒超时（`AI_RENDER_TIMEOUT_MS` 可改）；超时返回 504，当前请求失败，浏览器会自动重建，下一张可继续渲染。
- **图片 data URL**：brief 里的图标 / 封面 data URL 上限 5MB，背景 data URL 上限 20MB；超限会返回明确错误，避免 Agent 传入超大 base64 拖慢渲染。
- **浏览器依赖**：需要 Chrome 或 Edge；找不到时设置 `CHROME_PATH`。`playwright-core` 不自带浏览器。
- **端口占用**：`AI_PORT` / `AI_VITE_PORT` 可改；Vite 使用 `--strictPort`，端口被占用会直接报错。
- **大图**：2 倍 / 3 倍会显著增大 PNG；分享优先 2 倍，印刷再上 3 倍。
- **安全**：外部 Agent 传来的 brief 会经过 `sanitizeDoc` 校验；超过 120 条、24 组会直接拒绝，不会把页面写坏。`?ai=1` 渲染页使用内存存储，不会读写编辑器在 IndexedDB 里的当前海报。
