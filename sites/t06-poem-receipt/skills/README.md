# 使用的能力说明

本项目在实现与自检过程中使用了 WorkBuddy 内置能力与一个外部开源 Skill。未向模型提供外部图片、音频或数据素材。

| 名称 | 来源 | 用途 |
| --- | --- | --- |
| frontend-design | WorkBuddy 内置 Skill | 指导“温暖印刷工作室”视觉方向、材质层次与响应式布局 |
| webapp-testing | WorkBuddy 内置 Skill | 指导本地网页自动化测试、控制台错误捕获与交互回归 |
| ui-ux-pro-max | 外部开源 Skill：https://github.com/nextlevelbuilder/ui-ux-pro-max-skill ，MIT License | 指导可访问性、触控目标、排版层级与交付前体验自检 |

`ui-ux-pro-max` 的授权文件为 MIT License，版权声明为 `Copyright (c) 2024 Next Level Builder`。本项目仅在制作过程中使用其设计指导，未将 Skill 代码打包进作品运行时。

实现方式为原生 HTML/CSS/JavaScript，未引入第三方框架或运行时依赖。
