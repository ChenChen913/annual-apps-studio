# 我的年度软件 · 海报编辑器

[![Deploy](https://github.com/ChenChen913/annual-apps-studio/actions/workflows/deploy.yml/badge.svg)](https://github.com/ChenChen913/annual-apps-studio/actions/workflows/deploy.yml)
[![CI](https://github.com/ChenChen913/annual-apps-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/ChenChen913/annual-apps-studio/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/ChenChen913/annual-apps-studio?color=2f6b58)](https://github.com/ChenChen913/annual-apps-studio/releases)

把这一年的软件、常看的创作者、一份年度榜单、一份待办清单，或一组电影 / 书 / 专辑做成一页可编辑海报。内置 **16 套风格 × 6 种画幅 × 67 张背景 × 115 个软件图标**，七种内容类型：年度软件、AI 创作者与信息源、年度榜单、清单 / 待办、年度片单、年度书单、年度音乐；所有内容都在浏览器里改，导出 PNG / JPG / WebP、Markdown / 纯文本，也能直接打印。

**[→ 在线试用](https://chenchen913.github.io/annual-apps-studio/)** · [本地运行](#本地运行) · [AI 接口](#ai-接口) · [产品文档](#产品文档)

![16 套风格，每套独立的视觉语言](docs/assets/styles.jpg)

![改内容 → 选风格 → 换画幅 → 导出](docs/assets/demo.gif)

> 截图与 GIF 来自真实构建（`npm run capture:gallery`），不是设计稿。

> 素材来源与许可见 [ASSETS_LICENSE.md](./ASSETS_LICENSE.md)。代码与素材的许可**分开处理**。

---

## 功能

### 内容与风格

- **内容类型**：「内容」面板顶部先选这张海报在讲什么——**年度软件**（图标网格）、**AI 创作者与信息源**（索引网格）、**年度榜单**（S/A/B/C 分档）、**清单 / 待办**（单列勾选）、**年度片单 / 年度书单 / 年度音乐**（封面网格或书架）。名录不再出现在风格列表里，它是一类内容，不是一套皮肤。
- **名录内容可编辑**：载入示例后可在「内容」面板增删分类、改名、换头像、调顺序；信息站分类会自动显示名称 + 网址，网址保留 `www.` 原始写法。头像与站点图标的核对流程见 [`docs/avatar-sourcing.md`](docs/avatar-sourcing.md)。
- **年度榜单**：载入示例得到 S/A/B/C 四档 12 条 AI 工具，每档可增删改名，条目可拖动换档；每条写「一句话理由」（≤30 字）。榜单使用专用版式，按画幅自动缩放图标、收窄分栏，风格暂时不生效。
- **清单 / 待办**：三组 8 条示例，条目可直接勾选，完成项自动划线并计入「完成 x/y」。两套专用风格：**热敏小票**（等宽字、点线引导、撕边与条码，推荐 9:16）与**待办便签**（胶带、手写感、勾选框，推荐 4:5）；字号按画幅高度自动缩放，16:9 也不会越界。
- **作品类内容**：片单 / 书单 / 音乐三套示例（12 部片、30 本书、12 张专辑）。封面可上传本地图片（保留原比例、最长边 1440），也可用渐变占位；上传后能拖动水平 / 垂直焦点决定裁切位置。书单按文学 / 传记 / 社科分三排书架，30 本在 6 种画幅下自动收窄书脊、不越界。示例封面是本地生成的抽象图形，不是真实海报。
- **预览里直接拖动**：右侧实时预览里按住软件图标就能换位——同一分类内排序，或拖到别的分类（含分类标题）完成跨分类移动；落点用绿色插入线提示，松手立即生效，`Ctrl / Cmd + Z` 可撤销。榜单里拖动条目等同于换档。拖拽只改顺序，不动画幅、间距与字体参数。
- **移动端放大预览**：390px 窄屏下可点「放大」把预览切到 2×，在预览区内滑动查看细节；再点「适应」恢复完整画面，双击预览空白处也可切换。
- **16 套风格**：雅致、像素、可爱、杂志、极简、赛博、手账、新粗野、终端、Y2K、电影、报纸，另有小票、便签两套清单版式，封面墙、书脊货架两套作品版式。每套有独立的视觉语言（杂志的编辑式分栏、终端的等宽字体与两段式信息区、手账的胶带与便签、电影的全幅主视觉等），不是同一套卡片换配色。风格只负责长什么样，切风格不会丢内容。
- **风格兼容提示**：每种内容有完整适配的推荐风格；选中非推荐组合时卡片会标「需微调」并说明会丢什么（例如电影封面被裁成方形、书脊被摊平），但仍可切换、渲染和导出。AI 接口同时返回 `templateLevel` 与具体 `diagnostics`，不会静默替换用户请求的风格。
- **字体搭配**：每套风格在「风格」面板提供 19 套快速搭配；标题与分类可分别选 10 款中文字体和 18 款英数 / 数字字体，英文与数字不再被动继承中文字形。正文保持模板自己的排版；换风格会回到该风格的默认搭配。
- **6 种画幅**：16:9（1600×900）、4:5（1600×2000）、3:4（1200×1600）、1:1（1600×1600）、9:16（1080×1920）、2:3（1200×1800）。切换画幅会按画布重新推导列数、图标尺寸、行距与起始位置，竖版不会再被压回横版参数。
- **风格 × 画幅联动**：每套风格在每个画幅下有独立的默认布局；手动调过的参数在切换风格时按明确规则重置（见「行为约定」）。
- **导出预设**：小红书、朋友圈、手机壁纸、高清横图、方图，一键切换画幅 / 倍率 / 格式。
- **AI 接口**：`npm run mcp` 把出图能力挂成 MCP 工具（Claude Desktop / Cursor 可直接调用）；`npm run ai:serve` 启动本机 HTTP 服务，外部 AI Agent 用一份简化 brief 就能生成书单 / 片单 / 音乐 / 软件 / 榜单 / 清单海报；也支持 `npm run ai -- render` 单次出图。接口说明见 [`docs/ai-interface.md`](./docs/ai-interface.md)。
- **文字与打印**：项目面板可下载 Markdown / 纯文本（空列省略、评分转 ★☆、清单保留 `- [x]`）；打印走 A4（10mm 出血），小票风格走 80mm 纸卷（76mm 内容宽），也可另存 PDF。

### 内容

- **分类与软件**：增删改、上下排序；面板里可拖动排序、跨分类移动，也可以直接在右侧预览里拖图标换位。
- **图标**：115 个内置图标（按 AI / 浏览器 / 开发 / 办公 / 设计 / 媒体 / 效率 / 系统分类），支持中文名、英文名、别名与关键词搜索；可收藏、看最近使用；也可上传本地图片（PNG / JPG / WebP / SVG，单文件 5MB 以内）。
- **在线搜索**：需要时手动触发，走 Iconify 公开 API，命中后可「仅本次使用」或存入「我的图标库」。
- **评分 / 备注 / 标签**：年度软件的条目可评分、写备注、加标签，部分模板会在海报上展示；名录只保留备注 / 网址，榜单只保留一句话理由。

### 背景

- **67 张背景**，分六个族：自然 19（雪山、森林、海洋、日出日落、云、沙漠、城市夜景、雾）、抽象 9（Mesh 渐变、液态玻璃、液态大理石、液态金属、胶片颗粒）、科技 5（发布会舞台、深蓝粒子、光轨）、极简 11（纸张、棱镜焦散、留白）、人物 4、经典 19（3 张原有默认背景 + 16 张程序绘制）。
- **背景调整**：缩放（100–200%）、水平位置、垂直位置、模糊（0–24px）、背景浓度、压暗、叠色（含强度）、一键重置。全部是滑块，没有引入图片编辑器；本地上传背景单文件 20MB 以内。
- **这些参数参与导出**：预览层与导出层共用同一套几何计算，导出直接栅格化预览 DOM，不存在「预览一套、导出另一套」。`npm run verify:layout` 会在真实浏览器里逐个切换 16 套风格 × 6 种画幅，再单独检查名录、榜单、清单、片单、书单、音乐与小票切换（共 138 个组合），并检查 390px 移动端预览放大与滚动；检查条目是否越界、是否触发错误兜底、控制台是否报错。

### 数据与离线

- **自动保存**到 IndexedDB，刷新后画幅、模板、标题、背景参数全部恢复。读取失败时会暂停自动保存并在页面顶部提示，避免用默认文档覆盖原存档。
- **草稿箱**：最多 20 份手动存档，同名覆盖；载入时过一遍数据校验。旧草稿缺 `kind` / 背景参数字段会自动补默认值，无法解析的草稿保留并标记为「数据异常」，可手动删除。
- **项目文件**：导出为单个 `.yearapps`（JSON），可再次导入；导入时校验结构、颜色、背景引用、旧版本字段与体积（文件 32MB 以内，单图与合计图片数据也有上限）。当前 UI 只支持单页，包含多页的文件会被明确拒绝，避免静默丢页。
- **PWA**：生产构建可安装，首次加载后离线可用。
- **离线边界**：模板、背景、内置图标、字体全部本地加载；只有「在线搜索图标」需要网络，不联网不影响编辑、保存与导出。

---

## 技术栈

| 层 | 选型 |
| --- | --- |
| 框架 | React 19 + TypeScript 7 |
| 构建 | Vite 8 |
| 样式 | Tailwind CSS 4（只用于面板骨架的布局工具类）+ 手写 CSS（海报与 16 套模板） |
| 状态 | Zustand 5（`persist` 中间件 + IndexedDB 存储） |
| 存储 | `idb-keyval`（IndexedDB） |
| 导出 | `modern-screenshot`（DOM → canvas → Blob） |
| 图标（UI） | `lucide-react` |
| 测试 | Vitest 5 |
| Lint | oxlint |

没有引入图片编辑库、没有引入虚拟列表库、没有引入 UI 组件库。

---

## 本地运行

```bash
npm install
npm run dev          # http://localhost:5173
```

让外部 AI Agent 生成海报：

```bash
npm run ai:serve                          # 本机 127.0.0.1:4310
npm run ai -- render --input examples/ai/books.json --out ai-output/books.png --scale 2
```
接口、brief 字段和 Agent 提示词见 [`docs/ai-interface.md`](./docs/ai-interface.md)。

构建与本地预览生产版本：

```bash
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

质量检查：

```bash
npm run check        # lint + test + build，提交前跑这一个就够
npm run lint         # oxlint
npm run test         # vitest run（数据校验 / store / 存储异常保护 / HTTP 边界 / 草稿迁移 / 内容与风格分层 / v4 迁移 / Markdown / 模板渲染 / AI brief）
npm run verify:layout # 真实浏览器里逐个切换模板 × 画幅，检查越界与报错
npm run verify:risk   # 真实浏览器里验证 AI 存档隔离、读取失败保护、旧草稿迁移与 PWA 离线
npm run verify:renderer # 验证渲染超时后重建浏览器、下一张可渲染，并检查 HTTP 504 与 CLI 烟测
npm run verify:http   # 验证队列满时先返回 429（不读 body）、槽位释放与 40MB 请求体边界
npm run verify:a11y   # 面板 tab 语义 / 键盘切换 / aria 状态 / 模态焦点陷阱 / 文字对比度
npm run verify:visual # 1440 / 1024 / 768 / 390 的视觉回归；加 -- --update 更新基线
npm run build        # tsc -b + vite build
npm run capture:gallery # 重新生成 docs/assets 下的风格拼图、编辑器截图与 GIF
```

> `verify:layout`、`verify:risk`、`verify:renderer`、`verify:http`、`verify:a11y`、`verify:visual` 与 `capture:gallery` 需要本机装有 Chrome 或 Edge（脚本直接用系统浏览器，不下载 Playwright 浏览器包），
> `verify:layout`、`verify:risk`、`verify:a11y` 与 `verify:visual` 还需要先 `npm run build` 生成 `dist/`；GIF 另需 `ffmpeg`。
>
> Service Worker 只在生产构建注册，缓存名带构建哈希，发版后旧缓存自动清理；部署到线上需要 HTTPS。
>
> 子路径部署（GitHub Pages 项目站点）用 `VITE_BASE=/<repo>/ npm run build`，资源、manifest 与 Service Worker 会一起带上基址。仓库里的 `deploy.yml` 已经这么做了。

---

## AI 接口

三种用法，共用同一条「brief → PosterDoc → 页面渲染 → DOM 截图」链路，AI 生成的图和界面里点导出完全一致。调用方只需要给内容，不用理解 30 多个排版字段。

```bash
npm run mcp                                # MCP server（stdio），挂到 Claude Desktop / Cursor
npm run ai:serve                           # 本机 HTTP：127.0.0.1:4310
npm run ai -- render --input examples/ai/books.json --out ai-output/books.png --scale 2
```

MCP 的 `claude_desktop_config.json`：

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

提供三个工具：`render_poster`（brief → 图片，写入 `ai-output/`）、`get_schema`（完整字段、风格、画幅、背景与示例）、`list_styles`（精简的风格与适配列表）。首次调用才启动 Vite 与无头浏览器，进程退出时自动关闭。

每份渲染结果同时带模板与布局诊断：`requestedTemplate` / `appliedTemplate` / `templateLevel`（`native` / `recommended` / `fallback` / `coerced`），以及 `diagnostics.layout` 的溢出、收缩、过密原因和可调字段。`fallback` 只提示不拦截；`coerced` 表示系统做了结构性替换，Agent 应读取原因后决定是否重试。

字段、示例与排错见 [`docs/ai-interface.md`](./docs/ai-interface.md)。

---

## 独立单页

三张可直接双击打开的单文件网页，图片、字体和头像全部内嵌，不依赖 dev server，离线也能编辑与导出。它们是归档产物，不再占用仓库工作树，统一挂在 [v0.1.0 Release](https://github.com/ChenChen913/annual-apps-studio/releases/tag/v0.1.0) 的附件里：

- [2026-my-annual-apps.html](https://github.com/ChenChen913/annual-apps-studio/releases/download/v0.1.0/2026-my-annual-apps.html)：原有 20 个软件版本，保留作对照。
- [2026-ai-creators.html](https://github.com/ChenChen913/annual-apps-studio/releases/download/v0.1.0/2026-ai-creators.html)：66 条 AI 创作者 / 官号 / B 站老师 / 播客 / 信息源的可编辑版；左侧改标题、分类、条目、网址、背景和排版，右侧实时预览，支持 1×/1.5×/2×/2.5×/3× PNG 下载（默认 2×，约 23 MB；2.5× 约 33 MB，3× 约 46 MB）。AI 播客与 AI 信息站已换成官方封面 / favicon，保持原始比例，不强制裁圆，也不额外加白色边框。
- [2026-personal-agent-map.html](https://github.com/ChenChen913/annual-apps-studio/releases/download/v0.1.0/2026-personal-agent-map.html)：Personal Agent 赛道全景图的单页版本。

---

## 目录结构（关键部分）

```
src/
  data/
    templates.ts        # 17 个模板（12 套通用风格 + 名录 + 小票 + 便签 + 封面墙 + 货架）元信息 + 按画幅推导默认布局
    contentKinds.ts     # 内容类型注册表：字段开关、文案、示例 / 空白工厂
    tierSample.ts       # 年度榜单示例（S/A/B/C 四档 12 条）
    listSample.ts       # 清单示例（三组 8 条，含预勾选）
    workSample.ts       # 片单 / 书单 / 音乐示例与抽象 SVG 封面
    templateChrome.ts   # 模板的静态排版契约：绝对定位/流式、纸面、备注支持、推荐画幅
    ratios.ts           # 6 种画幅、画布尺寸、布局参数上下限、列数
    backgrounds.ts      # 67 张背景定义（含来源元数据）
    icons.ts            # 115 个内置图标的元数据（手工维护，仓库里没有生成脚本）
  lib/
    layout.ts           # 行数估算与自适应收敛（fit）+ 清单字号密度 + 滑块取值范围
    category.ts         # isSiteCategory（信息站判断，面板与名录模板共用）
    project.ts          # sanitizeDoc / sanitizeProject（v3→v4）/ 项目文件读写
    limits.ts           # 图标/封面/背景/项目文件与 data URL 体积上限
    templateCompatibility.ts # 内容 × 模板兼容矩阵、推荐风格、AI 请求解析
    layoutDiagnostics.ts# 布局密度/溢出诊断与可调字段建议
    markdown.ts         # Markdown / 纯文本导出
    aiBridge.ts         # AI brief → PosterDoc / 浏览器渲染桥
    batchImport.ts      # 粘贴文本 → 分组条目（一行一个、三列作品、去重、限 200）
    iconMatch.ts        # 名称 → 内置图标的匹配规则（面板与 AI 共用）
    print.ts            # A4 / 80mm 打印窗口
    export.ts           # DOM → PNG / JPG / WebP
    storage.ts          # IndexedDB 写入节流 + 保存状态
    onlineIcons.ts      # Iconify 在线搜索 + 栅格化
  components/
    Poster.tsx          # 预览画布（外套模板级 ErrorBoundary）
    AiBridge.tsx        # ?ai=1 时暴露 window.__annualAI
    PosterBackground.tsx# 背景层（缩放/位移/模糊/叠色）
    ConfirmDialog.tsx   # 应用内确认框，替代 window.confirm
    ErrorBoundary.tsx   # 根节点与画布两层错误兜底
    IconPicker.tsx      # 图标选择器（内置 / 我的 / 在线 三 Tab）
    templates/          # 通用模板组件 + Tier（榜单）+ Receipt（小票）+ Todo（便签）+ CoverWall（封面墙）+ Shelf（书架）
  styles/
    tokens.css          # 设计令牌与全局基础样式（配色、字体、圆角、阴影）
    studio.css          # ANNUAL 26 工作台界面层：外壳、面板、舞台、全屏
    preview-drag.css    # 预览内拖拽的 ghost / marker
    panels/*.css        # 面板的结构性样式 + 图标选择器
    templates/*.css     # 每套模板一份，index.css 按原顺序 @import
  store/
    posterStore.ts      # 文档状态、撤销重做、持久化
    draftsStore.ts      # 草稿箱
    iconLibraryStore.ts # 我的图标库（收藏 / 最近 / 上传）
tests/
  layout.test.ts        # 画幅 × 模板的布局与数据兼容测试
  migration.test.ts     # schema v4 迁移、内容类型注册表、榜单示例
  limits.test.ts        # 图片/项目文件/data URL 体积上限
  templateCompatibility.test.ts # 兼容矩阵、fallback 不拦截、结构性替换、布局诊断
  store.test.ts         # 撤销合并、跨分类拖放、分类保底、模板切换、榜单加载
  markdown.test.ts      # frontmatter、空列省略、评分转星、任务列表、文件名
  render.test.tsx       # 17 模板 × 6 画幅 × 数据规模 + 榜单 / 清单 / 作品 × 6 画幅的渲染冒烟
  contrast.test.ts      # WCAG 亮度 / 4.5:1 / pickInk 翻转 / 纸面与背景采样（L1）
  guardrails.test.tsx   # 纸面装裱变量、页脚唯一性、最小字号下限、图标容器（L1）
  work.test.tsx         # 片单 / 书单 / 音乐渲染、封面焦点与缺图占位、字段迁移
  ai-bridge.test.ts     # AI brief 归一化、自动封面、内置图标匹配与 schema
  batch-import.test.ts  # 粘贴导入的解析、分列、去重、上限与批量撤销
public/
  backgrounds/          # 实拍与设计背景（WebP + 缩略图）
  icons/                # 内置图标（320px WebP）
  fonts/                # 开源字体 WOFF2（逐款来源见 FONT-SOURCES.md）
scripts/
  ai.mjs                # AI 接口：HTTP 服务 / 单次渲染 / schema
  mcp.mjs               # MCP server（stdio）：render_poster / get_schema / list_styles
  lib/renderer.mjs      # Vite + 无头浏览器的渲染内核，ai.mjs 与 mcp.mjs 共用
  verify-layout.mjs     # 真实浏览器里的排版校验（模板 × 画幅 × 内容）
  verify-risk.mjs       # 真实浏览器里的高风险回归（存档隔离 / 读取失败 / 旧草稿 / PWA）
  verify-renderer.mjs   # 渲染器超时与浏览器自动恢复
  verify-http.mjs       # HTTP 队列背压、槽位释放与请求体边界
  verify-a11y.mjs       # 面板 tab 语义、aria 状态、模态焦点陷阱与对比度
  verify-visual.mjs     # 1440 / 1024 / 768 / 390 的视觉回归（pixelmatch）
  capture-gallery.mjs   # 生成 README 用的截图与 GIF
  sw.template.js        # Service Worker 模板，构建时注入缓存清单
tests/visual/baseline/  # 视觉回归基线截图
examples/ai/            # 书单、音乐、榜单的 brief 示例
docs/
  assets/               # README 截图（styles.jpg / editor.jpg / demo.gif）
  spec/                 # 规格：风格护栏与版式引擎（L1 已落地，L2 / L3 待实施）、P4 多页工程（待实施）
  dev/                  # 内部工作文档，不对外承诺
  template-preview/     # 80 个风格的设计归档工作台，不参与构建
release/
  standalone/           # 独立单页的说明与 Release 下载入口（HTML 本体不进工作树）
```

---

## 产品文档

| 文档 | 内容 |
| --- | --- |
| [docs/content-model.md](./docs/content-model.md) | **内容模型与产品路线图**：内容 / 版式 / 风格三层模型、7 类已上线内容、6 种版式、P0–P3 完成记录、Markdown 导出规范、P0–P5 路线与决策记录（Q1–Q5 已定案） |
| [docs/spec/style-consistency.md](./docs/spec/style-consistency.md) | **风格一致性与版式引擎 SPEC**：对比度 / 纸面 / 安全区 / 最小字号 / 图标容器 / 风格缩略图六项护栏，竖版重算与垂直分配等版式规则，逐风格重做顺序与验收断言 |
| [docs/spec/multi-page.md](./docs/spec/multi-page.md) | **P4 多页工程 SPEC**：页签 UI、画幅与背景的「应用到所有页」、撤销栈按页隔离、批量导出 zip、草稿箱降级、校验与测试清单 |
| [docs/index-template.md](./docs/index-template.md) | 名录（AI 创作者与信息源）内容的编辑说明 |
| [docs/avatar-sourcing.md](./docs/avatar-sourcing.md) | 头像与站点图标的核对流程 |
| [docs/ai-interface.md](./docs/ai-interface.md) | **AI 接口**：HTTP / CLI / MCP 用法、brief 字段、图片封面、给 Agent 的系统提示词 |
| [docs/content-type-prompts.md](./docs/content-type-prompts.md) | **内容类型 UI 提示词**：7 类内容各一段可直接交给前端 Agent 的提示词，含通用视觉要求 |
| [docs/font-research.md](./docs/font-research.md) | 字体调研与落地记录（10 款中文 + 18 款西文 + 19 套搭配，含授权核对） |
| [docs/layout-qa.md](./docs/layout-qa.md) | 极端排版检查记录（越界 / 重叠口径，不含可读性） |
| [docs/template-preview/模板工作台-说明.md](./docs/template-preview/模板工作台-说明.md) | 80 个风格的设计归档与审阅工作台（双击 HTML 即可打开） |
| [docs/dev/项目审查与风格改进报告-2026-12-10.md](./docs/dev/项目审查与风格改进报告-2026-12-10.md) | **最新一次外部审查**：16 套风格的六类共性病因、逐风格诊断、工程 P0/P1/P2 清单、三层改进方案 |
| [docs/dev/项目评估与优化建议.md](./docs/dev/项目评估与优化建议.md) | 内部评估记录，含已知问题与后续优先级 |

---

## 背景素材

| 类别 | 数量 | 来源 | 许可 |
| --- | --- | --- | --- |
| 自然摄影 | 21 | Wikimedia Commons（逐张人工挑选） | CC0 1.0 |
| 抽象 / 科技 / 极简设计 | 10 | 本项目生成（Mesh 渐变 / 液态玻璃 / 液态金属 / 发布会舞台 / 棱镜等） | 随项目发布 |
| 原有默认背景 | 3 | 项目早期素材，保留原构图，本地放大到 3840px | 随项目发布 |
| 程序绘制 | 33 | CSS 渐变 / SVG / 噪点，本地生成 | 无第三方素材 |

- 实拍与设计背景统一为长边 3840px WebP（质量 82），另配长边 720px 缩略图；整包约 26 MB。导出 9:16 长图按 2× 也不会把背景上采样放大。
- 全部放在 `public/backgrounds/`，**不依赖任何第三方图床**。
- 每张图的作者与来源页写在 `src/data/backgrounds.ts` 的 `PHOTO_LIBRARY`，UI 会在背景详情里显示署名与素材页链接。
- 新增或替换背景的流程：选素材（原始长边 ≥ 3840px）→ 核验许可 → 转 3840px WebP + 720px 缩略图 → 写入 `PHOTO_LIBRARY`（含 provider / title / pageUrl / license / artist）→ 同步更新 `ASSETS_LICENSE.md`。

---

## 图标来源

内置 115 个图标按类别组织，全部为本地 WebP，运行时不请求网络：

| 来源 | 数量 | 许可 |
| --- | --- | --- |
| SVG Logos（Iconify） | 55 | CC0 1.0 |
| Dashboard Icons（homarr-labs） | 27 | Apache-2.0 |
| Devicon（Iconify） | 17 | MIT |
| 项目原有品牌图稿 | 16 | 版权归各品牌，仅作识别用途；其中 `notepadpp` 是项目早期的 Notepad++ 官方图稿（经典白底），单独按 **GPL-3.0** 分发 |

- 品牌图标保持原始配色与造型，不做统一着色，避免破坏品牌识别。
- 在线搜索走 `https://api.iconify.design`（CORS 开放、无需密钥），只读接口，不抓页面、不嵌 iframe。
- 白名单集合：`logos`（CC0）、`simple-icons`（CC0）、`devicon`（MIT）、`selfhst`（CC BY 4.0，对外发布需署名）。
- 在线搜到的图标会被栅格化成 320px WebP 再存入本地，确保之后断网仍可显示。
- **不接入** macOSicons 与 Windows Icon Archive：两者都没有可靠的公开接口，站点条款也不允许批量抓取。
- 公共内置库是**运行期只读**的：要新增内置图标，把 320×320 的 WebP 放进 `public/icons/`，在 `src/data/icons.ts` 里补一条（分类、平台、中英文关键词、来源、许可），再同步更新 `ASSETS_LICENSE.md`。界面上只能「存入我的图标库」（本机 IndexedDB），不会改动公共库。

---

## 导入导出

- **项目文件**：`.yearapps`，内容为 `{ kind: 'annual-apps-project', schemaVersion: 4, savedAt, pages: [{ id, doc }], activePageId }` 的 JSON（单页工程）。
- **导入校验**：解析 → 结构校验 → 缺失字段补默认 → 数值按当前画幅的合法范围收敛（非法值仍会被限制，不会原样放行）。
- **多页项目**：当前 UI 只支持单页；导入包含多页的 `.yearapps` 会直接报错并保留当前海报，不会只取 `activePage` 而丢掉其他页。多页编辑在 P4 开放。
- **读取失败保护**：IndexedDB 读取异常时进入 `read-error` 状态，暂停自动保存并在页面顶部提示；刷新重试成功后才恢复写入，避免默认文档覆盖原存档。
- **旧版本兼容**：
  - `schemaVersion` 缺失或为 1/2/3 时，补齐 `kind`、背景调整字段（`bgZoom` / `bgX` / `bgY` / `bgBlur` / `bgOpacity` / `bgTint` / `bgTintOpacity`）与布局字段后载入；v3 的 `templateId` 映射到 v4 的 `kind`。
  - IndexedDB 里的旧文档（`annual-apps-studio-v2`）在 rehydrate 时走同一个 `sanitizeDoc`，刷新不会丢布局。
  - 草稿恢复同样走校验：旧草稿缺背景参数字段时补默认，不会出现 `undefined` 导致背景层错位。
- **导出图片**：PNG / JPG / WebP，倍率 1/2/3。导出使用与预览相同的布局与背景几何；三种格式都用同一个底色 `#081014`（`export.ts` 的 `backgroundColor`），JPG 不会单独铺白底。
- **导出文字**：Markdown 带 frontmatter（title / kind / year / generated / count），空字段整列省略、评分转 ★☆、清单输出任务列表；纯文本按 `【分组】` 输出。文件名 `<年份>-<标题>-<kind>`，标题已含年份时不重复。
- **打印**：A4 纵向、190mm 内容宽、10mm 出血；小票风格固定 80mm 纸卷、76mm 内容宽、2mm 边距。打印窗口先同步打开再栅格化，避免被浏览器拦截。
- **导出项目**：在「项目」面板里导出 `.yearapps`，包含自定义图标与自定义背景（以 data URL 内联），可在另一台机器导入；导出前会检查项目文件 32MB 上限，超限时给出明确提示。

---

## 行为约定（容易踩的点）

- **切换风格**：保留标题、分类、软件与背景选择，按新风格 + 当前画幅重新推导布局参数；手动改过的 `columns` / `iconSize` / `gapY` 等会被重置，避免把 A 风格的间距带到 B 风格。
- **切换画幅**：同上，按新画布重排；背景缩放与位置按百分比语义保留，不会因画幅变化而错位。
- **参数范围**：每个画幅的 `gapY` / `startY` / `iconSize` / `gapX` 上下限由画布尺寸推导（`getLayoutBounds`），不是全局固定值——竖版允许更大的行距和更靠下的起点。
- **撤销 / 重做**：上限 50 步；同一控件 700ms 内的连续改动合并为一步（拖滑块不会产生上百条历史）。

---

## 已知限制

- **风格可读性**：L1 护栏已收口（对比度自动翻转、纸面装裱、统一页脚 + 安全区、最小字号下限、图标统一容器、风格卡片真实缩略图，P0-1 / P0-2 / P0-4 已修），`npm run verify:layout` 会自动断言对比度 / 字号 / 页脚安全区 / 纸面不透明度，138 个「模板 × 画幅」组合全通过。小票 / 便签 / 名录 / 书架 / 榜单这五套不是卡片网格，字号按纸宽、书脊宽、表格列宽推，用**自有字号表**校验（见 `docs/spec/style-consistency.md` §3.4）。仍剩的已知偏差只有 12 条：Y2K 的渐变标题无法做像素对比度取样（6 条）、无备注文档的 `note` 节点缺失（6 条）。
- **版式**：L2 已做竖版分栏与密集误判修正（终端 / 手账竖版单列、9:16 图标恢复到画布宽 10% 左右），已知偏差从 138 条降到 12 条；**横版（16:9）部分模板仍偏空**，逐风格重做（L3）未开始。
- 9:16 等窄画幅下，部分模板（可爱、手账、杂志、报纸）为了保留风格化留白，行距偏大，软件数量多时会出现明显空白。
- 多页项目（`pages.length > 1`）目前只支持导入校验后拒绝；多页编辑与页面管理在 P4 开放。
- 内置 115 个图标覆盖常用 AI / 开发 / 办公软件，但并非全量；小众桌面软件需要用户自行上传。
- 3 张原有默认背景（林间夜灯、海湾暮色、城市夜眺）已恢复原构图；原图仅 1600×900，本项目在本地用 Lanczos 放大到 3840×2160 并做了轻度锐化（未重绘），细节不会凭空增加。
- 在线搜索依赖 Iconify 可用性；服务不可用时只影响该功能，不影响编辑与导出。

---

## 素材许可

详见 [ASSETS_LICENSE.md](./ASSETS_LICENSE.md)：逐张背景的作者与来源页、图标集许可、字体许可（逐款见 [FONT-SOURCES.md](./FONT-SOURCES.md)；CC0 1.0 / MIT / SIL OFL 1.1）、商标声明与发布前检查清单。
