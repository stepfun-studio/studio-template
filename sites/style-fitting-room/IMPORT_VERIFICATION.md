# 本次导入核验：风格试衣间

- 制作人：姚泓辰；源提交：`reczz28gKoS5sImN`；通过记录：`reczz28gKoVFaj5R`。
- 已对照主分支、已合并历史与现有待合并 MR；本作品在本轮核查时未收录。
- 独立分支基线：`5e66d0c51a9b82d24a170c99775c46e70ba19917`；仅新增 `sites/style-fitting-room/` 和此作品的 catalog 条目。
- 入口与作者提交字节一致；源文件路径、哈希、目录映射见 `submission-provenance.json`。

## 本次实际检查

- JSON 解析、8 段 JavaScript 语法及仓库入口本地引用检查通过。
- Chromium 桌面 1280×800、手机 390×844：无页面运行异常、无横向溢出、图片可解码。
- 独立 PNG 解码；H.264 MP4 无音轨，8.560000 秒；浏览器播放、seek 与循环通过。
- 代表性交互：Ran original Node server with no image API configured; selected animal sample, rendered four local styles and opened enlarged warm-film comparison.
- `python3 scripts/validate-catalog.py` 在提交前执行；输出见本文件最后的登记检查。
- 截图和机器可读结果：`evidence/import-20261202/`。

作者包内的其他验证报告是原作者记录；本次检查不等同于完整业务回归。MR 状态为待审核，合并后由目标 Studio 环境维护者配置包含源码、清单和媒体的同一已合并完整 SHA。

静态模式下原始代码会请求可选 `/api/config`，静态托管返回 404 后按作者设计回退到十二款本地效果。另启动原 Node 服务验证 `/api/config` 返回 configured=false，并完成内置动物样例、四款渲染及放大对比。未配置或调用外部 AI 图片服务。

## 登记检查

```text
WARN: template developer-apartment cover: 3107272 bytes exceeds the recommended 1 MiB cover limit
catalog.json OK: 6 scenes, 54 templates, 1 warning(s)
```

上述告警与本次基线检查完全相同：既有 developer-apartment 封面超过建议大小；本作品未增加告警。
