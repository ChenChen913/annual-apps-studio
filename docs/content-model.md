# 内容模型与产品路线图

> 状态：v0.6 · 2026-12-10（Q1–Q5 已定案，见 §11 决策记录；P0–P3 已完成，P4 待实施，P5 的 L1 已落地）
> 定位：本文件是「内容 / 版式 / 风格」三层模型的**唯一事实来源**。后续排期、评审、验收都以它为准；进度直接在本文件的清单里打勾。
> 相关文档：[README](../README.md) · [名录模板说明](./index-template.md) · [头像核对流程](./avatar-sourcing.md) · [P4 多页工程 SPEC](./spec/multi-page.md) · [风格护栏与版式引擎 SPEC](./spec/style-consistency.md)

---

## 0. 结论先行

**模板 ≠ 内容。** 内容是「我这一年推荐什么」，风格是「这张海报长什么样」，版式是「这些条目怎么排」。

三句话概括改造方向：

1. 现在 13 个「模板」里，**12 个是风格，只有 `index`（名录）是内容**，它放错了层。
2. 内容类型与风格必须解耦，否则每加一类题材（电影、书、榜单），都要把 12 套样式再复制一遍。
3. 解耦不等于随意组合：**风格只做皮肤，版式收敛到 6 种，内容类型用注册表白名单约束可用组合。**

> 五个关键决策已于 2026-12-01 确认（见 §11 决策记录）：项目多页、白名单 + 推荐、榜单理由可选 30 字、分组为主标签为辅、勾选状态进导出图。P0 可按此开工。

改造前后对照：

| | 现在 | 目标 |
|---|---|---|
| 顶层概念 | 模板（13 个，混装） | 内容类型 × 版式 × 风格 |
| 加一类题材 | 复制 12 套 CSS，新增 12 个组件 | 注册表加 1 条记录 |
| 加一套风格 | 要兼顾所有内容形态 | 只写 CSS 变量 + 装饰层 |
| 名录 | 一个「模板」 | 内容 `creators` + 版式 `grid` + 主题 `noir` |
| 导出 | 仅图片 | 图片 + Markdown + 纯文本清单 + 打印 |

---

## 1. 现状诊断

### 1.1 现象

- 打开「风格」面板，12 张卡片平铺：雅致、像素、可爱、杂志、极简、赛博、手账、新粗野、终端、Y2K、电影、报纸。
- 「名录」不在这里——它是内容类型（AI 创作者与信息源），入口在「内容 → 内容类型」，提供「载入示例 / 空白名录」两个按钮。
- 选「电影」风格时，编辑面板仍然是「分类 + 软件 + 图标 + 评分」，字段语义对不上；想发书单，没有「作者 / 出版年 / 评分」的位置。
- 想发第二类内容（比如年度片单），只能靠「切模板 + 清空内容」硬凑，风格与内容互相绑死。

> 2026-12-01：前两条已按 P0 调整（见 §9 P0 实施记录）；后两条已由 P1 的 `kind` 与 `CONTENT_KINDS` 拆开内容与风格，字段差异化（作者、出版年）留到 P3。

### 1.2 代码层面的耦合点

| 文件 | 现在承担 | 问题 |
|---|---|---|
| `src/types.ts` | `TemplateId` 是 13 个字符串的联合类型（v0.1 时；现为 17 个模板 id） | 风格与内容混在一个类型里，无法区分 |
| `src/types.ts` | `PosterDoc` 同时装内容、风格参数、画布参数 | 三者生命周期不同，却共用一个对象 |
| `src/components/Poster.tsx` | 13 个 `if (templateId === …)` 分支（现为 17 个模板分支 + 榜单分支） | 加一种呈现方式就要改这里 |
| `src/data/templates.ts` | `resolveTemplateLayout` 内对 `index` 特判列数、起始 Y | 内容语义渗进了布局推导 |
| `src/components/templates/Index.tsx` | 名录的专有语义（头像、平台、信息站） | 换成书单/榜单就得再写一个同名组件 |
| `src/components/panels/ThemePanel.tsx`（原 `TemplatePanel.tsx`，P0 已改名） | 风格卡片 + 「载入 AI 示例」按钮并列 | 内容入口藏在风格面板里 |
| `src/data/aiIndex.ts` | `createAiIndexDoc()` 直接拼一份 `PosterDoc` | 示例数据与模板强绑定，无法复用到别的内容 |

> 本表是 v0.1（2026-12-01）的现状诊断，括注里补了现在的模板数与文件名；P0 之后的现状以 §9 的实施记录为准。

### 1.3 后果：组合爆炸

按现状扩展，若支持 12 类内容 × 12 套风格：

```
12 内容 × 12 风格 = 144 个「模板」条目
```

每加一类内容，就要为它补 12 套样式；每加一套风格，又要兼顾 12 类内容。分层之后，可维护单元变成：

```
风格 / 版式 / 内容注册表三条线，各自独立扩展
```

组合由白名单控制，只维护「确实好看」的那些。

---

## 2. 三层模型

### 2.1 分层

| 层 | 职责 | 回答的问题 | 例子 | 代码落点（目标） |
|---|---|---|---|---|
| **内容** Collection | 有哪些字段、分几组、条目是什么 | 这张海报在讲什么 | 年度软件、AI 信息源、年度片单、书单、榜单、愿望清单 | `content: { kind, title, year, sections, footer }` |
| **版式** Layout | 条目怎么排 | 信息怎么组织 | 索引网格、清单、分档榜单、封面墙、书脊货架、杂志分栏 | `layout: { id, columns, sizes… }` |
| **风格** Theme | 长什么样 | 视觉气质 | 雅致、像素、可爱、赛博、热敏小票、待办便签 | `style: { themeId }` + `src/styles/themes/*.css` |
| **画布** Canvas | 多大、什么底、怎么导出 | 输出规格 | 16:9 / 4:5 / 9:16、背景图、PNG 2× | `canvas: { ratio, bg, export* }` |

四层独立演化：换风格不动内容，换版式不动字段，换内容类型不动样式。

### 2.2 三条硬约束

1. **风格只做皮肤**：换风格 = 换一组 CSS 变量 + 装饰组件（纹理、边角、条码、胶带），**不改 DOM 结构**。
   前置条件已具备：CSS 已拆成 30 个文件并抽出设计令牌（见 `src/styles/tokens.css`）。
2. **版式是有限集合**：先定 6 种（见 §4）。不追求「任意内容 × 任意排法」，新排法要有明确的内容诉求才加。
3. **内容类型用注册表 + 白名单**：每种内容声明「我能用哪些版式 / 哪些风格是推荐」。不推荐的组合仍可选，但面板上标注「需手动微调」，避免出现能选但难看的死路。

### 2.3 组合规则

```
最终渲染 = Layout(Content, Theme)
可选组合 = CONTENT_KINDS[kind].layouts ∩ LAYOUTS[*].themes
```

示意：

| 内容类型 | 可用版式 | 推荐风格 |
|---|---|---|
| 年度软件 | grid / list | 雅致、像素、可爱、极简 |
| AI 信息源 | grid / list | 名录（深色图片底）、杂志 |
| 年度片单 | coverWall / list | 电影、报纸、杂志 |
| 书单 | shelf / coverWall / list | 杂志、索引卡、极简 |
| 榜单 | tier | 极客、新粗野、终端 |
| 愿望清单 | list | 热敏小票、待办便签 |

---

## 3. 内容类型 Collection

### 3.1 统一条目模型

所有内容类型共用一套条目字段，差异只体现在**哪些字段显示、怎么校验、默认值是什么**。

| 字段 | 类型 | 说明 | 适用 |
|---|---|---|---|
| `id` | string | 稳定 ID，拖拽排序与撤销依赖它 | 全部 |
| `name` | string | 主名称 | 全部 |
| `subtitle` | string | 副标题：导演 / 作者 / 歌手 / 厂商 / 平台 | 作品、物品、人物 |
| `note` | string | 一句话备注 / 推荐语 | 全部 |
| `rating` | 0–5（支持半星） | 评分 | 作品、物品 |
| `year` | number? | 年份（作品发布年、购入年） | 作品、物品 |
| `image` | `{ kind: 'library' \| 'upload' \| 'none', ref }` | 图标 / 头像 / 封面，三种来源 | 全部（清单可无图） |
| `link` | string? | 外链（官网、豆瓣、B 站） | 全部 |
| `tags` | string[] | 标签，用于筛选与二级分类 | 全部 |
| `extra` | 按 kind 判别的扩展 | 见 §3.2，例如 `tier`、`done`、`price`、`platform` | 按需 |

> 设计原则：**字段是有限的、共享的**；`extra` 只放真正专属的 1–3 个字段，避免每个 kind 变成独立 schema。

### 3.2 四个家族 + 预设清单

| kind | 中文名 | 家族 | 专属字段（extra） | 默认版式 | 推荐风格 |
|---|---|---|---|---|---|
| `apps` | 年度软件 | 物品 | —（图标 + 评分即够） | grid | 雅致、像素、可爱、极简 |
| `software` | 推荐软件 | 物品 | `price`（免费/买断/订阅） | grid / list | 极简、终端 |
| `phones` | 手机 | 物品 | `price`、`spec` | list | 极简、科技 |
| `gadgets` | 电子产品 | 物品 | `price`、`spec` | coverWall / list | 科技、极简 |
| `cars` | 车 | 物品 | `price`、`spec` | coverWall / list | 电影、杂志 |
| `films` | 电影 | 作品 | `creator`（导演）、`score` | coverWall | 电影、报纸、杂志 |
| `books` | 书籍 | 作品 | `creator`（作者）、`score`、`subject`（文学/传记/社科） | shelf / coverWall | 杂志、索引卡 |
| `music` | 歌曲 / 专辑 | 作品 | `creator`（歌手）、`album` | list / coverWall | Y2K、杂志 |
| `people` | 明星 / UP 主 | 人物 | `platform`、`role`（演员/歌手/博主） | grid / list | 杂志、可爱 |
| `creators` | AI 信息源 | 人物 | `platform`、`url` | grid（索引） | 名录（深色图片底） |
| `tier` | 榜单 | 榜单 | `tier`（S/A/B/C/D）、`reason`（可选，≤30 字） | tier | 极客、新粗野、终端 |
| `list` | 清单 / 愿望单 | 清单 | `done`（是否完成）、`due` | list | 热敏小票、待办便签 |
| `custom` | 自定义 | — | 用户自选 2–4 个字段 | grid / list | 全部 |

> 「年度软件」与「推荐软件」故意分开：前者是「我装了哪些」，靠图标网格；后者是「我推荐哪些」，常带价格与一句话理由。

### 3.3 自定义类型怎么工作

- 新建时选「自定义」，面板出现 4 个开关：副标题 / 评分 / 年份 / 备注。
- 勾选的字段出现在条目编辑器与海报上，未勾选的不渲染、不导出。
- 自定义类型也走同一套 `extra` 机制，不引入新的数据结构。

### 3.4 分组与标签

- **分组（section）**：海报上的主结构，带标题块（例如「文学 / 传记 / 社科」）。决定视觉分区，**一个条目只属于一个分组**。
- **标签（tag）**：条目的横切属性（例如「2026 新读」「重读」「赠书」），用于筛选与导出附带，不参与主排版。
- 跨类需求（一本书既是历史又是社科）先用标签表达；确需多归属时再引入条目多引用（见 §11 D4、O1）。

---

## 4. 版式 Layout

| id | 名称 | 排法 | 适合内容 | 实现要点 | 现状 |
|---|---|---|---|---|---|
| `grid` | 索引网格 | 等高等宽格子，图标/头像 + 名称 + 副标题 | 软件、手机、人物、信息源 | 列数 × 图标尺寸推导，已有 `computeFit` 与越界提示 | 已有（多数模板） |
| `list` | 清单 | 单/双列行式，左图右文，右侧评分或勾选框 | 清单、歌单、手机、软件 | 行高固定，超长自动降字号；支持 `done` 划线 | 部分（终端模板） |
| `tier` | 分档榜单 | 左侧档位条（S/A/B/C），右侧条目流 | 榜单 | 档位高度自适应，支持每档不同条目数 | 已有（P1；档位仍等高，高度按条目数分配属 P5 L2） |
| `coverWall` | 封面墙 | 等比封面（2:3 / 1:1），等格或轻瀑布 | 电影、书、专辑、电子产品 | 封面裁切焦点、缺图占位 | 已有（P3） |
| `shelf` | 书脊货架 | 横向书脊/唱片脊，底部对齐，高度不一 | 书、唱片 | 书脊宽度按页数估算，文字竖排 | 已有（P3） |
| `editorial` | 杂志分栏 | 主图 + 多栏文字，适合长评 | 年度总结、单品类深度推荐 | 栏宽与字号联动，避免孤行 | 部分（杂志模板） |

**清单模式**不是独立版式，而是 `list` 版式 + `receipt` / `todo` 风格 + `done` 字段的组合：

- 每条前有 ☐ / ☑，完成项加删除线并降不透明度。
- 导出图片时按当前勾选状态渲染；导出 Markdown 时保留 `- [x]` / `- [ ]`。

---

## 5. 风格 Theme

### 5.1 一套风格由什么构成

| 组成 | 内容 | 是否允许改布局 |
|---|---|---|
| 设计令牌 | 纸色、墨色、强调色、圆角、阴影、间距 | 否 |
| 字体 | 标题 / 正文 / 等宽三档 | 否 |
| 装饰层 | 纹理、边框、胶带、条码、撕边、装订孔 | 否（只叠加，不改变内容盒模型） |
| 槽位样式 | 标题区、页脚、分类标签的视觉处理 | 否 |

判断标准：**把 A 风格的 DOM 结构原样交给 B 风格，应当能正常显示**，只是观感不同。做不到就说明风格里混进了布局逻辑。

### 5.2 现有 16 套（12 套通用 + 4 套专用）

雅致 `elegant` · 像素 `pixel` · 可爱 `cute` · 杂志 `magazine` · 极简 `minimal` · 赛博 `cyber` · 手账 `journal` · 新粗野 `brutalist` · 终端 `terminal` · Y2K `y2k` · 电影 `film` · 报纸 `newspaper`

另有 4 套专用风格（P2 / P3 已上线）：热敏小票 `receipt` · 待办便签 `todo` · 封面墙 `coverWall` · 书脊货架 `shelf`。

`index`（名录）不在此列，它拆成 `creators` 内容 + `grid` 版式 + `noir` 深色底风格。

### 5.3 新增创意风格

| id | 名称 | 视觉规格 | 最适合 |
|---|---|---|---|
| `receipt` | 热敏小票 | 80mm 纸卷比例、米白偏灰纸色、等宽字体、标题居中大写、点线分隔、`名称 …… ¥价格` 点引导线、底部 `TOTAL / ITEMS` 汇总、CSS 生成条码、上下锯齿撕边 | 清单、软件、手机、价目类 |
| `todo` | 待办便签 | 便利贴黄/粉/蓝、手写感字体、每条前复选框、完成项划线、右下角胶带、轻微投影 | 愿望清单、年度待办、书单 |
| `boarding` | 登机牌 | 左右分栏 + 虚线撕口、字段表格式（GATE / SEAT / DATE）、右下条码、极简无衬线 | 年度片单、旅行清单 |
| `indexcard` | 图书馆索引卡 | 米色卡纸、横线底纹、左上角主题词、右上角编号、打字机字体 | 书单、作者、学者 |
| `polaroid` | 拍立得 | 白框、底部手写标注、轻微旋转、胶片颗粒 | 单品类精选、人物、电子产品 |

> 这些风格的共同点：**都是「清单 / 索引」语义的视觉强化**，正好承接「导出成一张小清单」的诉求。
>
> 落地状态：`receipt` / `todo` 已在 P2 上线（`src/data/templates.ts`），`boarding` / `indexcard` / `polaroid` 仍未做。

### 5.4 清单交互

- 面板里每条有勾选框，勾选后海报上划线。
- 是否把「勾选状态」渲染进导出图，作为一个开关（默认渲染，见 §11 D5）。
- 导出的 Markdown 永远保留勾选状态，不受该开关影响。

---

## 6. 导出

### 6.1 图片（已有）

PNG / JPG / WebP，1×/2×/3×，按浏览器像素面积上限自动降倍率（Safari 16M、Chromium 64M）。

### 6.2 Markdown 清单（新增）

**任何内容类型都应能导出 Markdown**，规则统一：

```md
---
title: 2026 年我最喜欢的电影
kind: films
year: 2026
generated: 2026-12-01T20:15:00+08:00
count: 12
---

# 2026 年我最喜欢的电影

> 一句话简介（`doc.subtitle`，没有则省略）

## 科幻

| # | 名称 | 导演 | 年份 | 评分 | 备注 |
|---|------|------|------|------|------|
| 1 | 沙丘 2 | 丹尼斯·维伦纽瓦 | 2024 | ★★★★★ | IMAX 二刷 |
| 2 | 降临 | 丹尼斯·维伦纽瓦 | 2016 | ★★★★☆ | 原著更狠 |
```

清单类内容用任务列表：

```md
## 想换的设备

- [x] 鼠标 —— 换了静音的，手感一般
- [ ] 显示器 —— 等 27 寸 5K 降价
```

导出规则：

1. 空字段**整列省略**，不留空表格列。
2. 评分转 `★☆`，半星用 `★★★☆☆` 表达（四舍五入到半星）。
3. 图片默认不写进 Markdown；打开「包含图片」时写相对路径 `assets/<id>.webp` 并在同目录建文件夹。
4. 分组按海报上的顺序输出；`list` 类型按勾选状态排序（未完成在前）或保持手动顺序（开关）。
5. 文件名规则：`<年份>-<标题>-<kind>.md`，与图片导出共用命名逻辑。

### 6.3 纯文本 / CSV（可选）

- 纯文本：只有 `- [ ] 名称 —— 备注`，用于贴进备忘录。
- CSV：一行一条，列 = 当前 kind 启用的字段，供 Excel / 飞书表格二次加工。

### 6.4 打印

- A4：按画幅等比缩放，保留 10mm 出血。
- 80mm：仅 `receipt` 风格开放，按纸卷宽度重排，分页处画锯齿。

---

## 7. 信息架构与交互

### 7.1 面板结构

| 现在 | 改造后 |
|---|---|
| 内容 / 模板 / 背景 / 项目 | **内容 / 版式 / 风格 / 画布 / 项目** |
| 「模板」里混着名录与 12 套风格 | 「内容」里选内容类型；「风格」只有 12+5 套皮肤 |
| 画幅切换在舞台工具条 | 保留在舞台（高频操作），画布面板里也能改 |

### 7.2 新建流程

1. 左侧「内容」→ 顶部一排内容类型卡片（年度软件 / 电影 / 书籍 / 榜单 / 清单 / 自定义…）。
2. 选中后出现两个按钮：**载入示例** / **空白开始**。
3. 选版式（默认已按内容类型预选，可换）。
4. 选风格（默认推荐 3 个，其余折叠在「全部风格」里）。
5. 舞台实时预览，右侧保持原有编辑习惯。

### 7.3 术语退役

- 「模板」这个词在 UI 上退役，分别用「内容类型」「版式」「风格」。
- 文档与代码里的 `TemplateId` 改为 `ThemeId`；`templateId` 字段在 v4 迁移后只作为兼容字段保留一个版本。

---

## 8. 数据模型（schemaVersion 4）

```ts
export type CollectionKind =
  | 'apps' | 'software' | 'phones' | 'gadgets' | 'cars'
  | 'films' | 'books' | 'music'
  | 'people' | 'creators'
  | 'tier' | 'list' | 'custom'

export type LayoutId = 'grid' | 'list' | 'tier' | 'coverWall' | 'shelf' | 'editorial'
export type ThemeId = /* 12 套现有 + receipt / todo / boarding / indexcard / polaroid + noir */

export type ItemImage =
  | { kind: 'library'; ref: string }
  | { kind: 'upload'; ref: string }   // data URL，随项目文件保存
  | { kind: 'none' }

export type Item = {
  id: string
  name: string
  subtitle?: string
  note?: string
  rating?: number          // 0–5，0.5 步进
  year?: number
  image: ItemImage
  link?: string
  tags: string[]
  extra?: Record<string, string | number | boolean>  // 按 kind 校验
}

export type Section = {
  id: string
  name: string
  items: Item[]
}

export type PosterPage = {
  id: string
  content: {
    kind: CollectionKind
    title: string
    subtitle?: string
    year: number
    footer: PosterFooter
    sections: Section[]
  }
  layout: {
    id: LayoutId
    columns: number
    iconSize: number
    gapX: number
    gapY: number
    startX: number
    startY: number
    titleSize: number
    catSize: number
    nameSize: number
  }
  style: { themeId: ThemeId }
  canvas: {
    ratio: RatioId
    bg: string
    customBg: string | null
    bgZoom: number; bgX: number; bgY: number
    bgBlur: number; bgOpacity: number
    bgTint: string; bgTintOpacity: number
    dim: number
    color: string
    names: boolean; shadow: boolean; showMeta: boolean
    iconShape: 'squircle' | 'circle'
    exportFormat: ExportFormat
    exportScale: 1 | 2 | 3
  }
}

export type PosterProject = {
  schemaVersion: 4
  pages: PosterPage[]
  activePageId: string
}
```

> **实际落地**：为了先把榜单与清单跑通，磁盘上仍是 `PosterPage { id, doc: PosterDoc }`；`doc` 保留 `categories / apps` 与全部样式字段，只新增 `kind`、`done` 与 `schemaVersion: 4`。上面 content / layout / style / canvas 四段拆分暂缓到 P4 多页工程一起做。

> 决策 D1：从 P0/P1 起，`.yearapps` 顶层就是 `PosterProject`；UI 先只渲染 `pages[0]`，多页交互在 P4 开放。在 P4 之前，导入 `pages.length > 1` 的文件会被明确拒绝，避免只取当前页、静默丢掉其他页。

### 8.1 v3 → v4 迁移映射

> 下表是拆分后的目标形态；目前只做 `kind` 映射（`index → creators`，`receipt / todo → list`，其余 `apps`）与 `list` 的清单字段，不搬 `sections` 与 `layout`。

| v3 `templateId` | v4 `kind` | v4 `layout` | v4 `themeId` |
|---|---|---|---|
| `index` | `creators` | `grid` | `noir` |
| `elegant` | `apps` | `grid` | `elegant` |
| `terminal` | `apps` | `list` | `terminal` |
| `magazine` / `newspaper` | `apps` | `editorial` | 同名 |
| 其余 | `apps` | `grid` | 同名 |

迁移规则：

- 旧 `categories[].apps[]` → `sections[].items[]`，`libraryId` / `iconSrc` 合成 `image`，`rating` / `note` / `tags` 直传。
- 迁移只做一次，成功后写 `schemaVersion: 4`；失败时把原始 JSON 备份到 `localStorage['yearapps:backup:v3']` 再提示。
- 迁移后保留 `legacyTemplateId` 一个版本，便于回滚。

---

## 9. 路线图

> 每个阶段都给出验收标准，做完直接把方框改成 `[x]`。

### P0 · 信息架构拆分（不动渲染，1–2 天）· ✅ 已完成 2026-12-01

- [x] 「模板」面板拆成「内容类型」区 + 「风格」区
- [x] 「名录」从风格列表移出，改为内容类型卡片，保留「载入示例 / 空白名录」两个入口
- [x] 面板文案、README、`docs/index-template.md` 同步更新
- [x] 风格卡片数量从 13 变 12，名录不再出现

**验收**：旧项目打开后画面完全不变；`npm run check` 与 `npm run verify:layout` 通过；13 个风格卡片变 12 + 1 个内容卡片。

**实施记录（2026-12-01）**

| 改动 | 文件 |
|---|---|
| 新增 `THEMES`（12 套，排除 `index`），`TEMPLATES` 仍保留 13 个供渲染层使用 | `src/data/templates.ts` |
| 新增内容类型区：年度软件 / AI 创作者与信息源，含「新建软件海报」二次确认 | `src/components/panels/ContentTypes.tsx`、挂载于 `ContentPanel.tsx` |
| 模板面板改名风格面板，标题「模板」→「风格」，移除名录预设块，名录激活时显示排版提示 | `src/components/panels/TemplatePanel.tsx` → `ThemePanel.tsx` |
| 页签「模板」→「风格」；顶栏副标题按内容类型显示；页脚改「12 套风格」 | `src/App.tsx` |
| 新增内容类型卡片样式；删除 `.index-preset*` 失效样式 | `src/styles/panels/content-types.css`、`src/styles/templates/index.css` |
| 新增分层约束测试（12 风格 / 13 模板） | `tests/content-model.test.ts` |

**回滚点**：本轮只动面板结构、文案与样式，渲染层（13 个模板组件、布局推导）零改动，回滚只需还原上述文件。

**验证结果**：`npm run check` 全绿（lint 0 error / 0 warning、41 个测试、构建通过）；`npm run verify:layout` 78 个组合通过（12 套风格 × 6 画幅 + 名录 × 6 画幅），4:5 1× 导出 1600×2000；无头浏览器实测页签为「内容 / 风格 / 背景 / 项目」，风格面板 12 张卡片且无 `index`，内容面板 2 张类型卡片，载入名录后画布切到 `index` 且风格面板出现排版提示。

**遗留**：内容类型目前用 `templateId === 'index'` 判定，P1 接入 `CONTENT_KINDS` 后换成真正的 `kind` 字段。

### P1 · 内容类型注册表 + 榜单（3–5 天）· ✅ 已完成 2026-12-01

- [x] `schemaVersion: 4`，`PosterDoc.kind` 落地；旧文档用宽容读取补齐 `kind`
- [x] 文件顶层改为 `PosterProject { pages, activePageId }`，UI 先只渲染首页（D1）
- [x] `CONTENT_KINDS` 注册表：字段开关、文案、示例 / 空白数据加载器（默认版式与推荐风格留到 P2）
- [x] `tier` 版式与分档编辑（S/A/B/C/D 可增删改名，复用分类增删与拖动）
- [x] 榜单示例数据（2026 AI 工具 12 条分四档）
- [x] 迁移单测：v3 各 templateId 全覆盖

**验收**：能新建一张榜单海报并导出 PNG；旧 `.yearapps` 打开后内容零丢失；测试从 41 例增至 50 例。✅

**实施记录（2026-12-01）**

| 改动 | 文件 |
|---|---|
| 新增 `ContentKind`、`PosterDoc.kind`、`schemaVersion: 4`；`ProjectFile` 换成 `PosterPage` / `PosterProject` | `src/types.ts` |
| 内容类型注册表：名称、文案、备注上限、评分 / 网址开关、示例与空白工厂 | `src/data/contentKinds.ts` |
| 榜单示例：S/A/B/C 四档 12 条 AI 工具，理由 ≤30 字；空白榜单保留四个空档位 | `src/data/tierSample.ts` |
| 榜单版式：档位色条、按画幅自动缩放图标与分栏、理由 2 行截断 | `src/components/templates/Tier.tsx`、`src/styles/templates/tier.css` |
| `Poster` 按 `kind` 分流；榜单使用 `tpl-tier`，不占用风格模板 | `src/components/Poster.tsx` |
| 内容类型卡片改为注册表驱动（三张，榜单占整行） | `src/components/panels/ContentTypes.tsx` |
| 内容面板按类型显示「分类 / 分档」「软件 / 条目」「备注 / 一句话理由」，榜单隐藏评分 | `src/components/panels/ContentPanel.tsx` |
| 风格面板在榜单下锁住并提示「P2 接入主题令牌后开放」 | `src/components/panels/ThemePanel.tsx` |
| store 增加 `loadKindSample` / `loadKindBlank`，persist 版本升 4；旧示例入口保留 | `src/store/posterStore.ts` |
| `sanitizeDoc` 补 `kind` 与 v4；新增 `sanitizeProject` 兼容 v4 pages / v3 doc / 裸文档；`createProjectFile` 输出单页项目 | `src/lib/project.ts` |
| 顶栏标题 / 副标题 / 舞台徽标按内容类型显示；草稿列表按类型显示条目数 | `src/App.tsx`、`src/components/panels/ProjectPanel.tsx` |
| `verify-layout` 增加 `.tier-item` 越界检查与「榜单 × 6 画幅」一轮 | `scripts/verify-layout.mjs` |
| 新增 v4 迁移、注册表、榜单示例测试；补齐 store 与渲染用例 | `tests/migration.test.ts`、`tests/store.test.ts`、`tests/render.test.tsx`、`tests/layout.test.ts` |

**与 §8 原始设想的差异**：P1 只把 `kind` 与项目文件结构落地，`sections / items / layout / themeId` 的拆分层推迟到 P2；§8.1 的迁移映射表是 P2 的目标形态，不是当前磁盘格式。

**回滚点**：渲染层新增的只有 `tier` 分支，其余 13 个模板未动；把 `kind` 固定回 `templateId` 推导即可回到 P0 行为。文件层若要回退，`sanitizeDoc` 仍能吃裸 `PosterDoc`。

**验证结果**：`npm run check` 全绿（lint 0 error / 0 warning、50 个测试、构建通过）；`npm run verify:layout` 84 个组合通过（12 套风格 × 6 画幅 + 名录 × 6 + 榜单 × 6），4:5 1× 导出 1600×2000；无头浏览器实测内容类型三张卡片、榜单载入后四档渲染、风格面板锁定提示、顶栏显示「年度榜单」。

### P2 · Markdown 导出 + 清单风格（3–4 天）· ✅ 已完成 2026-12-01

- [x] `exportMarkdown(project, page)`，空列省略、评分转星、任务列表
- [x] `receipt` / `todo` 两套风格 + `list` 版式的勾选交互
- [x] 导出菜单：PNG / JPG / WebP / Markdown / 纯文本
- [x] 打印预览（A4，80mm 仅小票）

**验收**：任一内容类型都能导出 md 并在 Typora / GitHub 正常渲染；小票风格导出图片边距与撕边正确。✅

**实施记录（2026-12-01）**

| 改动 | 文件 |
|---|---|
| `ContentKind` 增加 `list`，`AppItem.done`；`TemplateId` 增加 `receipt` / `todo` | `src/types.ts` |
| 注册表增加 `showChecklist` 与「清单 / 待办」规格（单列行式、勾选 + 备注、备注 60 字） | `src/data/contentKinds.ts` |
| 清单示例：数码 / 生活 / 学习三组 8 条，键盘与空气炸锅预勾选；空白清单保留一个空分组 | `src/data/listSample.ts` |
| 两套风格 seed：`receipt` 热敏小票（9:16）、`todo` 待办便签（4:5）；`kind` 推导与单列锁定 | `src/data/templates.ts`、`src/data/templateChrome.ts` |
| 小票版式：等宽字、点线 leader、上下撕边、CSS 条码、`TOTAL / N ITEMS` | `src/components/templates/Receipt.tsx` |
| 便签版式：胶带、勾选框、完成项划线、`完成 x/y` 页脚 | `src/components/templates/Todo.tsx` |
| 清单样式；按画幅高度算 0.55–1.5 的字号密度，矮画幅不越界、高画幅不空半张纸；标题按纸宽收字号防换行 | `src/styles/templates/list.css`、`src/lib/layout.ts` |
| 内容面板勾选按钮（`.app-check`），清单类型隐藏图标按钮 | `src/components/panels/ContentPanel.tsx`、`src/styles/panels/content.css` |
| 四张内容类型卡片改 2×2；空白按钮用类型短名 | `src/components/panels/ContentTypes.tsx` |
| 风格面板字号标签随类型切换；四类草稿统计改用注册表标签 | `src/components/panels/ThemePanel.tsx`、`src/components/panels/ProjectPanel.tsx` |
| Markdown / 纯文本导出：frontmatter、空列省略、评分 ★☆、清单任务列表、标题已含年份时不重复年份；默认不带图片（O4） | `src/lib/markdown.ts` |
| 打印：先开窗防拦截，再栅格化写入 A4（190mm / 10mm 出血）或小票 80mm（76mm / 2mm 边距） | `src/lib/print.ts` |
| 导出拆出 `renderPosterDataUrl`，PNG / JPG / WebP 与打印共用 | `src/lib/export.ts` |
| 项目面板新增「文字与打印」区；小票按钮文案区分 80mm 与 A4 | `src/components/panels/ProjectPanel.tsx` |
| `sanitizeDoc` 接受 `list`、保留 `done`、receipt/todo 不做 columns / gapY / iconSize 夹取 | `src/lib/project.ts` |
| `verify-layout` 扩到 15 套风格 + 清单载入 + 小票切换，共 108 组合，越界检查加 `.todo-item` / `.receipt-row` | `scripts/verify-layout.mjs` |
| 新增 Markdown 7 例；补齐清单渲染 × 6 画幅、勾选撤销、15 模板布局断言 | `tests/markdown.test.ts` 等 |

**与 §8.1 的差异**：P2 未做 content / layout / style 的物理拆分，磁盘上仍是单个 `PosterDoc`。拆分本身不改用户可见行为，收益要等 P4 多页才显现，暂缓到多页工程时一起做，避免现在动 store 的 20+ 个 action。

**回滚点**：`list` 只是注册表第四项，`receipt` / `todo` 只是 TEMPLATES 末尾两条；删除两者与 `done` 字段即可回到 P1，旧 `.yearapps` 不受影响。

**验证结果**：`npm run check` 全绿（lint 0 error / 0 warning、59 个测试、构建通过）；`npm run verify:layout` 108 个组合通过（15 套风格 × 6 画幅 + 清单载入 × 6 + 小票切换 × 6），4:5 1× 导出 1600×2000；无头浏览器实测清单示例 8 条、2 条预勾选、Markdown / 纯文本下载文件名与内容正确、4:5 PNG 导出可读。

### P3 · 作品类内容（1–2 周）· ✅ 已完成 2026-12-01

- [x] `films` / `books` / `music` 三个 kind 与字段
- [x] `coverWall` / `shelf` 版式
- [x] 封面处理：上传、裁切焦点、缺图占位
- [x] 书籍子类（文学 / 传记 / 社科）分组

**验收**：30 本书自动分页或降字号不溢出；封面墙在 6 种画幅下不裁坏主体。✅

**实施记录（2026-12-01）**

| 改动 | 文件 |
|---|---|
| `ContentKind` 增加 `films` / `books` / `music`；条目增加 `subtitle`（导演 / 作者 / 歌手）、`year`、`focusX` / `focusY` | `src/types.ts` |
| 注册表增加三个作品类型：封面开关、副标题文案、备注 60 字；空白与示例工厂 | `src/data/contentKinds.ts` |
| 作品示例：12 部片、30 本书（文学 / 传记 / 社科各 10）、12 张专辑；封面为本地生成的 SVG 抽象图，无第三方版权 | `src/data/workSample.ts` |
| `coverWall` 封面墙：按画幅反推行列，标题区 / 页脚先扣高；封面 2:3（音乐 1:1） | `src/components/templates/CoverWall.tsx` |
| `shelf` 书脊货架：分组书架、书脊高低错落、底部对齐、书名竖排，封面作为书脊底图 | `src/components/templates/Shelf.tsx` |
| `CoverArt`：有图按焦点 `object-position` 裁切，缺图用名字派生渐变 + 首字占位 | `src/components/templates/CoverArt.tsx` |
| 两套版式样式：封面墙标题 / 评分角标 / 页脚；书架木纹隔板、书脊高光与竖排文字 | `src/styles/templates/gallery.css` |
| 模板注册：17 个模板 / 16 套风格；`computeFit` 与 `resolveTemplateLayout` 对作品版式直接返回，不参与网格收敛 | `src/data/templates.ts`、`src/data/templateChrome.ts`、`src/lib/layout.ts` |
| 内容面板：封面上传入口、导演 / 作者 / 歌手输入、封面焦点双滑杆、移除封面 | `src/components/panels/ContentPanel.tsx` |
| 封面上传保留原始比例、最长边 1440、WebP 0.9；图标上传仍是方形圆角 512 | `src/lib/icon.ts`、`src/components/IconPicker.tsx` |
| 导入导出：`sanitizeApp` 保留并收敛 `subtitle` / `focus` / `year`；Markdown 增加导演 / 作者 / 歌手列 | `src/lib/project.ts`、`src/lib/markdown.ts` |
| 新增作品渲染、焦点、缺图、迁移 4 例，书单加载 1 例，Markdown 作品列 1 例 | `tests/work.test.tsx` 等 |
| `verify-layout` 增加片单 / 书单 / 音乐各 6 画幅，共 138 组合；越界检查加 `.cover-card` / `.shelf-book` | `scripts/verify-layout.mjs` |

**分页取舍**：30 本书没有做多页，货架按「行高 → 书脊宽」两级收敛，30 本在 16:9 / 4:5 / 9:16 都装得下；再多会优先压窄书脊，书名裁切但不越界。多页留给 P4。

**回滚点**：三个 kind 只是注册表条目，`coverWall` / `shelf` 只是模板末尾两条；删除它们与 `subtitle` / `focus` 字段即可回到 P2，旧 `.yearapps` 仍可打开。

**验证结果**：`npm run check` 全绿（lint 0 error / 0 warning、65 个测试、构建通过）；`npm run verify:layout` 138 个组合通过（16 套风格 × 6 画幅 + 名录 / 榜单 / 清单 / 小票 / 片单 / 书单 / 音乐各 6）；无头浏览器实测封面上传保留 720×405 原比例、焦点从 50% 拖到 0% 生效、移除后回落到渐变占位；30 本书在 6 种画幅下无越界。

### P4 · 多海报工程（约 1 周）

> **SPEC 已单独成文**：[`docs/spec/multi-page.md`](./spec/multi-page.md)（2026-12-10 起草）。数据容器 `PosterProject.pages` 自 P1 起已在磁盘格式里，本节只跟踪交互层的完成度；实施细节、决策与测试清单以 SPEC 为准。

- [ ] `pages[]` 与页签 UI、缩略图
- [ ] 跨页共享画幅；背景默认每页独立，另提供「应用到所有页」（D1 / O3）
- [ ] 批量导出（zip）
- [ ] 草稿箱与多页的关系梳理（草稿箱降级为「临时副本」）

**验收**：一个文件内 3 张海报（软件 / 片单 / 书单），一次导出 3 张 PNG。

> **与 O3 的偏差（已在 SPEC 中定案）**：画幅不做隐式「项目级共享」，而是「以页为准 + 显式『应用到所有页』」，避免出现项目级画幅与页内画幅双重真相；导出预设同理。理由见 SPEC §2 D-2。

### P5 · 渲染护栏与版式引擎（未排期，SPEC 已写）

> 来源：[项目审查与风格改进报告-2026-12-10](./dev/项目审查与风格改进报告-2026-12-10.md) §1–§4 指出的「16 套风格在常见操作下不可读」。
> SPEC：[`docs/spec/style-consistency.md`](./spec/style-consistency.md)（护栏 6 项 + 版式引擎 5 项 + 逐风格重做顺序）。

- [x] L1 护栏：对比度、纸面不透明、安全区、最小字号、图标容器、风格缩略图（2026-12-10 代码落地，见 SPEC §9；其中页脚安全区与纸面不透明两条验收在代码里不成立，自动断言未加，见 SPEC §9.2）
- [ ] L2 版式引擎：竖版按面积重算、垂直分配、孤行、榜单档位高度、小票/便签撑满
- [ ] L3 逐风格重做：榜单 → 像素 → 报纸 → 手账 → 电影 → 终端 → 其余微调

**验收**：对比度 ≥ 4.5:1、正文字号 ≥ 18（1600 基线）、内容块占画布 ≥ 72% 三条都要在 `verify:layout` 里有自动断言。**当前一条都没有**（`verify-layout.mjs` 只查越界 / 崩溃 / 控制台报错）；而且「内容块 ≥ 72%」属于 L2 版式引擎的范围，L1 做完也不该有这条断言。

> 之所以单列 P5 而不并入 P4：P4 是多页容器，P5 是单页渲染质量，两者无依赖，可并行。

---

## 10. 风险与取舍

| 风险 | 表现 | 对策 |
|---|---|---|
| 风格皮肤化不彻底 | 某些组合能选但很难看 | 每个风格只承诺 2–3 种版式；白名单外置灰并提示 |
| 布局逻辑仍在组件里 | 换风格时布局跟着变 | 先抽 `PosterFrame`（标题/页脚/装饰），再拆版式 |
| 图片体积膨胀 | 封面墙带来大量大图 | 统一 WebP、限制上传边长、封面懒加载 |
| 迁移失败 | 老用户文件打不开 | 迁移前备份、失败回滚、保留 legacy 字段一版 |
| 导出字段缺失 | md 表格出现空列 | 空列省略规则 + 导出前校验 |
| 打印排版 | 字重与出血不准 | 先做 A4 单页，80mm 只给小票 |

**明确不做**：不做「任意内容 × 任意版式 × 任意风格」的全自由引擎；不做在线模板市场；不引入服务端。

---

## 11. 决策记录

> 2026-12-01 确认，作为 P0 起的实现约束。后续若要改，在文末追加新版本，不直接改写历史结论。

### D1 · 一个项目 = 多页（Q1 → B）

**结论**：`.yearapps` 顶层从 `PosterDoc` 改为 `PosterProject { schemaVersion: 4, pages: PosterPage[], activePageId }`；一张海报 = 一页。P0/P1 阶段 UI 只渲染首页，P4 开放页签与批量导出。

**影响**：导入导出、草稿箱、本地存储 key 全部跟着改；v3 单页文档迁移时包成 `pages[0]`；项目级共享画幅，背景每页可独立覆盖（见 O3）。

**验收**：P1 结束时，只有一页的项目文件能打开、编辑、导出，且磁盘结构已是 `pages[0]`。

### D2 · 白名单 + 推荐，不拦截（Q2 → B）

**结论**：每个内容类型声明 `layouts` 与 `recommendedThemes`；非推荐组合仍可选，卡片上标「需手动微调」，不置灰、不弹窗拦截。

**影响**：不做 12×12 穷举适配；每套风格只承诺 2–3 种版式可用；「全部风格」折叠展示。

**验收**：选「电影」内容 + 「热敏小票」风格时能看到提示，且能正常切换与导出。

**实施记录（2026-12-05，P2-09）**

| 改动 | 文件 |
|---|---|
| 注册表新增 `layouts` / `recommendedThemes` / `defaultTemplate`；7 类内容各给出默认版式与推荐风格 | `src/data/contentKinds.ts` |
| 兼容矩阵：17 个模板 → 6 种版式；`native` / `recommended` / `fallback` / `coerced` 四档，`fallback` 保留请求模板并给出具体降级原因 | `src/lib/templateCompatibility.ts` |
| 布局诊断：条目 / 分组 / 标题密度、真实 DOM 越界检查，输出 `reasons` 与可调字段 `adjustments` | `src/lib/layoutDiagnostics.ts` |
| 风格面板逐卡显示「适配 / 需微调」，非推荐组合不置灰；`只看适配` 与 `适配 N 套` 按当前内容计算 | `src/components/panels/ThemePanel.tsx` |
| AI CLI / HTTP / MCP 统一返回 `requestedTemplate` / `appliedTemplate` / `templateLevel` / `diagnostics`；schema 增加 `templateMatrix` | `scripts/ai.mjs`、`scripts/mcp.mjs`、`src/lib/aiBridge.ts` |
| 回归：电影 + 小票 fallback 不拦截、可切换、可导出；结构性不兼容（名录 / 清单 / 榜单）才替换；120 条高密度布局能给出原因 | `tests/templateCompatibility.test.ts`、`.cache/check-compat-ui.mjs` |

**验证结果（2026-12-05）**：`npm run check` 17 个测试文件 / 141 条通过；`verify:layout` 138 个组合通过；`verify:renderer` / `verify:http` / `verify:risk` 通过；真实浏览器确认默认「年度软件」下雅致=适配、小票=需微调，载入电影后小票=需微调且切换后 `data-template=receipt`、无渲染兜底、可下载 PNG。`fallback` 与 `coerced` 的边界：`fallback` 只提示，模板 id 不变；`coerced` 才替换 `templateId`，并在 `diagnostics.template.reason` 说明。

### D3 · 榜单理由可选，30 字（Q3 → B）

**结论**：`tier` 的 `reason` 可选，上限 30 字，超出截断并提示；版面按内容自适应行高；导出 Markdown 进「备注」列，整列为空时省略。

**影响**：`tier` 版式不能用固定行高；60 字长评留到 P4 按真实使用反馈再评估（O2）。

**验收**：10 条榜单中 3 条写理由、7 条空着，版面不塌陷、不重叠。

### D4 · 分组为主 + 标签为辅，单分组归属（Q4 → C）

**结论**：主结构用分组（section）；标签是横切属性。默认**一个条目只属于一个分组**，跨类先用标签表达。

**影响**：`Section.items` 直接持有条目（与现有 `categories[].apps[]` 一致），实现成本最低；若确实需要「一本书同时属于文学与社科」，再引入条目多引用，结构上已由 `tags` + `extra` 预留（O1）。

**验收**：书籍分「文学 / 传记 / 社科」三组时，拖动条目跨组不丢字段、撤销正常。

### D5 · 勾选状态进导出图，并提供开关（Q5）

**结论**：默认渲染 ☑ + 删除线；提供 `renderChecks` 开关；Markdown 导出始终保留 `[x]` / `[ ]`，不受开关影响。

**影响**：导出链路多一个布尔参数；打印模式默认关闭勾选渲染，保持「空白待办」的质感。

**验收**：开关两种状态下导出的 PNG 分别显示勾选与未勾选；Markdown 两种状态一致。

> **P2 实际**：只做了「渲染勾选 + Markdown 保留状态」，`renderChecks` 开关与打印时隐藏勾选尚未实现；打印当前沿用画布上的勾选状态。P3 的作品「已看」也未做，开关顺延到 P4 一起处理。

### 11.1 遗留待定

| 编号 | 问题 | 当前默认 | 何时必须定 |
|---|---|---|---|
| O1 | 条目能否同属多个分组 | 单分组 + 多标签 | P3 已按单分组上线（文学 / 传记 / 社科）；出现跨类需求再评估 |
| O2 | 榜单理由 30 字是否够 | 30 字 | P4 收集真实使用反馈后 |
| O3 | 项目级共享范围（背景是否共享） | 画幅共享、背景每页独立 | P4 页签 UI 设计时 |
| O4 | Markdown 是否默认带图片链接 | 默认不带，可开关 | 已定：P2 默认不带，暂未提供开关 |

---

## 12. 附录

### 12.1 当前代码对照表

| 文件 | 现在 | 改造后 |
|---|---|---|
| `src/types.ts` | `TemplateId` + `PosterDoc` 单体 | `ThemeId` / `LayoutId` / `CollectionKind` + `PosterPage` / `PosterProject` |
| `src/data/templates.ts` | 17 条 seed + `resolveTemplateLayout` | 拆成 `themes.ts`（16 套风格）与 `layouts/`（网格 / 索引 / 榜单 / 清单 / 封面墙 / 货架） |
| `src/data/templateChrome.ts` | 模板静态契约（top/bottom/labelGap/paper） | 并入 `themes.ts` 的装饰配置 |
| `src/data/aiIndex.ts` | `createAiIndexDoc()` 生成整份文档 | `samples/creators.ts` 只返回条目数据 |
| `src/components/templates/*.tsx` | 17 个整页组件 | 版式组件 + 主题装饰组件 |
| `src/components/Poster.tsx` | 17 个模板分支 + 榜单分支 | `LayoutRenderer`（按 `layout.id` 分发） |
| `src/components/panels/ThemePanel.tsx`（原 `TemplatePanel.tsx`，已改名） | 风格 + 内容入口混排 | 拆成 `ContentPanel`（内容类型）与 `ThemePanel`（风格） |
| `src/lib/layout.ts` | 按 templateId 推导排版 | 按 `layout.id` + 画布推导，风格不参与 |
| `src/lib/export.ts` | 只导出图片 | 增加 `exportMarkdown` / `exportText` |
| `docs/index-template.md` | 名录模板说明 | 改为「AI 信息源内容类型说明」 |

### 12.2 术语表

| 术语 | 含义 |
|---|---|
| 内容类型 / Collection | 海报在讲什么，决定字段与分组 |
| 版式 / Layout | 条目怎么排 |
| 风格 / Theme | 视觉皮肤，只改变观感 |
| 画布 / Canvas | 尺寸、背景、导出规格 |
| 页面 / Page | 一张海报（P4 后一个项目可含多张） |
| 家族 / Family | 内容的四类归纳：物品、作品、人物、榜单/清单 |

### 12.3 变更记录

| 版本 | 日期 | 变更 |
|---|---|---|
| v0.1 | 2026-12-01 | 初稿：三层模型、13 类内容、6 种版式、5 套新增风格、导出规范、P0–P4 路线与四个待确认问题 |
| v0.2 | 2026-12-01 | 四个问题定案并写入 §11 决策记录：项目多页（D1）、白名单 + 推荐不拦截（D2）、榜单理由可选 30 字（D3）、分组为主单分组归属（D4）、勾选进导出图带开关（D5）；补充 4 条遗留待定 |
| v0.3 | 2026-12-01 | P3 完成：片单 / 书单 / 音乐三类内容、封面墙 / 书脊货架两套版式、封面上传与焦点裁切、30 本书三分组；模板 17 / 风格 16、测试 65、布局校验 138 组合 |
| v0.4 | 2026-12-05 | P2-09 完成：D2 的 `layouts` / `recommendedThemes` 注册表落地，UI 逐卡「适配 / 需微调」，AI CLI / HTTP / MCP 返回模板等级与布局诊断；`fallback` 不拦截、`coerced` 才替换 |
| v0.5 | 2026-12-10 | 补齐两份 SPEC：P4 多页工程见 [`spec/multi-page.md`](./spec/multi-page.md)（含 O3 画幅语义定案），新增 P5 渲染护栏与版式引擎见 [`spec/style-consistency.md`](./spec/style-consistency.md)；P4 勾选项状态不变（仍是待实施） |
| v0.6 | 2026-12-10 | P5 的 L1 护栏代码落地（提交 `47047ce`）；复核后修正本文：P5 验收里「三条自动断言」实际一条都没有，且「内容块 ≥ 72%」属于 L2；§1.2 / §12.1 指向已删除的 `TemplatePanel.tsx` 改为 `ThemePanel.tsx`；§4 版式现状、§5.2 / §5.3 风格数量按 16 套更新 |
