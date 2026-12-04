# Showcase prompt 审计 · 2026-12-01

> **2026-12-04 更新**：已复核最新已合并清单，共 **64 个模板、128 条双语文案**。「一日碳足迹」和「星落成曲」均已从仓库清单移除，线上未复验。详见[增量复核](#2026-12-04-增量复核)；其余章节保留 12 月 1 日审计快照。

## 范围与结论

- 入口：<https://studio.stepfun.com/showcase>。
- 基线：模板仓库 `df7456bbfb5e0dd8cb58285ed0f87506be843892`。
- 在浏览器读取全部作品卡片绑定的模板数据，核对 **51 个模板、102 条中英文 description**；线上 ID、顺序和中英文内容与基线一致。抽查预览侧栏，确认展示内容来自 `description`，而不是另一个独立的 `prompt` 字段。
- **19 个模板需要修正，涉及 38 条中英文内容**：17 个是作品介绍或宣传文案，1 个只有标题，1 个混入提示词说明前缀。电话亭还存在英文语义错误。
- 按补充要求，将每条中英文 prompt 控制在 **2000 字符以内**（含空格、标点与换行；按 Unicode 字符计数，同时检查浏览器 UTF-16 长度）。进一步发现 `trendatlas` 原英文为 2418 字符，单独压缩其英文。
- 最终修改 **20 个模板、39 条内容（19 条中文、20 条英文）**，另外 31 个模板保留。全部 102 条均在上限内：中文最长 **1839** 字符，英文最长 **1982** 字符；不为凑字数扩写短 prompt。
- 本次快照未发现字面上的“素材提示词：”；发现同类问题“制作提示词与复现说明：”及 `Prompt and reproduction guide:`。

## 来源与处理原则

核对提交仓库 [Aesthetic-Education-Program/superdemo](https://github.com/Aesthetic-Education-Program/superdemo)，固定提交为 `57c6f95329e6984e598c839c3268cc2022797e13`。下表引用的该仓库 prompt 正文与模板仓库内相应副本一致。

1. **已有创作 prompt（10 个）**：采用对应文件的创作正文。`007` 和 `garden-maze` 使用完整正文；`056` 使用全部段落并去掉段首分类标签；较长的其他文件提取核心创作、视觉与交互要求，省略投稿打包清单、生成元数据和重复验收说明。下表明确记录摘录或整理方式，不将摘要称为原文全文。
2. **后整理创作说明（3 个）**：`starfall`、`misprint`、`y2k-digital-playground` 的 `PROMPT.md` 明确自述“非原始提示词”。使用其中的创作意图与核心体验，不把说明性声明放入用户 prompt，也不将其归为作者最初对话原文。
3. **已有可复用 prompt（2 个）**：莫奈花园取 `DEVELOPER_PROMPT.md` 的“复制使用”及英文 prompt；超级沙拉取“复制即用”正文。
4. **未找到独立 prompt（4 个）**：像素织布机、微缩儿童乐园、撕一幅风景画、电话亭依据对应 README 和已有实现整理。明确标为本次补写，不伪称找到原始 prompt。
5. `prompt-meta.json` 是模型、seed、迭代等元数据；有 `final_prompt` 时沿其指向读取正文，不把元数据直接用作 prompt。
6. 内容有误的 19 个模板同步修正中文／英文。除莫奈花园现成双语正文外，英文按采用的中文要求翻译并在 2000 字符内压缩，保留核心创作、视觉、交互与交付约束；省略次要几何常数和重复说明，不要求逐句等长。圣诞树以英文原始文件为依据整理双语正文。TrendAtlas 原文已是 prompt，仅英文超长，依据原文与本仓库 `DEVELOPER_PROMPT.md` 压缩。
7. 羚迁浮境原文要求读取作者当时的 `demo02` 素材包，但这些历史路径不在模板运行目录中。本次以实际存在的 `index.html`、`source/` 和本地资源替代该依赖，保留最终版交互规则。

本轮修正后的完整中英文内容见 [12 月 1 日合并快照的 catalog.json][dec01-catalog] 对应 ID 的 `description.zh` / `description.en`，可在 [!39][dec01-mr] 逐项对照前后全文。快照也保留了后来下架的条目。

## 问题清单（20 / 51）

| ID · 模板 | 原文证据／问题 | 采用的来源与修正方式 |
| --- | --- | --- |
| `pixel-loom` · 像素织布机 | “《像素织布机》是一款……”；介绍产品而不是请求制作 | [README](../sites/pixel-loom/README.md) 交互说明第 15–22 行；[GitHub 同文件][pixel]。本次补写制作要求：4 根预穿经线、静态指引、按住编织、同行换色、完成页与 PNG。 |
| `starfall` · 星落成曲 | “STARFALL 是一片可以谱曲的梦幻水面……”；面向使用者的功能介绍 | [PROMPT.md][starfall] 第 7–20 行，提取创作意图与完整核心体验；属于后整理说明。 |
| `07` · 火星殖民地建造模拟器 | “一款未来火星基地规划模拟器……”；只有玩法介绍 | [PROMPT.md][mars] 第 3 行及交付、核心体验、视觉、地图、时间控制、交互、响应式章节摘录；补回单文件、Canvas、15 类建筑、资源指标和时间控制等创作要求。 |
| `misprint` · 错位成诗：RISO印刷 | “MISPRINT 是一间……”及“你可以……”；作品介绍 | [PROMPT.md][misprint] 第 7–26、61 行；提取创作意图、完整核心体验、视觉与本地处理要求；属于后整理说明。 |
| `y2k-digital-playground` · 千禧年数字玩具宇宙 | 中英文均只有作品名，完全没有创作要求 | [PROMPT.md][y2k] 第 7–34 行；提取创作意图、核心体验和四个模式；属于后整理说明。 |
| `demo02-chiru-floating-realm` · 羚迁浮境 | “《羚迁浮境》是一件……”；艺术品介绍 | [最终版 prompt][chiru]，由 [prompt-meta.json][chiru-meta] 的 `final_prompt` 指向；沿用最终版而非早期超长任务书，整理第 3–12 节等核心要求，修正历史素材路径依赖。 |
| `056` · 火山岛 | “这是一座……”；观赏与操作介绍 | [prompt.txt][volcano] 全部 10 段，去除“项目目标／视觉场景”等段首分类标签，保留制作要求；同步英文翻译。 |
| `miniature-playground` · 阳光小象乐园 | “粉彩色的三维微缩儿童乐园……”；只有场景与功能描述 | [README](../sites/miniature-playground/README.md) 第 3–25 行。本次补写基于实际 Three.js 场景、视角、昼夜、动画和输入方式的制作要求。 |
| `monets-garden` · 莫奈的花园 | “沿睡莲池与日本桥走进……”；取用了素材描述段落 | [DEVELOPER_PROMPT.md](../sites/monets-garden/DEVELOPER_PROMPT.md) 第 16–20、30–36 行，直接采用现成中英文“复制使用”正文，去掉 Markdown 引用符并合并折行。 |
| `super-salad` · 超级沙拉 | “绿橙配色的餐饮概念店……”；只有模板描述 | [DEVELOPER_PROMPT.md](../sites/super-salad/DEVELOPER_PROMPT.md) 第 7 行“复制即用”正文；中文直接采用，英文对应翻译。 |
| `t06-poem-receipt` · 诗歌小票机 | “一台原创的复古诗歌小票机……”；产品介绍与标志性瞬间 | [最终版 prompt][receipt]，由 [prompt-meta.json][receipt-meta] 指向；摘录创作请求、视觉、字号／版式、打印／撕票、归档、导出和响应式要求。 |
| `007` · 栖光 | “房间柔和淡入后，画面会……”；演示流程介绍 | [007.md][light] 全部四段正文直接采用；补回房间构成、太阳角度计算、全天时间轴、家具操作与碰撞约束；英文对应翻译。 |
| `christmas-wonderland` · 来棵圣诞树吧！ | “可以上传自己和朋友的大头照……”；一句功能宣传 | [04.md][christmas]，按英文最终生成 prompt 整理粒子树、星形、颜色、照片装饰、交互和离线要求；保留编号为 04 的原提交对应关系，不与 `sites/04` 的末班车混淆。 |
| `001` · 撕一幅风景画 | “《撕一幅风景画》是一款……”；作品介绍 | [README][paper] 第 5–28 行。本次补写六主题六层、闭环裁剪、双片保留、纸张纹理、拼贴及 PNG/SVG 导出要求。 |
| `garden-maze` · 花园寻宝迷踪 | “制作提示词与复现说明：”／“Prompt and reproduction guide:”是外部说明前缀 | [PROMPT.md][maze] 第 6–20 行代码块内的完整可用正文，去掉外围标题、说明与代码围栏；英文对应翻译。 |
| `11` · 墨迹山河 | “一个可以亲自作画……”；概括性产品描述 | [11.md][ink] 第 5–38 行中的任务、主要视觉、全部核心交互、边缘修复及兼容要求摘录。 |
| `13` · 声音生成艺术花园 | “每一个音符，都是一颗种子……”；宣传口号 | [13.md][sound] 的创作请求、视觉概念、完整核心交互、四种配方和响应式／音频启动要求摘录。 |
| `15` · 宝石工厂 | “用户扮演一名宝石工匠……”；玩法介绍 | [15.md][gem] 摘录目标、技术、视觉、完整流程、形状联动、数据与质量要求；补回可操作的加工与收藏闭环。 |
| `083` · 电话亭 | “一座藏在银杏树下……”是场景描述；英文 `the 11th call` 把号码位数误译为通话次数 | [README][phone] 第 25–31 行及 [源码](../sites/083/src/index.html) 拨号逻辑。本次补写制作要求，明确输入第 11 位号码后接通（`the 11th digit`）。 |
| `trendatlas` · 观潮 | 原文本身是有效 prompt，但英文 2418 字符，超过本次约 2000 字符要求 | [DEVELOPER_PROMPT.md](../sites/trendatlas/DEVELOPER_PROMPT.md) 与原 catalog。仅压缩英文，保留研究范围、筛选、图表、企划、节日倒排、CSV 校验、数据口径、本地存储和交付要求。 |

## 已检查、保留原 prompt（31 / 51）

以下中英文均包含直接创作或实现指令，且没有本轮识别的说明前缀／仅标题／纯介绍问题。这里的“保留”指 prompt 内容审查，不代表重新实测了各作品的全部功能。

| ID | 模板 | 审查依据 |
| --- | --- | --- |
| `084` | 今天的小事，结个账 | “制作一个……”；场景、记录、交互与离线交付明确 |
| `002` | 蓝晒实验室 | “设计并实现……”；制作流程和视觉明确 |
| `poetry-in-bloom` | 纸上花事 | “设计并实现……”；花卉补笔画及响应式要求明确 |
| `03` | 太空观测站 | “构建一个……”；天体、相机、轨道和图库范围明确 |
| `021` | 灯下有诗 | “设计一个……”；六灯六卷、点灯、显诗与布局明确 |
| `06` | 纹样实验室 | “打造一座……”；纹样选择和实时参数调整明确 |
| `003` | 涌现 | “制作一件……”；三模式、输入、导出和录像明确 |
| `shanghai-on-foot` | 上海路书 | “为……制作……”；路线、3D 地标、资料和交付明确 |
| `particle-workspace` | 粒子 | “请制作……”；本地素材管理和完整操作明确 |
| `snowbound` | 雪境漫游 | “请制作一款……”；滑雪玩法、场景与控制明确 |
| `roam-outdoor` | ROAM 山行 | “请为……制作……”；展厅、规格、购物袋和演示结算明确 |
| `upward-climbing` | 岩点 UPWARD | “请制作……”；课程、预约状态和本地记录明确 |
| `rare-books-3d` | 珍稀古籍 | “请制作……”；书架、书籍交互与资源管理明确 |
| `umbra-one` | UMBRA ONE | “请制作……”；视觉、页面组成与交互明确 |
| `bauhaus-paths` | 包豪斯道路 | “请制作……”；翻书、章节、物件研究与回退明确 |
| `shanghai-peli` | 沿水而生 | “请制作……”；年代长卷、导航与史料明确 |
| `nova-volt-deck` | 星潮电动 | “请制作……”；幻灯片结构、导航与导出明确 |
| `cais` | Cais 工作室作品集 | “请制作……”；侧栏、项目覆盖层、主题与响应式明确 |
| `periodic-table-3d` | ELEMENTA | “请制作……”；周期表、原子视图、主题和回退明确 |
| `fourier-pelican` | 傅里叶鹈鹕 | “请制作……”；参数、误差计算、播放和范围明确 |
| `meridian-ops` | Meridian | “请制作……”；看板结构、筛选和演示数据明确 |
| `step-studio` | Step Studio | “请为……打造……”；品牌网页结构、视觉与交互明确 |
| `08` | 生成式宇宙艺术画布 | “创建一个……”；图像输入、参数与生成艺术目标明确 |
| `09` | 流动情绪粒子 | “设计并实现……”；情绪、强度、色彩和粒子行为明确 |
| `04` | 末班车之前 | “设计并实现……”；站台、道岔、车门和季节明确 |
| `thelivingcourt` | 草场有时 | “设计并实现……”；生长、修剪、划线、比赛和养护明确 |
| `oneballthreecourt` | 一球三场 | “设计并实现……”；三种球场、物理和观察操作明确 |
| `004` | 收藏大自然 | “设计并实现……”；采集、收藏、资料卡和记录明确 |
| `10` | 汉字的前世今生 | “设计并实现……”；检索、笔画、历史和导出明确 |
| `12` | 云的工厂 | “设计并实现……”；天气、云型、参数和云字明确 |
| `stallstreet` | Stall Street | “制作一个……”；交易教学、挑战和本地记录明确 |

## 12 月 1 日验证与发布

- `python3 scripts/validate-catalog.py`：6 scenes、51 templates，0 warnings，退出码 0。
- `git diff --check`：通过。
- 与基线逐字段比较：19 个问题模板修改双语 `description`，TrendAtlas 仅修改英文，共 20 个模板、39 条内容；ID、标题、分类、顺序、目录、封面、视频及其他 31 个模板保持一致。
- 长度校验：全部 51 个模板的 102 条 description 均不超过 2000 Unicode 字符及 2000 UTF-16 代码单元；中文最长 1839，英文最长 1982。
- 中英文均有可执行创作要求；无仅标题的 description，无“制作提示词与复现说明”等外围标签。
- 来源检查区分了原提交 prompt、后整理说明和本次补写；独立元数据没有作为 prompt 正文使用。
- [!39][dec01-mr] 已合并。这是仓库清单变更；Studio 生产页是否生效取决于目标环境配置的 `STUDIO_TEMPLATE_REF`。

## 2026-12-04 增量复核

本轮核对的是[仓库 `main` 合并快照][dec04-catalog]（`4e4dbcc18e80517d81d76c85c366d4281b323d47`），不是生产画廊的实时快照。

- 对比 12 月 1 日修正后的 51 个模板：**50 个仍在列，双语文案及相对顺序均未变**，其中包含原来修正的 19 个模板；`starfall` 是唯一不再在列的原审计条目。另有 14 个此前不在该快照的条目，其中包含恢复登记的开发者公寓。
- 14 个新增或恢复登记的条目中，开发者公寓、糖晶都市、风格试衣间、Always Blossom、棱镜圣殿、海平面以下、教练，你什么成分？、潮间带、微境、The Starry Night、视觉大发现这 11 个模板的双语文案都直接描述了创作目标、视觉与交互。现有文案不等同于作者原始 prompt。
- 全量 **128 条文案**均非空、不是仅标题，也没有原审计识别的说明性前缀；Unicode 字符数及 UTF-16 代码单元数均不超过 **2000**。中文最长 **1839**（`garden-maze`），英文最长 **1982**（`snowbound`）。
- `python3 scripts/validate-catalog.py` 退出码 `0`：6 个分类、64 个模板；开发者公寓封面超过建议体积，当前环境跳过视频编码、音轨及时长探测。这些告警不影响本轮文案复核，不代表媒体已复验。

### 已从清单移除

| ID · 模板 | 合并状态 | 历史文案与保留内容 |
| --- | --- | --- |
| `yi-ri-tan-footprint` · 一日碳足迹 | [!79][carbon-unlist] 已合并；不计入这 64 个模板 | [下架前的双语文案][pre-unlist-catalog]和[最终版 prompt](../sites/yi-ri-tan-footprint/final_prompt.md)可追溯；源码、封面和视频均保留。 |
| `starfall` · 星落成曲 | [!74][starfall-unlist] 已合并；不计入这 64 个模板 | 保留上文 12 月 1 日的审计记录；源码、封面和视频均保留。 |

### 仍待补齐的创作 prompt

以下 3 个模板虽然满足长度上限，但双语文案仍偏体验简介，只简述功能或玩法，未提供完整创作要求。继续保留现有文案；找到作者原始 prompt 后，再按[发布规范](./template-publishing.md#4-在同一个-pr-登记清单)整理双语正文，不用 README 或实现反推的内容冒充原文。

| ID · 模板 | 已核对的来源 |
| --- | --- |
| `riso-studio` · RISO STUDIO | [导入时的最终版 Prompt 档案][riso-prompt]明确标为 `N/A`。 |
| `aqua-piano` · 水面钢琴 | [导入核验记录][aqua-import]及[作品 README](../sites/aqua-piano/README.md)记录交付与操作，未找到独立创作 prompt。 |
| `air-rights` · 航权：斑头雁 | [交付来源清单](../sites/air-rights/submission-provenance.json)及[作品 README](../sites/air-rights/README.md)记录源码、角色资产与玩法，未找到独立创作 prompt。 |

本次只更新审计文档，不改清单或部署配置。要确认下架在线上生效，须核对目标 Studio 的 `STUDIO_TEMPLATE_REF` 并在真实画廊确认这两个 ID 不再展示。

[dec01-mr]: https://gitlab.basemind.com/ai-studio/template/-/merge_requests/39
[dec01-catalog]: https://gitlab.basemind.com/ai-studio/template/-/blob/681e04ef5ad210f99a4612af6c6e40274df1e8a3/catalog.json
[dec04-catalog]: https://gitlab.basemind.com/ai-studio/template/-/blob/4e4dbcc18e80517d81d76c85c366d4281b323d47/catalog.json
[pre-unlist-catalog]: https://gitlab.basemind.com/ai-studio/template/-/blob/b954056e0a02a1029c045fcd666f67244d4fd90e/catalog.json
[carbon-unlist]: https://gitlab.basemind.com/ai-studio/template/-/merge_requests/79
[starfall-unlist]: https://gitlab.basemind.com/ai-studio/template/-/merge_requests/74
[riso-prompt]: https://gitlab.basemind.com/ai-studio/template/-/blob/69f4123d2d20f4494ea96ef3511c8d076cb66c36/sites/riso-studio/012.md
[aqua-import]: https://gitlab.basemind.com/ai-studio/template/-/blob/a1e7c75a62cfbd6fdb70a8ccfdc928c43ebfe698/sites/aqua-piano/IMPORT_VERIFICATION.md
[pixel]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/pixel-loom/README.md
[starfall]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/starfall/PROMPT.md
[mars]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/07/PROMPT.md
[misprint]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/misprint/PROMPT.md
[y2k]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/y2k-digital-playground/PROMPT.md
[chiru]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/demo02-chiru-floating-realm/demo02-chiru-floating-realm.md
[chiru-meta]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/demo02-chiru-floating-realm/prompt-meta.json
[volcano]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/056/prompt.txt
[receipt]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/t06-poem-receipt/t06-poem-receipt.md
[receipt-meta]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/t06-poem-receipt/prompt-meta.json
[light]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/007/007.md
[christmas]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/christmas-wonderland/04.md
[paper]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/001/README.md
[maze]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/garden-maze/PROMPT.md
[ink]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/11/11.md
[sound]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/13/13.md
[gem]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/15/15.md
[phone]: https://github.com/Aesthetic-Education-Program/superdemo/blob/57c6f95329e6984e598c839c3268cc2022797e13/sites/083/README.md
