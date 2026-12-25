---
title: "DeepSeek Harness v0.3.0-rc.5 更新解读"
description: "对比 RC.4，讲清 pwsh 漏写 description 仍能执行的范围，以及前台命令超时转后台后卡片为何不再误报完成"
pubDate: "2026-12-23"
category: "DeepSeek Harness"
tags: ["DeepSeek Harness", "pwsh", "终端卡片", "v0.3.0-rc.5"]
generatedBy: "sync-posts"
sourceHash: "8d09b86b7013615524e6ae8123c5f644808c89c0"
sourcePath: "DeepSeek Harness/2026-12-23-DeepSeek Harness v0.3.0-rc.5 更新解读-614a6f00"
---

DeepSeek Harness 0.3.0-rc.5 是 2026-12-23 发布的预发布版，比较基线是 0.3.0-rc.4。两次标签之间共有 7 个提交，用户能感知的变化集中在 pwsh 工具与终端卡片：`pwsh` 工具执行时接受省略 `description`；前台 `bash`/`pwsh` 命令超时转入后台后，Web 终端卡片不再把它显示为已完成。其余改动主要是测试、快照、文档与版本号同步。

## ① pwsh 工具：执行时漏写 description 不再被拦

**入口与触发条件。** 这条改动只涉及加载了 `pwsh` 工具的调用组合（典型是 PowerShell 执行器支撑的 Windows 组合）。在 0.3.0-rc.4，`description` 在工具参数 schema 中是必填项，执行前校验也要求它；如果模型或调用方只传 `command`，这次调用会因缺少 `description` 在执行前报参数错误。0.3.0-rc.5 的修复提交 [`a4b3f48`](https://github.com/deepseek-ai/deepseek-harness/commit/a4b3f482842d7e368ad7149c468db9e069be3813) 把 `PwshToolArgs.description` 改为可选，并把执行参数校验改为“提供时才要求非空”。[pwsh 工具源码](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/shell/tool-pwsh/src/index.ts)在返回工具定义时仍单独恢复 `required: ['description', 'command']`，所以模型看到的 schema 没有放宽。

**结果。** 省略 `description` 的调用现在会照常交给执行器并返回输出。提交内新增的快照场景里，一条只含 `{"command":"[Console]::Out.Write('PWSH_OK')"}` 的 pwsh 调用记录到 `PWSH_OK`；[`tests/tools.spec.ts`](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/shell/tool-pwsh/tests/tools.spec.ts) 也验证了只含 `command` 的参数确实到达执行器。快照和测试是仓库素材，本稿没有运行它们。

**限制。** 放宽的只是执行与回放校验，模型看到的参数 schema 没有变：`description` 仍排在 `command` 前并保持必填，工具描述也继续要求模型先写 5–10 词的说明。若显式传入 `description`，它仍必须是非空字符串，`null`、数字和空白会被拒绝；`command` 仍然必填且不能是空白命令。这与 `bash` 工具在 0.3.0-rc.4 已有的兼容行为对齐；没有新增配置项，也不改变沙箱、审批或后台执行规则。

## ② 无说明的 pwsh 调用：Web 卡片照常显示退出状态

**入口与结果。** Web 客户端（`dsh-client-ui-tool`）负责从原始工具调用和结果派生卡片。0.3.0-rc.4 只在 `bash` 省略 `description` 时，依据结果元数据中的绝对 `cwd` 识别一次性调用；0.3.0-rc.5 把同一判定扩展到 `pwsh`。因此无说明的 pwsh 结果只要记录了绝对 `cwd`，仍显示命令、输出和退出码；`run_in_background: true` 且无说明的启动回执，也按后台任务确认展示，不再被当作持久 shell。仓库测试分别用 `C:\work` 下的退出码 3 和退出码 2 用例，核对了退出状态识别以及失败状态、原始输出（见 [`terminal-card-model.ts`](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/client/ui-tool/src/client/tool/models/terminal-card-model.ts) 与 [`ui-tool README.zh.md`](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/client/ui-tool/README.zh.md)）。

**限制。** 没有可用绝对 `cwd` 时仍回退到通用输出，避免为可能是持久 shell 的调用推断单个退出状态。这条变化只影响展示与回放，不改变命令结果、进程状态或沙箱权限。

## ③ 超时转入后台：不再推断为“已完成”

**入口与现象。** 在 Web 客户端查看前台 `bash`/`pwsh` 命令时，如果命令超过超时仍在运行并被转入后台任务，工具会返回目前输出，并在末尾附上 `[still running after <timeoutMs>ms; moved to background job <jobId>]`（标记由工具的 [`render.ts`](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/shell/tool-pwsh/src/render.ts) 生成）。0.3.0-rc.4 的终端卡片只从末尾的 `[exit code: …]` 或 `[killed by signal: …]` 读取退出状态；找不到标记时它默认按退出码 0、调用已结束处理，于是输出明明写着仍在运行，卡片却显示“完成”。

**结果。** 修复提交 [`258e1bd`](https://github.com/deepseek-ai/deepseek-harness/commit/258e1bd9cdfe26fd8b0325ea4d0812ee2c4891c2) 在 [`terminal-card-model.ts`](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/client/ui-tool/src/client/tool/models/terminal-card-model.ts) 增加对上述结尾标记的识别，将其归入“文本无法证明退出状态”的情况。0.3.0-rc.5 中，这类结果改走通用、可展开的输入/输出行：不再渲染终端卡片，不显示退出码或“完成”标签，展开后仍保留原始调用参数与目前输出。[`bash-sample.tsx`](https://github.com/deepseek-ai/deepseek-harness/blob/42235f1263a2e7bd2e07617d27f498dcbb77a261/packages/client/ui-tool/src/client/tool/toolviews/bash-sample.tsx) 的可展开判定也接入了同一检查。

**限制与边界。** 判定只匹配以该标记结尾的前台 bash/pwsh 结果：根调用与 PTC dispatch 子调用、带说明或省略说明都覆盖；标记后还有别的文本时不会触发，主动 `run_in_background` 的启动确认也不走这条路径。转入后台本身在 0.3.0-rc.4 已存在：需要组合中有任务注册表，并开启 `enableRunInBackground` 与 `promoteOnTimeout`（默认都为 `true`）；注册表未挂载、开关关闭或启动登记被拒时，前台命令仍会被执行器的超时终止。转入后台后，可用 `job_output` 继续读取输出、`job_kill` 停止任务。这一变化来自 Web 客户端 `ui-tool` 包，其他前端是否复用同一卡片组件未验证。

## 升级提醒与验证边界

GitHub Release 上的 `dsh-v0.3.0-rc.5` 标记为预发布版（`prerelease=true`），发布时间为 2026-12-23T08:32:45Z。仓库中没有 `docs/upgrade-guide/v0.3.0-rc.5/` 条目，也没有配置迁移或弃用说明，现有配置可继续沿用。截至 2026-12-23 查询时，npm registry 对 `@deepseek-ai/dsh/0.3.0-rc.5` 返回“version not found”，`latest` 与 `next` 标签仍指向 0.3.0-rc.4；之后是否同步尚未验证，安装前请以实际渠道为准。

本稿只做只读分析：没有安装或运行 0.3.0-rc.5，没有执行仓库的单测、快照回放、前端预览测试或 e2e，也没有在 Windows PowerShell 或 Web 界面上实机操作。上述行为来自发布说明、固定提交源码与测试断言的对应核对，均未实测。

## 其他值得留意的变化

- **新快照场景**：`snapshots/session/pwsh-omitted-description/` 新增会话快照（`recording: authored`，profile 为 `headless`，composition 与 platform 均为 `pwsh`），记录无说明的 pwsh 调用；后续 `b9be366` 只把其中 system section 与 0.3.0 对齐，属于测试维护。
- **预览展示与测试夹具**：`packages/experimental/webworker-runtime/tests/vfs-example-fixture.ts` 新增 `preview-pwsh`、`preview-pwsh-failed`、`preview-bash-promoted`、`preview-pwsh-promoted` 四个样本；对应 spec 校验事件与结果。`apps/web/tests/preview-boot.e2e.ts` 则检查无说明 pwsh 的退出码显示，并点击 promoted 的 bash 行核对通用输出、确认没有终端卡片节点。这些是测试与展示夹具，不改变产品运行逻辑。
- **文档同步**：`packages/shell/tool-pwsh/README*.md` 写明“执行接受省略 description、传入时必须非空白”；`packages/client/ui-tool/README*.md` 把“省略 description 时按绝对 cwd 识别一次性命令”从 Bash 扩展到 Bash 或 PowerShell；`webworker-runtime` 的 README/i18n 也随展示样本更新。
- **版本号发布提交**：`70e4c2e` 与合并提交 `42235f1` 涉及 450 个 `package.json` 的版本号一行变更，没有其他运行时逻辑。
