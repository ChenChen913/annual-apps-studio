# 极端排版检查（Layout QA）

> 本文保留原版设计和检查记录。新版实现、验证命令及已知边界见[风格重构与可靠性 SPEC](spec/studio-redesign.md) 第 10 节。

这份记录对应「内容类型卡片溢出」与「风格 × 内容量」的极端排版适配。截图不进入仓库，检查方法可以复跑。

> **适用范围（2026-12-10 复核）**：本记录证明的是「不越界、不重叠、不崩溃」——**它不能证明「好看」或「可读」**。字号偏小、对比度不足、竖版只占上半张这三类问题不在本文口径内，由 [`spec/style-consistency.md`](./spec/style-consistency.md) 的护栏与版式引擎规格接管。看本文结论时请连同那条边界一起读。

## 1. 内容类型卡片

- 面板宽度按 400px 检查，卡片网格约 366px，两列各约 179px。
- 卡片根节点补 `min-width: 0`，标题、摘要允许 `overflow-wrap: anywhere`。
- 激活态两个按钮改为 `flex-wrap: wrap`，每个按钮 `flex: 1 1 72px` + 单行省略；第二按钮固定为「新建空白」，不再拼接长类型名。
- 7 张卡片实测 179×135，最后一张跨两列；`scrollWidth` 与面板宽度一致，无横向溢出。
- 激活「AI 创作者与信息源」时标题、当前徽标、重载示例 / 新建空白两个按钮完整可见。

## 2. 矩阵范围

- 模板：17 套（elegant、index、pixel、cute、magazine、minimal、cyber、journal、brutalist、terminal、y2k、film、newspaper、receipt、todo、coverWall、shelf）。
- 画幅：4:5、16:9、9:16。
- 内容：apps、creators、tier、list、films、books、music 共 7 类。
- 数量：4、24、60；另用 3 条单独做稀疏抽样（3–4 条）。
- 组合数：7 × 17 × 3 × 3 = 1071。
- 检查项：元素是否越出 `.poster`、文字 `scrollWidth/scrollHeight` 是否被裁、文本矩形是否重叠、控制台是否报错。

## 3. 实测结论

- 1071 组合中 4 条告警，全部是 `tier + receipt/todo` 的交叉组合；`kind=tier` 时 `Poster` 始终渲染 TierTemplate，这 4 条不是实际可见页面。真实可见组合 0 越界、0 重叠。
- `npm run verify:layout`：138 个「模板 × 画幅」组合全部通过，无越界、无崩溃、无控制台报错。该脚本只查这三类，不含对比度、字号、页脚安全区断言，见 [`spec/style-consistency.md`](./spec/style-consistency.md) §9.2。
- `npm run check`：2026-12-10 实测 **178 条测试 / 20 个文件**通过（L1 收口之后；本记录初版写的是 65 条 / 7 个文件，中间版本写的是 141 条 / 17 个文件、167 条 / 19 个文件，均属过期数字，已更正）。
- 长标题 30 字：按画布宽度反算标题字号，16:9 约 33–48px，4:5 / 9:16 约 30–45px；不再靠换行压住内容块。
- 3–4 条：pixel / cute / cyber / film / y2k / brutalist 铺满可用宽度；elegant / journal / minimal / newspaper / terminal / index / magazine / shelf 增加稀疏规则，条目居中或铺开，不再缩在左上角。
- 50–60 条：16:9 多分组改双列分组卡或单行目录带；4:5 杂志改四组纵向名单；Todo 60 条改三组并排 + 88% 纸面；CoverWall >40 条紧排；Elegant 60 条按行距反算避免越底。
- 长条目名：稀疏时 Elegant 允许两行；其余模板单行省略，这是容量取舍，已在截图中确认不压住相邻条目。

## 4. 已知边界

- Receipt / Todo 在 60 条时字号会降到 8–11px，属于「小票 / 清单」的容量上限，优先保证不裁切。L1 的最小字号下限只作用在 `doc.nameSize` 上，这两套的渲染字号还要再乘 `listScale`（下限 0.55），所以这条在 L1 之后仍然成立；页脚是固定 15px，不受此影响。
- Index / Newspaper / Magazine 的 9:16 稀疏（3–4 条）仍有编辑式留白，但内容已居中铺开，不会集中在一角。
- CoverWall / Shelf 的 60 条依赖组件内部行列计算，不再参与通用网格间距；页脚保留 2px 安全边。
- 多分组（≥6 类）且 31–60 条时，分组名可能单行省略，避免顶穿分组卡。

## 5. 复跑方式

```bash
npm run check
npm run verify:layout
```

矩阵脚本为开发期临时脚本，不进入仓库；需要重跑时用 Playwright 在 Vite dev 下切换 `doc`，逐组测量 `.poster` 边界与文本裁切。
