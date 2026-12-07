# SomeoneOnceSaid

一个基于 [Astro](https://astro.build) 的个人博客，构建为纯静态站点，部署在 GitHub Pages 上。

文章与小红书图卡都在本地 [SelfMedia](file:///Users/zhiyuan/SelfMedia) 里写作，再通过同步脚本一键搬运到站点——博客是发布层，不是写作层。

## ✨ 特性

- **双栏目**：`/blog` 长文章 + `/summaries` 小红书图文摘要，各自独立的内容集合与 schema
- **作品区**：`/works` 展示自己维护的前端项目，目前收录 Oncesaid UI 组件库；首页无限画布与文章列表之间也有入口
- **字体资源库**：`/fonts` 整理内置的 91 个字体选项，支持分类、搜索、按需预览中文样张与直接下载，并附 ZSFT 在线字体 CDN 的接口用法
- **设计稿即图卡**：图文摘要直接嵌入设计稿 HTML（非截图），文字清晰、随窗口缩放
- **图表按需渲染**：PlantUML（本地引擎，无外部服务）与 Mermaid 围栏在浏览器端转 SVG，跟随明暗主题
- **增量同步**：`generatedBy` + `sourceHash` 标记生成内容，源变了才重建，源删了自动清理，手写内容不受影响
- **SEO 友好**：canonical URL、OpenGraph、sitemap、RSS 全套
- **多目标部署**：默认 Cloudflare Workers，设 `DEPLOY_TARGET=gh-pages` 切换为 GitHub Pages 静态构建

## 🚀 快速开始

需要 Node.js ≥ 22。

```bash
npm install       # 安装依赖
npm run dev       # 本地开发服务器，默认 localhost:4321
npm run build     # 构建生产站点到 ./dist/
npm run preview   # 本地预览构建产物
```

推送到 `main` 分支会触发 [.github/workflows/deploy.yml](.github/workflows/deploy.yml) 自动构建并部署到 GitHub Pages。使用自定义域名时，在仓库 Variables 中设置 `SITE_URL` 与 `BASE_PATH`。

## 📁 项目结构

```
src/
├── content/
│   ├── blog/          # 博客文章（Markdown/MDX）
│   └── summaries/     # 图文摘要（由同步脚本生成）
├── pages/             # 路由：blog/ summaries/ fonts/ works/ about rss.xml
├── data/              # fonts.ts 内置字体清单；works.ts 作品区数据
├── layouts/           # BlogPost / Summary 等布局
├── components/        # UI 组件
├── utils/             # remark-diagrams、rehype-base 等
└── scripts/           # 浏览器端脚本（图表渲染等）
public/
├── posts/<slug>/assets/    # 文章图片
└── summaries/<slug>/       # 图卡 HTML 与素材
scripts/
├── sync-posts.mjs          # 文章同步
├── sync-summaries.mjs      # 图文摘要同步
├── sync-builtin-fonts.mjs  # 内置字体清单
├── posts.config.json       # 文章映射配置
└── summaries.config.json   # 图文摘要映射配置
```

Astro 会把 `src/pages/` 下的 `.astro` / `.md` 文件按文件名暴露为路由。`src/content/` 是内容集合，frontmatter 用 [Zod schema](src/content.config.ts) 做类型校验。

## 📝 文章同步

博客文章从 SelfMedia 各项目的 `母稿.md` 同步：

```bash
npm run sync:posts                       # 增量同步全部母稿
npm run sync:posts -- --dry-run          # 只看计划，不写文件
npm run sync:posts -- --force            # 忽略 sourceHash，强制重写
npm run sync:posts -- --only <slug>      # 只同步一篇
npm run sync:posts -- --no-prune         # 不清理源项目已删除的文章
```

- 源目录默认 `~/SelfMedia`，用 `SELF_MEDIA_ROOT=/path/to/SelfMedia npm run sync:posts` 覆盖
- 固定 slug、特殊源文件（如 `更新总结.md`、`公众号/正文.md`）和分类改名写在 [posts.config.json](scripts/posts.config.json)
- 正文图片复制到 `public/posts/<slug>/assets/`；Obsidian 的 `![[...]]` 嵌入、跨文章链接、callout、本地绝对路径都会转成适合发布的写法
- 没有 `heroImage` 时会自动生成排版封面；分类与标签来自 frontmatter

## 📕 图文摘要（小红书图卡）

`/summaries` 是独立于博客文章的图文栏目，归档 SelfMedia 里带设计稿的小红书内容。图卡把设计稿的 HTML 直接抽出嵌入（`public/summaries/<slug>/NN.html`），所以文字清晰、可随窗口缩放。

```bash
npm run sync:summaries                              # 增量同步（默认只处理带 designs 的项目）
npm run sync:summaries -- --dry-run                 # 只打印将要做的事，不写文件
npm run sync:summaries -- --force                   # 忽略 sourceHash，强制重建
npm run sync:summaries -- --only <slug>             # 只同步一个条目
npm run sync:summaries -- --include-images          # 同时收录只有图片、没有 designs 的项目
npm run sync:summaries -- --no-prune                # 不清理源目录已删除的生成条目
```

- 源目录默认 `~/SelfMedia`，用 `SELF_MEDIA_ROOT` 环境变量覆盖
- 设计集到内容项目的映射、固定 slug 写在 [summaries.config.json](scripts/summaries.config.json)；新增设计稿时在这里补一条 `designProjects` 再跑同步
- 同步生成两类文件：`src/content/summaries/*.md`（标题、配文、话题、卡片列表）和 `public/summaries/<slug>/`（图卡 HTML 与素材）
- 阅读页左侧是图卡滑动预览，右侧是配文；支持方向键、滑动翻页和点击放大

一次性同步文章 + 图文摘要：

```bash
npm run sync:all
```

## 📊 图表（PlantUML / Mermaid）

` ```plantuml `、` ```puml `、` ```uml `、` ```mermaid `、` ```mmd ` 围栏由 [remark-diagrams.mjs](src/utils/remark-diagrams.mjs) 转成占位块，再由 [diagrams.js](src/scripts/diagrams.js) 在浏览器里按需渲染成 SVG；渲染失败时保留源码可读。

- PlantUML 使用 `@plantuml/core` 本地渲染，不经过任何外部服务；引擎文件通过 `?url` 原样输出（minify 会破坏 TeaVM 生成代码），只在页面出现图表时才加载
- Mermaid 使用官方引擎，关闭 HTML label，渲染结果跟随站点明暗主题重新生成
- 图表颜色从 CSS 变量（`--ink`、`--accent`、`--surface` 等）读取，与图卡共用一套色板

## 🔤 字体库（/fonts）

页面以**内置字体**为主：`npm run sync:fonts` 读取本机字体插件，合并默认字体与可下载字体库（91 个选项），按用途分组展示，支持搜索、分类筛选、下载和按需预览。

预览弹窗会显示中文样张（标题、副标题、正文、标点与数字），也可以用「标题 / 金句 / 正文 / 数字」切换示例文案；只有点开预览时才加载对应字形。

内置字体里能对上 ZSFT 同名字体的（当前 32 款，带字重后缀的不做猜测匹配），卡片上会直接给出 `ZSFT CDN` 链接和 `ZSFT #ID` 标记；对应关系在 `npm run sync:fonts` 时按名称与别名匹配，取不到 ZSFT 索引时跳过，不影响生成。

页面末尾提供 **ZSFT 在线字体 CDN** 的接口说明，需要更多字体时可直接按字体 ID 引用：

- 字体索引 `https://fontsapi.zeoseven.com/opendata/all`
- 提供方式 `https://fontsapi.zeoseven.com/opendata/format-map`
- 分片样式 `https://fontsapi.zeoseven.com/{ID}/main/result.css`
- 单文件 `https://fontsapi.zeoseven.com/{ID}/main.woff2`

注意：请求时不要带 Referer。实测带 Referer 的请求会被 CDN 返回 204，去掉后才能取到 CSS 与字形（页面里用 `<meta name="referrer" content="no-referrer">` 或 fetch 的 `referrerPolicy`）。

字体库还会在构建时发布一份机器可读的 `/fonts.json`（[src/pages/fonts.json.ts](src/pages/fonts.json.ts)，`schemaVersion: 1`，包含来源、分类、91 款字体与场景包）。astro-blog-api 的 **MCP 字体服务**读取这个文件，向 Claude Desktop / Claude Code 等客户端提供字体搜索、详情和 CSS 生成工具；GitHub Pages 上的地址形如 `https://someoneoncesaid.github.io/astro-blog/fonts.json`。

## 🧩 作品区（/works）

`/works` 展示自己维护的前端项目，当前收录 [Oncesaid UI](https://someoneoncesaid.github.io/ui/)——一套基于 ui-sdk 的 React 组件包。项目数据集中在 [src/data/works.ts](src/data/works.ts)：

- 新增作品时在 `WORKS` 里补一条：标题、简介、在线地址、源码、技术栈、要点与截图
- 截图放进 `public/works/<slug>/`，数据里的 `src` 写站内绝对路径（页面渲染时会自动补上部署 base）
- 首页的作品展示区与无限画布里的作品卡都读取 `WORKS[0]`；画布中的作品卡占用一个首屏卡位，被替换的文章会自动进入画布滚动加载队列

## 🧞 常用命令

| 命令 | 作用 |
| :--- | :--- |
| `npm install` | 安装依赖 |
| `npm run dev` | 启动本地开发服务器（`localhost:4321`） |
| `npm run build` | 构建生产站点到 `./dist/` |
| `npm run preview` | 本地预览构建产物 |
| `npm run check` | 构建 + 类型检查 + Wrangler dry-run |
| `npm run sync:all` | 同步文章 + 图文摘要 |
| `npm run sync:fonts` | 从本机字体插件重新生成内置字体清单 |
| `npm run sync:posts` | 同步博客文章 |
| `npm run sync:summaries` | 同步图文摘要 |
| `npm run deploy` | 部署到 Cloudflare Workers（需 Cloudflare 环境） |

## 登录与 AI 对话规划

[邮箱登录与数据库技术方案](docs/email-login-and-database-design.md)：Astro 与 React 前端、独立 Hono 后端、Neon PostgreSQL、自研会话，以及 Cloudflare Workers 与 Wrangler 开发部署流程。当前为设计文档，功能尚未实现。

## 📄 License

基于 [Astro Blog Starter](https://github.com/withastro/astro) 模板，主题灵感来自 [Bear Blog](https://github.com/HermanMartinus/bearblog/)。
