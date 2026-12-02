# 本次导入核验：Always Blossom

- 制作人：张倍毓；源提交：`reczz28g6z1OCjHo`；通过记录：`reczz28g6z63H2s6`。
- 已对照主分支、已合并历史与现有待合并 MR；本作品在本轮核查时未收录。
- 独立分支基线：`5e66d0c51a9b82d24a170c99775c46e70ba19917`；仅新增 `sites/always-blossom/` 和此作品的 catalog 条目。
- 入口与作者提交字节一致；源文件路径、哈希、目录映射见 `submission-provenance.json`。

## 本次实际检查

- JSON 解析、11 段 JavaScript 语法及仓库入口本地引用检查通过。
- Chromium 桌面 1280×800、手机 390×844：无页面运行异常、无横向溢出、图片可解码。
- 独立 PNG 解码；H.264 MP4 无音轨，15.000000 秒；浏览器播放、seek 与循环通过。
- 代表性交互：Entered atelier, added two flowers (2/8), selected Morning Dew preset, completed eight-stem print and bouquet wrap; Save bouquet control appeared.
- `python3 scripts/validate-catalog.py` 在提交前执行；输出见本文件最后的登记检查。
- 截图和机器可读结果：`evidence/import-20261202/`。

作者包内的其他验证报告是原作者记录；本次检查不等同于完整业务回归。MR 状态为待审核，合并后由目标 Studio 环境维护者配置包含源码、清单和媒体的同一已合并完整 SHA。

## 登记检查

```text
WARN: template developer-apartment cover: 3107272 bytes exceeds the recommended 1 MiB cover limit
catalog.json OK: 6 scenes, 54 templates, 1 warning(s)
```

上述告警与本次基线检查完全相同：既有 developer-apartment 封面超过建议大小；本作品未增加告警。
