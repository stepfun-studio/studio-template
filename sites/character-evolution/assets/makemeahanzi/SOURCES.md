# Make Me a Hanzi 数据来源

- 项目：https://github.com/skishore/makemeahanzi
- 原始数据：
  - `graphics.txt`：30,778,076 bytes；SHA-256 `A28C478B5178E98F67F510B2D52FDE08A69DC664654EF43498253B9B764D46EE`
  - `dictionary.txt`：2,570,140 bytes；SHA-256 `744BB05D5B0742E9EE35C37791F94D56A173349B3367569E7CA11E510364D203`
- 许可：Arphic Public License，全文见 `ARPHICPL.TXT`。

## 打包说明

交付标准要求作品总资源不超过 10 MB，因此未随包附带 30.8 MB 的完整 `graphics.txt` 原文件。本包改为：

1. 内嵌由 `graphics.txt` 派生的紧凑数据：10,203 个汉字的真实笔画中心轨迹、部件映射、拼音、部首与释义；
2. 附带 `dictionary.txt` 原文件；
3. 附带 `graphics-sample.jsonl`，保留原始文件前 20 行供格式核验；
4. 给出完整原文件的 URL、字节数与 SHA-256，可按上述信息复核。

精选 18 字使用完整笔画轮廓；其余字使用 8-bit 量化中心轨迹，以将单文件 HTML 控制在 3 MB 以内。
