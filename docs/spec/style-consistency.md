# 风格一致性与版式引擎 SPEC

> 状态：待实施 · 2026-12-10 起草
> 依据：[项目审查与风格改进报告-2026-12-10](../dev/项目审查与风格改进报告-2026-12-10.md) §1–§5
> 范围：只改「渲染护栏 + 版式推导 + 逐风格重做」，**不动内容模型、不动内容编辑交互、不改 `.yearapps` 结构**
> 上游文档：[content-model.md](../content-model.md)（内容 / 版式 / 风格三层）、[ui-redesign-requirements.md](../ui-redesign-requirements.md)（界面形态）

---

## 0. 一句话

「16 套风格预览都很丑」不是一个审美问题，而是 **11 条可验收的工程约束没有被写下来**。这份 SPEC 把它们逐条定义成「规则 + 落点 + 验收命令」，实施完不再依赖个人审美判断。

完成标准（Definition of Done）：

1. 任意内容 × 任意推荐画幅 × 任意背景，**导出图在手机上能读**（对比度 ≥ 4.5:1，正文字号 ≥ 18 画布像素）。
2. 任意画幅下**内容块占画布 ≥ 72%**，或垂直居中且上下留白差 ≤ 8%。
3. 17 个模板的页脚**全部**落在安全区内；纸面类风格**不再透出背景**。
4. `npm run check` 与 `npm run verify:layout` 为上面三条提供自动断言，而不是靠截图人工看。

---

## 1. 问题与证据

以下每条都在代码里复核过（2026-12-10 构建）。「证据」列给的是现状值，实施后应被规格值替代。

| # | 现象 | 证据（文件:行 / 实测） | 为什么必须修 |
| --- | --- | --- | --- |
| A | 换背景后文字看不见 | `posterStore.ts:370-384` 只写模板默认 `color`；`aiBridge.ts:333-338` 有翻转、UI 没有 | 用户最高频操作就是换背景，一步毁掉 6 套风格 |
| B | 纸里透出背景照片、纸外留一圈黑边 | `cute.css:10,15`（`inset:38px` + `rgba(255,251,248,.93)`）、`minimal.css:10`、`magazine.css:10`、`brutalist.css:12`、`newspaper.css:12` | 看起来像渲染出错，不是风格 |
| C | 竖版内容只占上半张 | `templates.ts:464` `scale = clamp(width/1600, .72, 1.06)`；9:16 图标 ≈ 60px ≈ 画布宽 5.5% | 竖版是主要分发画幅 |
| D | 标签与条目名太小 | `nameSize` 9–16、`catSize` 12–24（各模板 seed） | 1600 宽导出后在手机上是 1% 字高 |
| E | 写死的装饰文案 | `Magazine.tsx:23,33,50`、`Newspaper.tsx:38,71`、`Y2K.tsx:25,52`、`Minimal.tsx:23,60`、`Cute.tsx:19`、`Brutalist.tsx:49`、`Pixel.tsx:21` | 换内容类型后仍印「年度软件」「N APPS」 |
| F | 图标混排视觉重量差异大 | 品牌原色 + 白底圆角 + 黑底圆 + 人物照混排；无统一容器 | 一眼看出是「贴图」而非「排版」 |
| G | 页脚被裁 / 只在 6/17 模板出现 | `brutalist` 页脚贴底边；`y2k.css:165` `bottom:3.4%`；页脚仅 `Index/Tier/Receipt/Todo/CoverWall/Shelf` 渲染 | 署名看不见，且默认页脚预填了作者个人信息 |
| H | 榜单档位等高、70% 空白 | `Tier.tsx:33` `bandHeight = H*0.72/档数` | 2 条和 6 条一样高 |
| I | 榜单缩放表含非法画幅 | `Tier.tsx:7-14` 有 `4:3`、缺 `2:3`、缺 `1:1`… 用 `Record<string, number>` 绕过类型 | `2:3` 下图标按 1 倍算，偏小 |
| J | 小票 / 便签占不满画布 | 9:16 小票纸面约 40%，文字约 11px | 纸卷比例被画幅吃掉 |
| K | 风格卡片无法预览 | `ThemePanel.tsx` 卡片只有 `Aa + 线 + 三个点` | 用户点之前不知道长什么样 |

---

## 2. 三条总原则

这三条优先级高于任何单套风格的表现欲，冲突时风格让步。

1. **可读性优先**：任何装饰、滤镜、描边都不得让正文对比度低于 4.5:1、字号低于画布坐标系下限。
2. **纸面必须不透明**：`chrome.paper = true` 的风格，纸面层 `opacity: 1`，视觉留边只能是「装裱」（有投影的卡纸），不能是「露底」。
3. **内容必须交付整张画布**：内容块 ≥ 72% 画布高，或垂直居中；不允许「顶部堆叠 + 底部半张空」。

---

## 3. L1 · 一致性护栏（1–2 天）

护栏是**渲染层派生**，不写入 `doc`，因此不进撤销栈、不污染项目文件、不改变用户手动设的 `color`。

### 3.1 对比度护栏（`src/lib/contrast.ts`）

**新增模块**，UI 与 AI 共用一份实现（消除「AI 出图好看、界面难看」）。

```ts
// 建议签名
export function relativeLuminance(hex: string): number        // WCAG 2.1 相对亮度
export function contrastRatio(a: string, b: string): number   // 1–21
export type InkSource = {
  paper?: string          // 纸面类风格：纸色（取自 chrome.paperColor）
  bgLight?: boolean       // 背景注册表里的 light 标记
  dim?: number            // 0–100
  tint?: string           // 叠色
  tintOpacity?: number    // 0–100
  sample?: number         // 自定义背景的平均亮度（0–1，可选）
}
export function pickInk(preferred: string, src: InkSource): {
  color: string
  flipped: boolean        // 供面板提示「已自动调整文字颜色」
  source: 'paper' | 'sample' | 'flag' | 'fallback'
}
```

**亮度来源优先级**（从高到低）：

1. `paper` 模板 → 用纸色，忽略背景（纸面已不透明，见 3.2）。
2. 自定义背景图 → 用采样平均亮度（见下）。
3. 内置背景 → `light` 标记；`dim` ≥ 45 时视为深底（把浅底压成深底）。
4. 兜底 → `isDarkColor(color)`（`lib/color.ts` 现有实现，阈值 0.42）。

**翻转规则**：`contrastRatio(text, surface) < 4.5` 时取另一极（深底 → `#ffffff`，浅底 → `#1d221f`），再校验一次；仍不达标则加一层半透明底板（仅在 `tier`、`y2k`、`cyber` 三套允许底板方案）。

**自定义背景采样**：`PosterBackground` 在图片 `onLoad` 后画到 16×16 离屏 canvas，取平均亮度，按 `data URL 长度 + 前 32 字符` 做内存缓存（上限 8 条）。采样失败（CORS / 解码失败）退回 `flag + dim`。

**落点**：

| 位置 | 改动 |
| --- | --- |
| `src/lib/contrast.ts` | 新增：亮度、对比度、`pickInk` |
| `src/lib/aiBridge.ts:333-338` | 改为调用 `pickInk`，删除本地翻转逻辑 |
| `src/components/Poster.tsx` | 计算 `effectiveInk = pickInk(doc.color, src)`，以 `--poster-ink` 注入，模板 CSS 统一用 `var(--poster-ink)` |
| `src/styles/templates/tier.css:3-6` | 删掉写死的 `#f4efe6`，改 `var(--poster-ink)` |
| `src/components/panels/BackgroundPanel.tsx` | 翻转生效时显示一行「已自动调整文字颜色」 |

**验收**：

- 单测 `tests/contrast.test.ts`：12 组（浅纸 / 深纸 / 灰纸 / 深底 dim 0 / 深底 dim 60 / 浅底 dim 60 / 自定义采样 / 采样失败 / 生效于 tier / `--poster-ink` 注入 / 不写 doc / 幂等）。
- `verify:layout` 新增断言：17 模板 × 6 画幅的标题、分类名、条目名，与**实际渲染背景像素**的对比度 ≥ 4.5（取样点：元素 `getBoundingClientRect` 中心向外 4 个点取中位数，避开图标与图片区域）。
- `verify:a11y` 的对比度检查扩展到海报画布内文字。

### 3.2 纸面不透明 + 装裱

`TemplateChrome` 增加两个字段：

```ts
export type PaperSpec = {
  /** full = 铺满画布；mat = 装饰性卡纸（带投影） */
  fill: 'full' | 'mat'
  /** 纸色，用于对比度计算与装裱投影 */
  color: string
  /** mat 模式的留边，按画布短边比例，默认 0.045 */
  margin?: number
}
```

现状与目标：

| 风格 | 现状 | 目标 |
| --- | --- | --- |
| 可爱 | `inset:38px`、纸面 `.93` 透明 | `fill:'mat'`、`margin:.05`、`opacity:1`、`box-shadow: 0 18px 60px rgba(20,16,12,.28)` |
| 极简 | `inset:28px`、`.94` | `fill:'full'`（极简不需要装裱），`opacity:1` |
| 杂志 | `inset:34px` | `fill:'mat'`、`margin:.042` |
| 新粗野 | `inset:26px` | `fill:'mat'`、`margin:.032`、投影改为硬阴影（`12px 12px 0`） |
| 报纸 | `inset:22px` | `fill:'mat'`、`margin:.028`、投影改为纸边阴影 |
| 手账 | 纸面铺满但含半透明层 | 纸层 `opacity:1`，胶带与便签保留半透明 |
| 终端 / 便签 / 书脊 | 已铺满 | 仅校验 `opacity:1` |

**实现方式**：`inset` 由 JS 注入 `--paper-margin: calc(min(100%, 100%) ...)` 不可行（`calc` 不支持按短边），改为 `Poster.tsx` 注入 `--paper-margin: ${Math.round(Math.min(W,H) * margin)}px`，CSS 只用变量。

**验收**：`verify:layout` 断言「`chrome.paper` 模板的纸面元素 `opacity ≥ 0.99`，且纸面外接矩形覆盖画布 ≥ 88%（mat）或 = 100%（full）」；并断言纸面区域内不出现背景图的高频纹理（用截图方差对比，阈值由基线固定）。

### 3.3 安全区与统一页脚

- `.poster` 注入 `--safe-x: 4%`、`--safe-y: 3.5%`；所有页脚、角标、页码统一 `bottom: var(--safe-y); left/right: var(--safe-x)`。
- **页脚改为渲染层统一负责**：`Poster.tsx` 在模板之下追加 `<footer class="poster-foot">`，读 `doc.footer.{note,credit,promo,promoName}`，四段可独立为空。17 个模板内部**删除各自的页脚实现**，避免「只有 6 套看得见」。
- 默认页脚清空（`defaultProject.ts`），AI 出图不再继承作者个人信息。

**验收**：`verify:layout` 断言页脚包围盒四边落在安全区内；断言 17 模板 × 7 类内容都渲染出页脚 DOM（页脚文案为空时允许零高度，但 DOM 存在）。

### 3.4 最小字号（画布坐标系）

以 1600 宽为基准，按 `k = min(1, width / 1600)` 折算，9:16 与 2:3 不因画布小而免检：

| 角色 | 基准下限 | 9:16 折算后 | 说明 |
| --- | --- | --- | --- |
| 主标题 `titleSize` | 64 | 43 | 已有按宽度反算，保留 |
| 分类 / 档位名 `catSize` | 20 | 13.5 | 现状 12–24 |
| 条目名 `nameSize` | 18 | 12.1 | 现状 9–16 |
| 备注 / 理由 | 16 | 10.8 | 现状 10–13 |
| 页脚 / 角标 | 14 | 9.5 | — |

**落点**：`getLayoutBounds`（`ratios.ts`）把 `catSize` / `nameSize` 的下限抬到上表基准；`sanitizeDoc` 用同一组下限收敛；各模板 seed 的 `catSize` / `nameSize` 同步上调。**不要在 CSS 里写 `!important` 兜底**，否则面板滑杆与导出会不一致。

**验收**：单测遍历 17 模板 × 6 画幅，断言 `getLayoutBounds` 下限 ≥ 表格值；`verify:layout` 读取实际 `computedStyle.fontSize` 并折算回 1600 基准断言。

### 3.5 图标统一容器 `.icon-frame`

- 所有模板的图标 / 头像 / 封面小图统一包一层 `.icon-frame`：尺寸 = `iconSize`，内边距 12%，圆角按 `doc.iconShape`，底色 `--frame-bg`（纸面风格用纸色，深色风格用 `rgba(255,255,255,.06)`），`--frame-shadow` 可选。
- 图片一律 `object-fit: contain`，品牌原色保留；**不做统一着色**（避免破坏品牌识别）。
- 像素风：容器改为 1:1 方块 + `image-rendering: pixelated`，图片先降采样到 48px 再放大，与 8-bit 字体同一语言。

**验收**：单测断言 `render.test.tsx` 中图标 DOM 含 `.icon-frame`；截图对比 3 套风格混排时的视觉重量差（人工一次性确认后进基线）。

### 3.6 风格卡片真实缩略图

- `ThemePanel` 卡片改用只读 `<Poster>`，`width:160px`，`transform: scale()` 适配；用当前 `doc` 的真数据渲染。
- `IntersectionObserver` 懒渲染，一次性最多并发 4 个；渲染失败回落到现有的 `Aa` 卡片，不阻塞面板。
- 性能预算：面板首次打开新增渲染 ≤ 200ms（1024 宽、16 张卡）。

**验收**：`verify:visual` 增加风格面板基线；`verify:a11y` 断言卡片有可读的 `aria-label`（风格名 + 适配状态）。

---

## 4. L2 · 版式引擎（3–5 天）

### 4.1 竖版按可用面积重算

**现状**：`templates.ts:464` 用 `canvas.width / 1600` 作唯一缩放因子，9:16 得 0.72（被钳制），图标 ≈ 60px。

**规格**：

```
utilArea(W,H) = (W - 2*padX) * (H - top - bottom)
rows          = countRows(categories, columns)          // 已有
cols          = max(1, ceil(n / rows))                  // 平摊
iconTarget    = sqrt(utilArea / max(1, rows * cols)) * 0.78
iconSize      = clamp( iconTarget, 42, min(W, H) * 0.2 )
```

约束（用于验收）：

| 画幅 | 图标 / 画布宽 | 列数 |
| --- | --- | --- |
| 16:9 | 4.5%–7% | 6 |
| 4:5 | 7%–9% | 5 |
| 9:16 | **9%–11%** | 3–4 |
| 2:3 | 8%–10% | 4 |

**保留**现有的 `PORTRAIT_BOOST`（`layout.ts:153-161`）作为**上限参考**，不再作为唯一手段：boost 与面积公式取小值，避免 60 条时被放大到裁切。`resolveTemplateLayout` 不再返回 `...template.defaults` 的外观字段（见 §6 边界），只返回排版字段。

### 4.2 垂直分配与居中

```
contentH = rows * gapY
if (contentH < 0.75 * (H - top - bottom)):
    grow = clamp(0.75*avail/contentH, 1, 1.35)
    gapY *= grow; iconSize = min(iconSize*grow, side*0.2)
    startY = top + (avail - rows*gapY) / 2        // 垂直居中
    剩余空间 > 30*avail 时不居中，改为底部留白 + 页脚上移
```

**禁止**「顶部堆叠 + 底部 ≥ 28% 全空」。当前 `elegant` 已有居中逻辑（`layout.ts:140`），本次推广到所有 `flow` 模板。

### 4.3 孤行处理

- 某分类最后一行只剩 1 个条目且 `columns ≥ 4`：该分类按 `columns - 1` 重排；仍孤行则整行居中（`justify-content:center`）。
- 像素风 `4:5` 的「6 个图标 5 列 → 1 个掉行」由这条直接修复。

### 4.4 榜单档位高度按条目数分配

**现状**：`Tier.tsx:33` 等高；`RATIO_SCALE`（`Tier.tsx:7-14`）含非法 `4:3`、缺 `2:3`。

**规格**：

```
weight_i  = max(1, ceil(n_i / maxCols)) + 0.35       // 0.35 = 档位标题占位
bandH_i   = availH * weight_i / Σweight
bandH_i   = max(bandH_i, 96)                          // 下限
空档位（n_i = 0）权重固定 0.5
RATIO_SCALE: Record<RatioId, number>                  // 让 tsc 兜底，补 2:3 = 2.0，删 4:3
```

档位底色改为 `color-mix(in srgb, var(--poster-ink) 8%, transparent)`，跟随背景与文字色，不再写死灰块。

**验收**：单测断言 3 档（2/4/6 条）时高度比 ≈ 1.35 : 2.35 : 3.35，误差 ≤ 5%；`2:3` 画幅有显式缩放值。

### 4.5 小票 / 便签撑满画布

- 纸宽：小票 `min(W*0.92, H*0.42)`（9:16 时约 0.92W），便签 `W*0.88`。
- 字号：`clamp(名目基准 * listScale, 14, 34)`，行距 = 可用高 / 行数，`listScale`（`lib/layout.ts:42`）保留。
- 内容不足 60% 时，用**已有的**分隔线与条码区块补足（不新增任何写死文案）。

**验收**：9:16 小票纸面高 ≥ 82% 画布高；4:5 便签 ≥ 80%；60 条时字号仍 ≥ 14。

---

## 5. L3 · 逐风格重做（10–15 天）

顺序按「丑得最明显」，每套**先过 L1/L2 再动构图**：

| 顺序 | 风格 | 必做改动 | 验收重点 |
| --- | --- | --- | --- |
| 1 | 榜单 Tier | 档位按条目数分配、图标 ≥ 56px、理由 2 行截断、`RATIO_SCALE` 类型化 | 3/20/60 条三档不塌陷 |
| 2 | 像素 Pixel | 去掉横贯全幅的进度条，改关卡标题条；图标 8-bit 化；孤行减列 | 中文像素字 20px 起可读 |
| 3 | 报纸 Newspaper | 报头改衬线粗体（弃毛笔体）；两栏改不等高流式；导语读 `doc` | 中部不留 250px 空白 |
| 4 | 手账 Journal | 行距按内容分配；胶带固定在卡片上；纸面铺满 | 两行之间不再有 200px 空白 |
| 5 | 电影 Film | 引入主视觉区（最大图标或标题做主视觉）+ 演职员表式排版 | 与「雅致 + 黑边」可区分 |
| 6 | 终端 Terminal | 图标 64–72px；两栏按内容高度流式；`OK` 列改行内 | 中部无 150px 空白 |
| 7 | 可爱 / 极简 / 新粗野 / Y2K | 护栏修完后的微调：纸面装裱、页脚入安全区、删黄块与假网址 | 换 6 张背景后均可读 |

**统一约束（L3 全过程）**：

1. 令牌只用 `--ink / --paper / --accent / --muted / --rule`，每套风格**只允许 1 个强调色**。
2. **删除全部写死文案**，改读 `CONTENT_KINDS[doc.kind]` 的 `name / sectionLabel / entryLabel` 与 `doc.footer`；装饰图形要么承载信息（编号、统计、分隔），要么删掉。
3. 新构图优先从 `docs/template-preview` 的 FM（片单）/ BK（书单）两组取经——审查报告认为那两组是「唯一有真构图的」。
4. 封面墙 / 书脊货架的自动封面生成器做 **6–8 种构图**变体（当前全是「圆 + 斜带」，彼此雷同），书脊字号 ≥ 18px。

---

## 6. 边界与不做

- **不把 `resolveTemplateLayout` 的返回值继续当「外观」用**：切换画幅 / 导出预设 / 自动适配只允许改排版字段；`color` / `dim` / `shadow` 由 `applyTemplate` 显式决定。这条同时修掉审查报告 P0-1（静默重置文字颜色）。
- **不改 `doc` 里的 `color`**：护栏只在渲染层派生 `--poster-ink`，否则每次换背景都进撤销栈，撤销语义爆炸。
- **不做自由版式引擎**（`content-model.md` §10 已明确不做）。
- **不为了填满画布而删内容或缩字号到不可读**：宁可留白 + 页脚，也不把 60 条压成 9px。
- `docs/template-preview` 的 80 个风格是设计归档，本 SPEC 不要求它们同步修改；RK / LS / MU 三组按审查报告建议冻结。

---

## 7. 落地顺序与验收

| 阶段 | 内容 | 验收命令 | 预估 |
| --- | --- | --- | --- |
| W1 | L1 全量（3.1–3.6）+ 审查报告 P0-1/2/4/7 | `npm run check`、`npm run verify:layout`、`npm run verify:a11y` | 2–3 天 |
| W2 | L2 全量（4.1–4.5） | 上列 + `npm run verify:visual` | 3–5 天 |
| W3–W5 | L3 逐风格（1→7） | 每套提交前：`verify:layout` + 该风格 6 画幅截图进基线 | 10–15 天 |

每个阶段都必须满足：

1. `npm run check` 全绿（当前基线：17 个测试文件 / 141 条）。
2. `npm run verify:layout` 138 个组合 + 新增的对比度 / 字号 / 页脚 / 内容占比断言全部通过。
3. 单测只增不减：新增 `contrast.test.ts`、`layout-guardrails.test.ts`、`tier-layout.test.ts`。

---

## 8. 开放问题（实施前需定）

| # | 问题 | 默认倾向 | 何时定 |
| --- | --- | --- | --- |
| Q1 | 自定义背景是否做亮度采样 | 做（否则上传照片后护栏失效） | L1 开工前 |
| Q2 | 最小字号抬高后，60 条在 9:16 是否还装得下 | 允许该组合给出「建议减少条目」诊断，不阻断 | L2 完成后实测 |
| Q3 | `mat` 留边统一用短边 4.5% 还是分风格 3%–5% | 分风格，按 §3.2 表 | L1 实施中 |
| Q4 | 风格缩略图用真数据还是示例数据 | 真数据（用户能直接看到「我的海报」长什么样） | L1 实施中 |

---

## 9. 实施记录

### L1 · 2026-12-10 已落地

| 项 | 落地位置 | 说明 |
| --- | --- | --- |
| 3.1 对比度护栏 | `src/lib/contrast.ts`（新增）、`Poster.tsx`、`aiBridge.ts`、`ThemePanel.tsx`、`tier.css` | `pickInk` 按 WCAG 相对亮度与 4.5:1 阈值派生文字色，只写渲染层变量 `--ink` / `--poster-ink`，不改 `doc.color`；自定义背景用 16×16 采样（`sampleImageLuminance`，8 条缓存），采样失败退回 light + dim；`data-ink-flipped` 供调试与面板提示；13 个模板删掉各自的 `--ink: doc.color`，`aiBridge` 与界面共用同一实现 |
| 3.2 纸面不透明 + 装裱 | `templateChrome.ts`（`paperFill` / `paperColor` / `paperMargin`）、`cute/minimal/magazine/newspaper/brutalist/terminal.css` | 10 个纸面模板全部声明装裱方式与纸色；`cute` 纸面从 `rgba(255,251,248,.93)` 改实色 `#fffbf8`，`minimal` 改 `#fcfcf9`；`inset` 改为 `var(--paper-margin)`；终端屏幕从半透明改 `#0b1410` |
| 3.3 页脚与安全区 | `shared.tsx`（`PosterFooter`）、`templateChrome.ts`（`footerPlacement`）、`poster.css` | 17 个模板共用一份页脚实现；`auto` 由渲染层定位在安全区，`inside` 交给模板自带版式（避免固定定位盖住封面墙 / 书架 / 报纸的最后一行）；默认页脚清空；页脚字号统一 15px |
| 3.4 最小字号 | `ratios.ts`、`templates.ts` | `getLayoutBounds` 增加 `k = min(1, width/1600)` 折算下限（标题 64 / 分类 20 / 名称 18），`resolveTemplateLayout` 与 `sanitizeDoc` 都用同一组下限 |
| 3.5 图标统一容器 | `shared.tsx`、`base.css` | `AppIconView` 统一输出 `.icon-frame`，提供 `--frame-radius` 几何令牌与 `object-fit: contain`；圆角由 `iconShape` 决定 |
| 3.6 风格卡片缩略图 | `ThemePanel.tsx`、`panels/template.css` | 卡片用当前文档的真数据渲染只读 `Poster`（160px 宽等比 + 顶部裁切），`IntersectionObserver` 懒渲染，未进入视口时保留 `Aa` 占位 |
| 附带（W1 的 P0-7） | `Tier.tsx` | `RATIO_SCALE` 改为 `Record<RatioId, number>`：删掉非法 `4:3`，补 `2:3`，让 `tsc` 兜底 |

#### 与规格的偏差（有意为之，后续可再收紧）

1. **3.3 的「统一由渲染层渲染」改为双落点**：封面墙、书架、报纸、杂志这类版式已经把底部空间用掉了，固定定位的统一页脚会压住最后一行内容。因此保留 `footerPlacement: 'inside'`，由模板把同一个 `<PosterFooter>` 放进自己的流里。结果是「一份实现、两种定位」，仍未达成的只是「一种定位」。
2. **3.5 只统一了几何**：规格里的 12% 内边距与底板没有加——品牌图标多为满幅方形图，加内衬会缩小图标本体并破坏原始形状；光学尺寸校正留给 L3 逐风格处理。
3. **mat 留边加了上限**：按短边比例在 4:5 上会到 72px，纸面被明显挤小，因此钳到 52px。规格里写的「默认 0.045」在竖版偏大，已按实测调整。
4. **页脚字号硬编码 15px**：小票、终端、书架原本按各自字号缩放（8–10px），读不出，统一到 15px 后与小票的等宽排版略有冲突，后续可改成「按画布宽度百分比 + 下限」。

#### 验收结果

- `npm run check`：lint 0 error；单测 **19 个文件 / 167 条**（新增 `contrast.test.ts` 12 条、`guardrails.test.tsx` 13 条，改写 `render.test.tsx` 页脚用例 1 条）。
- `npm run verify:layout`：138 个「模板 × 画幅」组合通过，无越界、无崩溃、控制台无报错。
- `npm run verify:a11y`：18 项通过。
- `npm run verify:risk`：4/4 通过（AI 存档隔离、读失败锁写、旧草稿迁移、PWA 离线）。
- `npm run verify:visual -- --update`：10 张基线已按新界面更新。
- 人工看图（`.cache/l1/*.png`）：可爱（浅纸 + 白字自动翻黑、纸面不再透出背景）、杂志 4:5（页脚不再压住底栏）、终端 4:5（页脚从 8px 提到 15px 可读）、雅致 16:9（深底白字、页脚在安全区）。

#### 仍未解决（属于 L2 / L3）

- 竖版内容仍集中在上半张（§4.1 / §4.2 未做），例如杂志 4:5 只填满顶部 1/3。
- 分类标签与条目名虽已抬到 18–20px，但「60 条 × 9:16」的容量还没有重新实测（§8 Q2）。
- 文字压在高对比照片上时仍可能局部读不清：全局亮度护栏无法逐像素判断，需要在 L2 里给照片类背景加局部底板。