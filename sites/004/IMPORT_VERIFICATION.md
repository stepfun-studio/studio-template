# 本次导入核验：收藏大自然

- 来源提交：`reczz28giRLHOjbj`；审核记录：`reczz28giROvUmkL`，提交前读回为“通过”。
- 独立分支基线：`e467f6afcbb2291e3a769a20f9f8e8ef638d1330`。更新已登记的同一模板，保留原 catalog ID、位置及元数据。
- 当前附件 token/大小、ZIP SHA-256 和全包 CRC 已重新核对；作者原始入口哈希见 `submission-provenance.json`。
- 原作者应用源码、运行依赖与许可声明保留；本次仅规范目录接入、说明及画廊素材。

## 实际检查

- 1 段 JavaScript 语法、JSON、本地入口引用检查通过。
- Chrome 桌面 1280×720 与手机 390×844 实际打开，截图在 `evidence/import-20261203/`。
- 代表性交互与导出记录：`evidence/import-20261203/interaction.json`。
- 封面为真实运行截图，1280×720（16:9），独立PNG且小于1MiB。
- 原作者35.8秒录屏按0.81时间系数等比加速至约29秒，保留完整演示、无音轨，H.264 faststart。
- 预览视频H.264、无音轨、小于10MiB；浏览器解码、播放、seek和循环通过。
- 下列校验在与本分支清单/媒体/入口字节一致的独立快照中运行，退出码0：

```text
WARN: template developer-apartment cover: 3107272 bytes exceeds the recommended 1 MiB cover limit
catalog.json OK: 6 scenes, 64 templates, 1 warning(s)
```

唯一告警为基线既有 developer-apartment 封面超过建议大小；本作品未增加告警。

![桌面](evidence/import-20261203/desktop.png)
![代表性交互](evidence/import-20261203/interaction.png)

MR待审核合并；上线仍需目标环境选择已合并固定SHA，统一读取清单、源码与媒体。
