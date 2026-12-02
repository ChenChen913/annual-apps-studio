# 独立单页

三张单文件网页（HTML）已从工作树移出，作为 [v0.1.0 Release](https://github.com/ChenChen913/annual-apps-studio/releases/tag/v0.1.0) 的附件发布：

- [2026-my-annual-apps.html](https://github.com/ChenChen913/annual-apps-studio/releases/download/v0.1.0/2026-my-annual-apps.html)
- [2026-ai-creators.html](https://github.com/ChenChen913/annual-apps-studio/releases/download/v0.1.0/2026-ai-creators.html)
- [2026-personal-agent-map.html](https://github.com/ChenChen913/annual-apps-studio/releases/download/v0.1.0/2026-personal-agent-map.html)

原因：三个文件合计约 13.5 MB，图片、字体、头像全部内嵌；放在 git 里会拉高 clone 体积，并让 GitHub 语言统计误判成 HTML 项目。它们也不参与应用构建，不进 Service Worker 缓存。

本地保留的同名 HTML 已被 `.gitignore` 忽略，可直接双击打开；需要更新归档时，替换本地文件后重新上传到 Release。
