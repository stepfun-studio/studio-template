# Rare Books 3D 封面 PNG 修复验证

## 根因与修改范围

- 坏图来自初始模板提交 `8c5e5413febb22e2e409a434dfa025fc1771ef17`；仓库及可见 Git 历史没有提交原始封面生成器。
  [build.mjs](./build.mjs) 仅发布 Vite 构建产物，不生成预览素材；运行时 Canvas 纹理编码不属于本封面生成链路。
- 原 [preview/cover.png](./preview/cover.png) 的 IHDR 为 1200 × 600、8-bit、type 6（RGBA），
  三个 chunk 的 CRC 正确，但 IDAT 解压后为 RGB 扫描行：600 × (1 + 1200 × 3) = **2,160,600** 字节；
  RGBA 声明应要求 **2,880,600** 字节。CRC 正确并不代表图片可解码。
- 补入 [tools/cover_png.py](./tools/cover_png.py) 作为可复用封面编码入口，
  `channels` 同时决定像素长度、行宽及 IHDR type（RGB=2 / RGBA=6），拒绝不匹配输入，并在写入前严格校验。
  [package.json](./package.json) 提供生成、检查和测试命令。
- 重新编码使用原文件中完整的 RGB 数据：先验证原文件 SHA-256、解压长度和全部 600 行 filter=0，
  再去掉每行的 filter 字节，将紧密排列 RGB 输入交给编码器。未重新截图、未缩放、未从视频重新取帧。
- 新旧文件均为 **214,421** 字节，只有 0-based 偏移 **25、29、30、31、32** 变化：
  type 6 → type 2，重算 IHDR CRC。**IDAT 压缩数据及解压扫描行逐字节相同**，画面严格不变。
- 没有修改 Studio、仓库根 catalog.json、视频、应用源码或已构建 JS/CSS；修复在独立分支提交，不合并 main。

## 结构及真实解码验证（2026-11-12）

| 项目 | 结果 |
| --- | --- |
| IHDR | 1200 × 600，8-bit RGB，type 2，非交错 |
| IHDR CRC | `fd84884d`，通过 |
| IDAT CRC | `67ade1d4`，通过；payload 214,364 字节 |
| IEND CRC | `ae426082`，通过 |
| IDAT 解压 | 2,160,600 字节，等于 600 × 3,601；zlib 正常结束，无尾随数据 |
| 紧密排列 RGB | 2,160,000 字节，与原坏图 RGB 数据逐字节相等 |
| Pillow 12.3.0 | `Image.verify()` 通过；重新打开后 `Image.load()` 完整解码通过，RGB / 1200 × 600 |
| 原文件负对照（Pillow） | 完整解码拒绝：`unrecognized data stream contents when reading image file` |
| 回归测试 | 7 项通过，覆盖 RGB/RGBA 无损 roundtrip、错误通道/长度、正确 CRC 的坏流、CRC 损坏、截断、尾随数据、错误 filter、CLI 错误输入不改文件、现有封面真实解码 |
| Chrome 157.0.0.0 / macOS | `HTMLImageElement.decode()` 成功，complete=true，naturalWidth=1200，naturalHeight=600 |
| Chrome bitmap | `createImageBitmap()` 成功，1200 × 600 |
| Chrome Canvas | RGBA readback 2,880,000 字节，所有 alpha=255，转回 RGB 的 SHA-256 与原数据一致 |
| 原文件负对照（Chrome） | 图片元素 `decode()` 宽松成功，但 alpha 为 0–108，RGB 哈希错误；`createImageBitmap()` 拒绝（InvalidStateError） |

浏览器在本地仅图片验证服务 `http://127.0.0.1:65134/` 上验证，服务直接读取修复后的仓库文件（禁用缓存），
不是 Studio 或代理。正式执行的表达式保存在 [tests/cover-browser-check.js](./tests/cover-browser-check.js)，
同时检查图片元素、bitmap 和完整画面 RGB 哈希。负对照还检查 HTTP 成功与原坏图 SHA-256，
并已复验不存在的负对照 URL 会因 HTTP 404 明确失败，避免把错误页面当成坏图。
没有将 HTTP 200 或单独的 `decode()` 成功当作合格依据。

### SHA-256

```text
原坏图 PNG: 72ed3c673399c3fb859194dd93c92d042fe81737cdc0dd6f042305e3cbe74636
修复后 PNG: f8f2efec208cdb8f21d40e351017c6e5a1415bf3a5c89cbae0be14c3bf3da526
新旧扫描行: af55c4864a246cc01e6527007c988442499a4b1c77bceeed1a7f549d68d37eff
新旧 RGB:   ec99b39f9d4b25c22be2a54322e78928a786b046abf4db6783cb035337199902
```

## 复验命令

在本模板目录：

```sh
python3 -B tools/cover_png.py --check
# 当前 Python 需有 Pillow。
python3 -B -m unittest discover -s tests -v
# 后续生成：输入为紧密排列的原始像素，必须与通道参数一致。
python3 -B tools/cover_png.py --pixels /tmp/frame.rgb --channels 3
```

在仓库根启动静态 HTTP 服务，用真实浏览器打开该服务，执行浏览器测试表达式。
如需旧文件负对照，从初始提交读取原封面并单独提供 `/original.png`，设置
`window.COVER_PNG_NEGATIVE_CONTROL = '/original.png'` 后执行表达式；不要覆盖已修复封面。
