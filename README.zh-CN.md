# studio-template

[English](./README.md) · 简体中文

这是 StepFun Studio 的前端网站模板合集，源码位于 [`sites/`](./sites/)。本仓库用于浏览和本地预览，不作为 Studio 模板的上架来源。

## 本地预览

在仓库根目录启动静态 HTTP 服务：

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

在 `sites/` 中选一个模板目录，将 `http://127.0.0.1:8000/sites/<template-folder>/` 中的 `<template-folder>` 替换为目录名，然后在浏览器中打开。若模板提供了单独的 README，请参照其中的构建步骤或运行要求。部分模板在 `preview/` 中也附有封面或演示视频。

## 许可与署名

依赖和素材的使用条款见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) 及各模板自己的说明。本仓库未指定统一许可证；复用或再分发代码及素材前，请先查看适用条款。
