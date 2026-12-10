# 字体调研与选型建议

> 调研时间：2026-12-02。授权均查过项目仓库 / Google Fonts / Fontsource 元数据，接入前建议再核对一次 `OFL.txt` 原文。
>
> 结论只针对本项目：一个以中文内容为主、要导出 PNG、还要 PWA 离线的海报工具。
>
> **状态（2026-12-10 更新）**：调研已完成并落地，实际收录与本文建议有出入（未采用霞鹜新緻宋 / 新晰黑，改用汇文明朝 + 朱雀仿宋 + 寒蝉活宋 + 南西二款）。落地清单、授权核对与偏差原因见文末 [§七 定案与落地记录](#七定案与落地记录)；逐款来源见 [`FONT-SOURCES.md`](../FONT-SOURCES.md)。

## 先说结论

现在的问题不是“字体少”，而是**中文几乎只有霞鹜文楷，拉丁几乎只有系统字体**。

- 仓库只装了 `LXGW WenKai` 的 400 / 500 两档；模板里大量标题写的是 700 / 800，实际是浏览器合成的假粗体，笔画边缘会发糊。
- 中文标题、正文、注释基本都落在文楷或 `Songti SC`，所以雅致、手账、便签、杂志、报纸看起来像同一套字。
- 拉丁用的是 `Arial Black`、`Bahnschrift`、`Segoe UI`、`Consolas`，Windows 和 macOS 表现不一致，导出图也不稳定。

**建议：中文只加 3～4 款，拉丁加 10～18 款。** 拉丁单字重通常 20～100 KB，几乎不要钱；中文一款子集后 1.5～3 MB，才是真正的成本。

### 推荐三档

| 方案 | 内容 | 体积 | 能解决什么 |
| --- | --- | --- | --- |
| A 最小 | 得意黑 + 霞鹜新緻宋 + 8 款拉丁 | ≈ 4 MB | 中文有“粗标题 / 宋体”两个方向，拉丁覆盖电影、杂志、粗野、极简 |
| **B 推荐** | A + 霞鹜新晰黑 + 方舟像素 12px + 10 款拉丁 | ≈ 7 MB | 再把极简 / 赛博 / 像素 / 终端四套风格拉开 |
| C 全家桶 | B + 朱雀仿宋 + 寒蝉全圆体 + 马善政 + 霞鹜漫黑 + Maple Mono CN | ≈ 15 MB | 国风、可爱、手写、小票都有专用字，但加载与维护成本明显上升 |

我的建议是 **B**，先上 4 款中文 + 18 款拉丁。C 里的字体等有人真的用再说。

---

## 一、中文字体候选

中文只有 OFL 才适合进仓库。以下都允许商用、修改、随项目分发，只需保留授权文件；子集化算修改，若字体声明了 Reserved Font Name，必须改内部家族名。

| 字体 | 气质 / 用途 | 字重 | 字符量 | 授权 | 体积（原 → 子集） | 最适合 | 结论 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 霞鹜文楷 LXGW WenKai | 楷体，温和、有手写气 | 3 | 2 万+ | OFL-1.1 | 26 MB → 0.84 MB（已有） | 雅致、手账、便签、书脊正文 | **保留**，继续当默认正文 |
| 霞鹜新緻宋 LXGW Neo ZhiSong | 宋体，清瘦、文艺 | 1 | 2.2 万 | OFL-1.1 | 10.5 MB → 约 2.8 MB | 杂志、报纸、电影、书脊 | **强烈建议加**，中文衬线主力 |
| 霞鹜新晰黑 LXGW Neo XiHei | 黑体，现代、中性 | 1 | 2.2 万 | OFL-1.1 | 7.5 MB → 约 2.2 MB | 极简、赛博、终端、粗野正文 | **建议加**，补足无衬线 |
| 得意黑 Smiley Sans | 窄斜无衬线，力量感、街头 | 1 | 6767 | OFL-1.1（RFN：Smiley / 得意黑） | 1.1 MB（全量 WOFF2） | 粗野、Y2K、名录、大标题 | **首选**；不子集、不改名，直接用 |
| 朱雀仿宋 Zhuque Fangsong | 仿宋，古籍、文艺 | 1 | 1.3 万 | OFL-1.1 | 8.4 MB → 约 2.2 MB | 电影、报纸、国风 | 可选，C 档再加 |
| 寒蝉全圆体 Chill Round | 圆体，亲和、可爱 | 2 | 1.2 万 | OFL-1.1（RFN：ChillRounded） | 11.8 MB → 约 3 MB | 可爱、便签 | 可选，可爱风专用 |
| 马善政毛笔楷书 Ma Shan Zheng | 毛笔，手写、年味 | 1 | 6763 | OFL-1.1 | 5.7 MB → 约 1.8 MB | 电影、国风标题 | 可选，Google Fonts 直接有 |
| 霞鹜漫黑 LXGW Marker Gothic | 马克笔，涂鸦、随意 | 1 | 1.1 万 | OFL-1.1 | 4 MB → 约 1.5 MB | 手账、可爱 | 可选，手账风很合适 |
| 方舟像素 Ark Pixel | 像素，中文可读 | 10 / 12 px | GB2312 为主 | OFL-1.1 | 10px 全语言包 0.48 MB；12px 3.96 MB（zip） | 像素 | **建议加 12px**；10px 太小，只适合注释 |
| 缝合像素 Fusion Pixel | 像素，补字更全 | 8 / 10 / 12 px | 泛 CJK | OFL-1.1 | 10px 2.9 MB；12px 4.9 MB（zip） | 像素 | 与方舟二选一，建议方舟 |
| Maple Mono CN | 等宽、圆角，代码感 | 16 | GB2312 | OFL-1.1 | 15 MB/字重 → 约 3 MB | 终端、小票 | 可选，C 档；B 档先用系统等宽 |
| 更纱黑体 Sarasa Gothic | 等宽 / UI，字重多 | 多 | GB18030 | OFL-1.1 | 每字重约 10 MB | 终端、正文 | 备选，太重，不进 B 档 |

**不推荐新增思源黑体 / 思源宋体（Noto Sans/Serif SC）**：它们当然能打，但 7～9 个字重、全量巨大，和霞鹜系功能重叠；而且声明了 Reserved Font Name `Source`，子集后必须改名，维护成本不划算。

### 中文补充说明

- **得意黑** 1.1 MB 就能覆盖 6767 字，是这批里性价比最高的一款，而且斜切字形一眼就能把“粗野 / Y2K”和文楷区分开。
- **新緻宋 + 新晰黑** 是一对：一个负责“雅、旧、印刷”，一个负责“冷、现代、界面”。两套加起来约 5 MB，能把大多数模板“像同一套字”的问题解决。
- **像素字体** 建议 12px，因为海报标题通常 60～120px，10px 点阵放大后颗粒会太粗；10px 可以留给页脚小字。
- 中文子集建议按 **GB2312 6763 字 + 常用标点 + 拉丁** 做，约 1.5～3 MB；生僻字回退到文楷或系统字体，不要为了几个字把整包 26 MB 塞进来。

---

## 二、拉丁字体候选

全部为 OFL-1.1（Fontsource 元数据核对），单字重 WOFF2 通常 **20～100 KB**，可以放心多加。它们只影响英文、数字和符号，中文仍回退到中文家族，所以 CSS 里要把中文家族放在后面。

| 字体 | 角色 | 字重 | 体积 | 最适合 |
| --- | --- | --- | --- | --- |
| Bebas Neue | 窄高大写，海报感 | 400 | ≈ 20 KB | 电影、杂志、封面墙、名录 |
| Anton | 超粗窄体，最强标题 | 400 | ≈ 25 KB | 粗野、活动海报主标题 |
| Archivo Black | 粗黑几何，稳重 | 400 | ≈ 30 KB | 粗野、极简、大数字 |
| Playfair Display | 高对比衬线，杂志味 | 400–900 可变 | ≈ 70 KB | 杂志、报纸、电影 |
| DM Serif Display | 优雅迪多，书卷气 | 400 | ≈ 35 KB | 电影、书脊、雅致 |
| Cormorant Garamond | 细衬线，文艺 | 300–700 可变 | ≈ 60 KB | 雅致、引言、诗 |
| Bodoni Moda | 时尚迪多，强对比 | 400–900 可变 | ≈ 70 KB | 杂志封面、电影 |
| Cinzel | 罗马碑刻，庄重 | 400–900 可变 | ≈ 60 KB | 电影、颁奖、庄重标题 |
| Space Grotesk | 几何无衬线，科技 | 300–700 可变 | ≈ 50 KB | 极简、赛博、产品 |
| Inter | 中性 UI，数字清楚 | 100–900 可变 | ≈ 80 KB | 极简正文、数字、页脚 |
| Oswald | 窄体新闻标题 | 200–700 可变 | ≈ 60 KB | 报纸、杂志副标题 |
| JetBrains Mono | 等宽，终端感 | 100–800 可变 | ≈ 90 KB | 终端、代码、小票 |
| IBM Plex Mono | 打字机等宽，旧感 | 100–700 | ≈ 60 KB/字重 | 报纸、小票、注释 |
| Space Mono | 古怪等宽，Y2K | 400 / 700 | ≈ 40 KB | Y2K、复古科技 |
| VT323 | 荧光屏终端 | 400 | ≈ 25 KB | 终端、赛博注释 |
| Press Start 2P | 8-bit 像素 | 400 | ≈ 25 KB | 像素标题 |
| Silkscreen | 小像素，干净 | 400 / 700 | ≈ 15 KB | 像素小字、标签 |
| Orbitron | 科技几何，未来感 | 400–900 可变 | ≈ 40 KB | 赛博标题 |
| Bungee | 街头贴纸，块状 | 400 | ≈ 30 KB | Y2K、活动 |
| Audiowide | 未来圆角 | 400 | ≈ 30 KB | Y2K、科技 |
| Caveat | 马克笔手写 | 400–700 可变 | ≈ 50 KB | 手账、便签 |
| Kalam | 随性手写 | 300/400/700 | ≈ 45 KB | 便签、手账 |
| UnifrakturMaguntia | 黑 letter，老报头 | 400 | ≈ 50 KB | 报纸报头、复古 |
| Abril Fatface | 超粗迪多，封面 | 400 | ≈ 40 KB | 杂志封面、电影 |

**不建议现在加**：Fredoka、Baloo 2、Righteous、Monoton、Chakra Petch 这些也能用，但和上面角色重叠；先把一套主字体跑顺，再按风格补。

---

## 三、授权与“免费”的坑

| 字体 / 系列 | 授权真相 | 能不能进仓库 |
| --- | --- | --- |
| Zpix 最像素 | 个人免费，**商用 1000 美元** | 不能 |
| 站酷系列、阿里妈妈系列、庞门正道、优设标题黑 | 免费商用，但**不是开源**，通常禁止修改与单独再分发字体文件 | 不进仓库，最多作为系统字体候选 |
| MiSans、HarmonyOS Sans、OPPO Sans、抖音美好体 | 免费商用，非开源，条款可撤回 | 不进仓库 |
| 京华老宋体 | 免费商用，但作者明确写“非开源，请勿修改，更不许传播修改版” | 不进仓库；喜欢的话让用户自己装 |
| 汇文明朝体 | 声明 Public Domain + 自定义条款，允许嵌入与开发新字体 | 可用，但授权文本不规范，谨慎 |
| 思源 / Noto | OFL，但声明 Reserved Font Name `Source` | 子集后必须改名，本项目不引入 |
| 得意黑 | OFL，RFN `Smiley` / `得意黑` | **整包用**，不要子集改名；1.1 MB 没必要省 |

三条硬规则：

1. 每款字体在 `public/fonts/<family>/OFL.txt` 放授权原文，README 的字体章节列出来源与授权。
2. OFL 允许随软件打包、嵌入、商用，**不允许单独售卖字体文件**；子集化后若字体有 RFN，改内部 family name（如 `Studio Serif Subset`），UI 上仍可写“霞鹜新緻宋（子集）”。
3. “免费下载”不等于“免费商用”，更不等于“开源”。上面那张表就是用来避坑的。

---

## 四、模板 × 字体配方

中文字体只影响中文，拉丁字体只影响英文/数字；两者用 CSS 栈组合，例如：

```css
font-family: "Anton", "LXGW Neo ZhiSong Subset", "LXGW WenKai", sans-serif;
```

| 模板 | 中文标题 | 中文正文 | 拉丁标题 | 拉丁正文 / 数字 |
| --- | --- | --- | --- | --- |
| 雅致 elegant | 霞鹜新緻宋 | 霞鹜文楷 | Cormorant Garamond | Cormorant Garamond |
| 名录 index | 得意黑 | 霞鹜文楷 | Bebas Neue | Inter |
| 像素 pixel | 方舟像素 12px | 方舟像素 12px | Press Start 2P | Silkscreen |
| 可爱 cute | 寒蝉全圆体 | 霞鹜文楷 | Fredoka | Baloo 2 |
| 杂志 magazine | 得意黑 / 新緻宋 | 霞鹜新晰黑 | Playfair Display / Bodoni Moda | Inter |
| 极简 minimal | 霞鹜新晰黑 | 霞鹜新晰黑 | Inter / Space Grotesk | Inter |
| 赛博 cyber | 霞鹜新晰黑 | 霞鹜新晰黑 | Orbitron | JetBrains Mono |
| 手账 journal | 霞鹜漫黑 | 霞鹜文楷 | Caveat | Kalam |
| 粗野 brutalist | 得意黑 | 霞鹜新晰黑 | Anton / Archivo Black | Space Mono |
| 终端 terminal | Maple Mono CN | Maple Mono CN | JetBrains Mono | VT323 |
| Y2K y2k | 得意黑 | 霞鹜新晰黑 | Bungee / Audiowide | Space Mono |
| 电影 film | 朱雀仿宋 / 新緻宋 | 霞鹜文楷 | Bebas Neue / Cinzel | Inter |
| 报纸 newspaper | 霞鹜新緻宋 | 霞鹜新緻宋 | Playfair Display / UnifrakturMaguntia | IBM Plex Mono |
| 小票 receipt | Maple Mono CN | Maple Mono CN | IBM Plex Mono | Space Mono |
| 便签 todo | 霞鹜文楷 | 霞鹜文楷 | Kalam | Kalam |
| 封面墙 coverWall | 得意黑 / 新緻宋 | — | Bebas Neue | Inter |
| 书脊 shelf | 霞鹜新緻宋 | 霞鹜文楷 | DM Serif Display | Inter |

> 表里出现、但 B 档没选的字体（寒蝉全圆体、朱雀仿宋、Maple Mono CN、Fredoka、Baloo 2）是 C 档或后续补充，不影响 B 档先把主风格跑通。

---

## 五、接入方式与成本

### 目录与加载

```
public/fonts/
  lxgw-wenkai/         # 已有
  smiley-sans/         # 得意黑，整包 1.1MB
  lxgw-neozhisong/     # 子集
  lxgw-neoxihei/       # 子集
  ark-pixel-12px/      # 子集
  latin/               # 10～18 款，按 family 分目录
    anton/
    playfair-display/
    ...
  licenses/            # 每款的 OFL.txt
```

每加一款，在 `ASSETS_LICENSE.md` 第 4 节补一行（现有文楷已记录），写清字体名、文件名、授权；`OFL.txt` 原文放 `public/fonts/licenses/<family>.txt`。

- 所有 `@font-face` 用 `font-display: swap`，浏览器只会在页面真的用到该家族时下载，不会因为声明了 18 款就全量加载。
- 首屏只 `preload` 默认模板实际用到的中文正文（当前是文楷），其余按需。
- 字体文件走 Vite 的 `asset()` 或 `public/` 基址，确保 GitHub Pages 子路径部署不 404。

### 导出安全

`src/lib/export.ts` 与 `src/lib/aiBridge.ts` 已经 `await document.fonts.ready`，但新增字体后建议再加一层显式加载：

```ts
await Promise.all(
  usedFamilies.map((family) => document.fonts.load(`700 100px "${family}"`, "测试 Aa 123")),
)
```

否则第一次导出可能刚好赶上字体 swap，截到回退字体。AI 渲染的 `ready` 判定也要把字体加载算进去，保证 MCP 出图和界面导出完全一致。

### 子集化

- `pyftsubset` 输入 TTF/OTF，输出 WOFF2；字符集取 GB2312 + 常用标点 + 拉丁 + 模板里固定出现的符号（`·`、`—`、`№`、`×` 等）。
- 有 RFN 的字体（得意黑、寒蝉）不要子集；没有 RFN 的（霞鹜系）可以子集并保留原名。
- 子集脚本进 `scripts/subset-fonts.mjs` 或 Python 脚本，输入放 `assets/fonts-src/`（不进 git），输出进 `public/fonts/`。

### 验收

- `verify:layout` 增加一条：每个模板实际渲染后，`document.fonts.check('16px "<family>"')` 必须为 true，且 `document.fonts.status === "loaded"`。
- 截图对比：同一段中英混排，在各套模板下各截一张，确认没有回退字体、没有 faux bold。
- 导出 PNG 与界面预览逐像素对比，防止字体加载时序问题。

---

## 六、官方入口

**中文**

- 霞鹜文楷：https://github.com/lxgw/LxgwWenKai
- 霞鹜新緻宋：https://github.com/lxgw/LxgwNeoZhiSong
- 霞鹜新晰黑：https://github.com/lxgw/LxgwNeoXiHei
- 霞鹜漫黑：https://github.com/lxgw/LxgwMarkerGothic
- 得意黑：https://github.com/atelier-anchor/smiley-sans
- 朱雀仿宋：https://github.com/TrionesType/zhuque
- 寒蝉全圆体：https://github.com/Warren2060/Chill-Round
- 马善政毛笔楷书：https://fonts.google.com/specimen/Ma+Shan+Zheng
- 方舟像素：https://github.com/TakWolf/ark-pixel-font
- 缝合像素：https://github.com/TakWolf/fusion-pixel-font
- Maple Mono：https://github.com/subframe7536/maple-font
- 更纱黑体：https://github.com/be5invis/Sarasa-Gothic

**拉丁（Google Fonts，均可在页面里改样例文字预览）**

[Bebas Neue](https://fonts.google.com/specimen/Bebas+Neue) ·
[Anton](https://fonts.google.com/specimen/Anton) ·
[Archivo Black](https://fonts.google.com/specimen/Archivo+Black) ·
[Playfair Display](https://fonts.google.com/specimen/Playfair+Display) ·
[DM Serif Display](https://fonts.google.com/specimen/DM+Serif+Display) ·
[Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) ·
[Bodoni Moda](https://fonts.google.com/specimen/Bodoni+Moda) ·
[Cinzel](https://fonts.google.com/specimen/Cinzel) ·
[Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) ·
[Inter](https://fonts.google.com/specimen/Inter) ·
[Oswald](https://fonts.google.com/specimen/Oswald) ·
[JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) ·
[IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) ·
[Space Mono](https://fonts.google.com/specimen/Space+Mono) ·
[VT323](https://fonts.google.com/specimen/VT323) ·
[Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) ·
[Silkscreen](https://fonts.google.com/specimen/Silkscreen) ·
[Orbitron](https://fonts.google.com/specimen/Orbitron) ·
[Bungee](https://fonts.google.com/specimen/Bungee) ·
[Audiowide](https://fonts.google.com/specimen/Audiowide) ·
[Caveat](https://fonts.google.com/specimen/Caveat) ·
[Kalam](https://fonts.google.com/specimen/Kalam) ·
[UnifrakturMaguntia](https://fonts.google.com/specimen/UnifrakturMaguntia) ·
[Abril Fatface](https://fonts.google.com/specimen/Abril+Fatface)

---

## 七、定案与落地记录

> 本节替代原「请你定」四问：名单已经圈定并上线，下面记录**实际落地了什么、和调研建议差在哪、为什么差**。

### 7.1 实际落地清单

| 项 | 落地结果 | 对应代码 / 资源 |
| --- | --- | --- |
| 中文字族 | **10 款**（文楷 2 个字重 + 9 款其他家族） | `src/data/fonts.ts` → `FONT_FAMILIES`（`script: 'cjk'`） |
| 西文 / 数字字族 | **18 款** | 同上（`script: 'latin'`） |
| 搭配预设 | **19 套** | `FONT_PAIRINGS`；每个模板 `TEMPLATE_FONT_PAIRINGS[id].default` 给默认值 |
| 可选项 | 全部搭配对所有模板开放，不再「每套风格只给 3 款」 | `TEMPLATE_FONT_PAIRINGS[*].options = ALL_FONT_PAIRING_IDS` |
| 字体文件 | 29 个 WOFF2，合计约 39 MB | `public/fonts/` |
| 授权文本 | `OFL-1.1.txt`、`CC0-1.0.txt` | `public/fonts/licenses/` |
| 逐款来源 | 中 10 + 西 18，含上游链接、授权、版权与是否子集 | [`FONT-SOURCES.md`](../FONT-SOURCES.md) |
| 字体栈注入 | 标题 / 分类分别取 `--poster-title-font` / `--poster-cat-font` | `src/components/Poster.tsx`、`src/styles/fonts.css` |
| 面板 | 「风格」面板底部可切搭配，也可分别选中文字体 / 西文字体 | `src/components/panels/ThemePanel.tsx`、`src/styles/font-pairings.css` |
| 回归 | 字体加载与回退检查 | `tests/fonts.test.ts`、`scripts/check-fonts.mjs` |

中文 10 款：霞鹜文楷、汇文明朝体、朱雀仿宋、寒蝉全圆、得意黑、马善政毛笔楷书、南西古墨宋、寒蝉活宋体、南西油墨宋、方舟像素 12px。

西文 18 款：Bebas Neue、Anton、Archivo Black、Playfair Display、DM Serif Display、Cormorant Garamond、Space Grotesk、Inter、JetBrains Mono、IBM Plex Mono、VT323、Press Start 2P、Orbitron、Bungee、Audiowide、Caveat、Kalam、UnifrakturMaguntia。

### 7.2 与本文建议的偏差（以及原因）

| 原建议 | 实际 | 原因 |
| --- | --- | --- |
| B 档上霞鹜新緻宋 + 新晰黑 | **未采用** | 两款上游子集涉及 IPA 协议对子集改名的额外要求，授权核对成本高于收益；改用汇文明朝（CC0）与朱雀仿宋补衬线方向，黑体方向由正文文楷 + 得意黑 + 寒蝉系补足 |
| 中文只加 3–4 款 | 实际 10 款 | 每个内容类型都需要自己的「纸感」：名录要得意黑、报纸要明朝、书单要仿宋、像素要方舟；只上 4 款时多套风格仍会撞字 |
| 拉丁「先上 10 款」 | 实际 18 款 | 单字重 WOFF2 仅 20–100 KB，18 款合计不到 1 MB，成本可忽略 |
| 像素选方舟 12px | **按建议采用** | 文件比缝合像素小、风格更统一 |
| 得意黑整包不子集 | **按建议采用** | 1.1 MB 覆盖 6767 字，性价比最高 |

### 7.3 仍未做（明确记在案）

1. **霞鹜新緻宋 / 新晰黑**：如后续确认 IPA 条款可以接受（子集改内部家族名），再按 §一 的建议补入；补入时只加 `FONT_FAMILIES` 两条 + `FONT_STACKS` 两条，并在 `FONT-SOURCES.md` 记源。
2. **Maple Mono CN / 更纱黑体**：终端与小票风格目前用 JetBrains Mono + IBM Plex Mono 撑，中英混排的中文字形走文楷；需要「等宽中文」时再补。
3. **导出前显式预加载**：目前 `export.ts` / `aiBridge.ts` 依赖 `document.fonts.ready`；§五 提到的按实际使用家族 `document.fonts.load()` 尚未加，属于 `docs/spec/style-consistency.md` 实施时可顺带补的护栏（避免首次导出截到回退字形）。
4. **`verify:layout` 的字体断言**：`document.fonts.check()` 断言尚未加进浏览器回归脚本，只在 `tests/fonts.test.ts` 做了字族映射与回退校验。

### 7.4 新增字体的操作步骤（照此执行即可，不必重做调研）

1. 取 WOFF2（中文按 GB2312 子集，含 RFN 的不要子集）；放 `public/fonts/`。
2. `src/data/fonts.ts`：`FONT_STACKS` 加一条 CSS 变量映射，`FONT_FAMILIES` 加一条（`name` / `english` / `script`），`FontCjkId` 或 `FontLatinId` 联合类型补 id。
3. `src/styles/fonts.css` 加 `@font-face`（`font-display: swap`）。
4. `FONT-SOURCES.md` 补一行来源与授权；必要时在 `public/fonts/licenses/` 放授权原文。
5. 跑 `npm run test`（`tests/fonts.test.ts`）与 `node scripts/check-fonts.mjs`，再跑 `npm run build` 确认子路径部署不 404。
