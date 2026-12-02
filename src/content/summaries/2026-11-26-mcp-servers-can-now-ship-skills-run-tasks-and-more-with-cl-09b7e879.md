---
title: "Anthropic 博文解析｜Claude 的 MCP 四项更新"
description: "Anthropic 11 月 24 日的博文讲了 Claude 接入 MCP 的四项更新。顺着官方示例和协议文档，看看服务器怎样提供操作指南、委派耗时任务、在关键步骤请人确认，以及收发文件。 ① 技能怎么随连接器发布 服务器公布技能清单，Claude 需要时再读取说明和支持文件。对带固定清单的技能，文件的增删或改动会使…"
pubDate: 2026-11-26
category: "anthropic"
tags: []
hashtags: []
sourceUrl: "https://claude.com/resources/articles/skills-over-mcp-tasks-and-more"
cards:
  - type: html
    src: "/summaries/2026-11-26-mcp-servers-can-now-ship-skills-run-tasks-and-more-with-cl-09b7e879/01.html"
    title: "封面"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-11-26-mcp-servers-can-now-ship-skills-run-tasks-and-more-with-cl-09b7e879/02.html"
    title: "Skills over MCP"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-11-26-mcp-servers-can-now-ship-skills-run-tasks-and-more-with-cl-09b7e879/03.html"
    title: "技能的校验和授权"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-11-26-mcp-servers-can-now-ship-skills-run-tasks-and-more-with-cl-09b7e879/04.html"
    title: "Tasks 的持久 ID"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-11-26-mcp-servers-can-now-ship-skills-run-tasks-and-more-with-cl-09b7e879/05.html"
    title: "任务何时交给服务器？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-11-26-mcp-servers-can-now-ship-skills-run-tasks-and-more-with-cl-09b7e879/06.html"
    title: "Elicitation 两种模式"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-11-26-mcp-servers-can-now-ship-skills-run-tasks-and-more-with-cl-09b7e879/07.html"
    title: "一次表单，往返两次调用"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-11-26-mcp-servers-can-now-ship-skills-run-tasks-and-more-with-cl-09b7e879/08.html"
    title: "用户点了同意，授权完成了吗？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-11-26-mcp-servers-can-now-ship-skills-run-tasks-and-more-with-cl-09b7e879/09.html"
    title: "文件到齐后才执行工具"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-11-26-mcp-servers-can-now-ship-skills-run-tasks-and-more-with-cl-09b7e879/10.html"
    title: "生成的 CSV 怎样交给用户？"
    width: 1080
    height: 1440
generatedBy: "sync-summaries"
sourceHash: "6f29ba52ed17d767"
---

Anthropic 11 月 24 日的博文讲了 Claude 接入 MCP 的四项更新。顺着官方示例和协议文档，看看服务器怎样提供操作指南、委派耗时任务、在关键步骤请人确认，以及收发文件。

① 技能怎么随连接器发布
服务器公布技能清单，Claude 需要时再读取说明和支持文件。对带固定清单的技能，文件的增删或改动会使已有授权失效。

② 后台任务怎么取回结果
服务端先保存任务再返回 taskId，客户端用同一个 ID 查询状态。任务中途需要输入时，也可以通过任务接口提交回应。

③ 为什么确认分表单和链接
普通字段可以在客户端表单里填。涉及密码或令牌时走外部页面，服务器在重试时确认授权是否完成。

④ 文件怎么传给工具
工具先拿到文件元数据，可返回上传目标。文件字节沿独立通道传输，客户端带回 requestState 重试调用。连接器也可提供下载目标。

其他值得留意的变化
- 按博文发布时的口径，Skills 公测，Tasks 和 Elicitation 已正式推出，文件上传即将推出。
- 图卡里的退款和报表流程用于说明协议。产品接入条件以 Claude 开发文档为准。

原文｜Anthropic，MCP servers can now ship skills, run tasks, and more with Claude（2026-11-24）
