---
title: "重新思考Claude Code最佳实践"
description: "说实话有点感慨。年初用 Claude Code，改个文件、跑条命令基本都得等你点头；年底再看，人家自己就能连跑几个小时。最大的变化好像不在模型，在干活的人站的位置——以前盯着它每一步，现在提前把环境搭好，最后把关就行。Lydia Hallie 把这套转变写成了一篇最佳实践，14 页图卡拆给你看。"
pubDate: 2026-12-19
category: "anthropic"
tags: ["Claude Code", "Anthropic", "AI 编程", "Auto Mode", "Agent", "自动化测试"]
hashtags: []
cards:
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/01.html"
    title: "重新思考 Claude Code 最佳实践：从提示词到环境配置"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/02.html"
    title: "修一个失败的测试，要点几次确认？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/03.html"
    title: "几个会话并行跑，人怎么跟得上？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/04.html"
    title: "不再盯着每一步，谁来接手这四件事？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/05.html"
    title: "CLAUDE.md 里，该留下什么？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/06.html"
    title: "哪些命令可以自动放行？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/07.html"
    title: "哪些事要让 Claude每次都拒绝？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/08.html"
    title: "命令获准执行后，依赖能访问什么？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/09.html"
    title: "怎样把整个会话与本机隔开？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/10.html"
    title: "认证迁移后，用户还登录着吗？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/11.html"
    title: "写好了测试，怎么确保每次都跑？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/12.html"
    title: "每个 PR 都要过同一套检查"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/13.html"
    title: "CI 全绿，还会漏掉什么？"
    width: 1080
    height: 1440
  - type: html
    src: "/summaries/2026-12-19-rethinking-claude-code-best-practices-f153599f/14.html"
    title: "多个会话，交给谁来协调？"
    width: 1080
    height: 1440
generatedBy: "sync-summaries"
sourceHash: "f7f00f5c082c7d6a"
---

说实话有点感慨。年初用 Claude Code，改个文件、跑条命令基本都得等你点头；年底再看，人家自己就能连跑几个小时。最大的变化好像不在模型，在干活的人站的位置——以前盯着它每一步，现在提前把环境搭好，最后把关就行。Lydia Hallie 把这套转变写成了一篇最佳实践，14 页图卡拆给你看。
