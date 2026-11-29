---
title: "MCP 不再只是「工具的插头」：服务器开始自带技能、能跑任务、还会问你"
description: "一句话总结：2026 年 11 月 24 日，Anthropic 把 MCP 从「连接工具」推进到「连接协作伙伴」——服务器可以随工具一起发布技能（Skills over MCP，公测）、后台跑长任务（Tasks，已正式）、中途请用户确认（Elicitation，已正式），文件上传（File Uploads）紧随其后。更值得注意的是一组协议级细节：技能要带…"
pubDate: "2026-11-26"
category: "anthropic"
tags: []
generatedBy: "sync-posts"
sourceHash: "5188378a232c4c0b77a778dbe640324e72f790db"
sourcePath: "anthropic/2026-11-26-MCP servers can now ship skills, run tasks, and more with Cl-09b7e879"
---

> 一句话总结：2026 年 11 月 24 日，Anthropic 把 MCP 从「连接工具」推进到「连接协作伙伴」——服务器可以随工具一起发布技能（Skills over MCP，公测）、后台跑长任务（Tasks，已正式）、中途请用户确认（Elicitation，已正式），文件上传（File Uploads）紧随其后。更值得注意的是一组协议级细节：技能要带 SHA-256 校验和、任务靠一个持久化 ID 扛断线、Elicitation 把密码这类信息挡在客户端之外。这意味着 Claude 与一个 MCP 服务器打交道的方式，正在趋近于它与另一个 Agent 协作的方式。

## 为什么值得写这篇

MCP 发布两年，社区最常遇到的一个尴尬是：连接器装好了，工具列表也都在，可 Claude 每次干活都像「第一次见这家系统」。它知道有哪些函数可以调，却不知道该系统的业务习惯——什么操作要先审批、什么流程要走三步、哪类字段千万不能乱填。

这次更新正是冲着这个痛点来的。四项变化里有三项直接改变「服务器能主动做什么」：Skills 让服务器带知识，Tasks 让它能后台干活，Elicitation 让它能在关键节点停下来问人。

**核心论点**：MCP 的下一步不是「更多工具」，而是「更强的协作语义」。规范层面的三次演进——Skills、Tasks、Elicitation——分别补上了知识、异步、交互三块空白。而且这三项都不是简单的功能开关，各自都带了一套安全和一致性约束。

## 正文

### 一、Skills over MCP：让服务器把「操作手册」一起发出来

工具的名称和描述能告诉 Claude 服务器「有什么能力」，但讲不清「具体场景该怎么处理」。Skills over MCP 让服务器随工具一起发布技能，按需加载，只在需要时占用上下文。

**技能在协议里长什么样。** 一个技能就是一个目录，里面有一个 `SKILL.md` 和若干支撑文件，遵循 [Agent Skills 规范](https://agentskills.io/specification)。服务器要同时声明 `resources` 能力和 `io.modelcontextprotocol/skills` 扩展，并实现两个新方法：`skills/list`（发现）和 `skills/get`（按 URI 取单个技能）。技能正文则复用已有的 `resources/read` 原语取回——扩展只定义了发现和检索，没有发明新的读取通道。

**跟一次真实的读取顺序。** 官方规范以 PDF 处理为例。假设用户要整理一张发票，服务器上有操作说明 `SKILL.md`，还有发票和采购单两份模板。连接建立时，宿主只需要知道技能叫什么、能处理什么、来自哪台服务器。直到这张发票需要处理，才读取说明；任务用到发票模板时，再单独读取它。采购单模板可以始终留在服务器上。[规范中的消息示例](https://github.com/modelcontextprotocol/ext-skills/blob/main/specification/beta/skills.mdx)

| 阶段 | 谁做什么 | 此时拿到了什么 |
| --- | --- | --- |
| 发现 | 客户端从 `server/discover` 确认服务器同时声明 Resources 和 Skills，再发 `skills/list` | 每项都有入口 URI、文件头元数据和资源描述。列表可以分页，单项清单必须完整。 |
| 定位 | 已有条目可以直接使用；手头只有入口 URI 时，客户端向原服务器发 `skills/get` | 即使技能未出现在列表，只要服务器提供它，就必须支持按 URI 查找。未知 URI 返回 `-32602`。 |
| 选用 | 用户明确选择，或模型根据名称和描述提出加载，宿主执行审批策略 | 宿主用“来源服务器＋技能 URI”识别技能。同名技能可以共存。 |
| 读取 | 客户端用 `resources/read` 读取入口，随后按需读取支持文件 | 宿主完成校验后才将说明加载到模型上下文。连接、列出或批准时均不得预取文件。 |

**如果服务器在读取前改了发票模板，会发生什么？** 对有固定清单的技能，清单记录每个文件的 URI、原始字节数和 SHA-256 摘要。宿主只读取清单内的文件，使用前核对大小与摘要，还要逐字段核对入口文件的 YAML 文件头。如果只改模板末尾的换行，摘要也会改变。宿主停止使用该内容，通过 `skills/get` 刷新条目；已保存的批准绑定整组 URI 与摘要，增删或修改任一文件，都要重新征得同意。[完整性校验与授权](https://modelcontextprotocol.io/extensions/skills/overview#integrity-and-verification)

**缓存和动态内容分别怎么算？** `ttlMs` 描述元数据的新鲜期，`cacheScope` 描述共享范围。即使缓存仍然新鲜，使用文件时也要满足完整性要求。对于无法提供稳定摘要的生成内容，服务器可声明 `resources: "dynamic"`。宿主可以拒绝这类技能；若接受，仍须验证文件头，后续生成的任意内容也不能沿用先前批准。摘要能验证收到的字节与声明一致，技能内容是否可信仍由宿主判断。[Skills 扩展规范](https://github.com/modelcontextprotocol/ext-skills/blob/main/specification/beta/skills.mdx)

**目录和大小。** 单文件读取始终走 `resources/read`。只有服务器额外声明 `directoryRead: true`，客户端才可用 `resources/directory/read` 浏览目录。规范建议发布方将单个技能控制在 512 个文件、16 MiB 以内（含入口文件）；宿主必须支持到这一规模，也可以支持更大的技能。[官方概览](https://modelcontextprotocol.io/extensions/skills/overview)

**已落地案例**：Shopify 帮 Claude 走完商家店铺从设计到更新的流程；HubSpot 引导客户完成初始设置；Atlassian 让 Claude 结合组织背景信息提炼洞察；Carta 将根据上传文件拟定股权发行文件并推进发行（即将推出）。

Skills over MCP 目前在 Claude 和 Claude Code 中公测：Pro、Max、Ultra 套餐默认启用，Team 套餐可由管理员开启，Enterprise 即将支持。对应规范 [SEP-2640](https://modelcontextprotocol.io/seps/2640-skills-extension) 已定为 Final；扩展本身处于 Beta 阶段，由 [ext-skills 仓库](https://github.com/modelcontextprotocol/ext-skills) 承载。

![通过 MCP 提供技能（公测）](/posts/2026-11-26-mcp-servers-can-now-ship-skills-run-tasks-and-more-with-cl-09b7e879/assets/569d885d819d.svg)

*服务器向 Claude 提供三类内容：技能（按需加载的领域知识）、工具（可执行的操作）、资源（可获取的上下文）。*

**一个容易漏掉的安全要求**：宿主必须防止同名技能静默互相覆盖，还要给加载内容打上来源服务器标签——跨服务器读取需要一次明确点名双方的单独审批。规范还特别点出：读取某个技能的 `SKILL.md` 作为「支撑内容」，并不会激活它，嵌套技能的激活需要重新征得用户同意。

### 二、Tasks：一个持久化 ID，扛住断线和崩溃

过去 Claude 必须等工具调用完成才能继续，遇到耗时长的调研、批量处理，交互就卡住了。Tasks 让服务器返回一个持久的句柄而不是阻塞等待，客户端可以轮询进度、中途提供输入、断线重连后继续。

**为什么不干脆一直挂着连接等？** 规范给了四条答案，每一条都是真实的工程痛点：

- **不留长连接。** 阻塞会把一条连接占住整个操作期间，而很多客户端和中间传输层几秒之后就会超时。
- **崩溃韧性。** 任务 ID 是持久句柄。客户端断开或重启，用同一个 ID 继续轮询就能接上。
- **进度可见。** 任务携带状态元数据——`working`、`input_required`、`completed`、`failed`、`cancelled`——外加可选的状态消息，`completed`/`failed`/`cancelled` 是终态，到达后不再变化。
- **中途交互。** 任务需要输入时进入 `input_required`，`tasks/get` 的响应里带上 `inputRequests` 映射（里面可以装 elicitations），客户端通过 `tasks/update` 提交回应——**不需要第二条连接，也不需要服务器主动发消息。**

**这是本次更新里最容易被低估的一处设计**：它把「需要人确认」和「跑得久」合并成了同一个状态机。任务跑到一半要人拍板，不需要另起一套确认通道，直接复用 Tasks 的输入轮次。

**创建契约**：客户端在每次请求的 `_meta.io.modelcontextprotocol/clientCapabilities.extensions` 里声明 `io.modelcontextprotocol/tasks`；服务器在自己的 `server/discover` 里声明同样的扩展。服务器返回 `CreateTaskResult`（`resultType: "task"`），内含 `taskId`、初始状态、`ttlMs` 和 `pollIntervalMs`。**关键一条：任务必须在响应发出之前就持久化创建好。** 服务器端还有一条硬约束——绝不要给没有声明支持的客户端返回任务。

**取消是协作式的**：客户端可以随时发 `tasks/cancel`，服务器只承诺确认意图，不保证一定停手，任务仍可能到达非 `cancelled` 的终态。

ZoomInfo 用 Tasks 对企业客户和联系人做深度调研——这类调研过去需要多轮提示才能完成，现在可以被委派出去后台跑完。

**Claude Code 如何接收任务。** 普通工具调用默认等两分钟后可转到客户端后台；服务器托管的 MCP Task 则可以在受理工作时立即返回。按每次请求的客户端能力声明决定能否返回任务。把 `resultType: "task"`、`taskId`、`status`、两个时间戳及 `ttlMs` 直接放在 JSON-RPC 的 result 对象里。任务 ID 需要跨连接可查，最多 128 个可打印 ASCII 字符且不能包含空格。

**如何让用户恢复会话后拿到结果？** Claude Code 收到句柄便调用 `tasks/get`，之后按轮询间隔继续。查询响应的 `resultType` 是 `complete`，具体工作是否完成看 `status`。成功时附工具结果，失败时附错误；需要输入时按 `inputRequests` 的键收取 `tasks/update` 回复。服务端应从创建时刻计算 TTL，把运行时间和结果保留时间都算进去。Claude 建议完成后至少保留一小时，例如预计运行 30 分钟可设置 90 分钟 TTL。[Claude Code 服务端接入指南](https://code.claude.com/docs/en/mcp#mcp-tasks-for-server-authors)

### 三、Elicitation：把「问人」分成两种模式，一种过客户端，一种不过

付费、删除数据这类操作不能由 AI 自作主张。Elicitation 让服务器暂停执行、向用户要信息、再从中断处继续。它的核心设计是**两种模式**，而且这两种模式的安全边界截然不同。

**Form 模式（带内）**：服务器用一份受限 JSON Schema 定义要收的字段，数据会暴露给客户端。为了简化客户端体验，schema 被刻意限制成**扁平对象**——只允许字符串、数字、布尔和枚举，唯一的数组类型是多选枚举；字符串支持 `email`/`uri`/`date`/`date-time` 四种 format。嵌套结构、其它数组一律不支持，这是有意为之的。

**URL 模式（带外）**：服务器给出一个 URL，让用户离开客户端去外部页面完成操作，除 URL 本身外的数据**不暴露给客户端**。这是它存在的理由——

> **服务器必须使用 URL 模式来处理密码、API Key、访问令牌、支付凭证这类敏感信息；form 模式严禁索取这些内容。**

这两条不是建议，是 MUST。它意味着：敏感凭证既不进 LLM 上下文，也不经 MCP 客户端和中间服务器，从源头降低了被客户端日志泄露的风险。

**三种回包动作**，两种模式通用：

| 动作 | 语义 | `content` |
| --- | --- | --- |
| `accept` | 用户明确批准并提交 | form 模式带数据；URL 模式省略 |
| `decline` | 用户明确拒绝 | 通常省略 |
| `cancel` | 用户关窗、点外部、按 Esc，没做选择 | 通常省略 |

服务器必须把这三态分开处理——拒绝可以走「给个替代方案」，取消更适合「以后再提示」。

**跟一次表单往返。** 假设工具要删除示例仓库，服务器先检查客户端声明的 elicitation 模式。空声明对象只代表支持表单。服务器在原调用的返回值 `InputRequiredResult.inputRequests` 里放入一项 `elicitation/create`，用 `message` 解释原因，用 `requestedSchema` 指定必填字符串 `repo`。客户端据此展示并校验输入；用户提交后，客户端重试原调用，在 `inputResponses` 的对应键下带回 `action: "accept"` 与 `content`。服务端还应校验提交值。示例里，字符串类型正确只是第一步，仓库名还须与本次删除目标一致。

**同意打开链接后，工具什么时候继续？** URL 模式的 `accept` 只记录用户同意进行外部交互，响应省略 `content`。客户端重试原调用时，服务器根据回传的 `requestState` 或自行保存的状态检查进度。外部流程仍在进行时，可以再次返回 `InputRequiredResult`；确认完成后才返回最终结果。客户端宜提供手动重试和取消入口。

**第三方授权中有两组凭证。** 例如用户已通过 MCP 客户端连接报表服务器，但生成报表还需要访问第三方账单系统。客户端访问报表服务器使用 MCP 授权；报表服务器访问账单系统时，自己充当 OAuth 客户端。服务器必须核对打开链接的人与请求发起人一致，并负责保存、管理第三方令牌。两组凭证分别用于各自的服务。

**客户端怎样展示外部页面？** 必须先展示完整 URL，取得用户明确同意后才打开；不得提前抓取链接或预览元数据。打开页面所用的浏览环境必须隔离页面内容和用户输入，使 MCP 客户端和模型无法读取。服务器发出的 URL 不得含个人敏感信息，也不能直接赋予受保护资源的访问权限。[Elicitation 规范（2026-07-28）](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation)

三个真实用法：

- **Supabase** 在创建付费项目和执行破坏性 SQL 前，先请用户确认费用；
- **Railway** 在移除服务这类破坏性变更前征询用户；
- **GitHub** 要求用户在智能体删除仓库前输入仓库名称做二次确认。

这套机制的通用价值在于：它把「人审确认」从应用层下沉到协议层，任何兼容客户端都能收到这类请求。

### 四、File Uploads：文件不必穿过上下文窗口

File Uploads 扩展可以把 PDF、电子表格、图片直接传给服务器，文件不经过上下文窗口。这解决了一个长期存在的效率问题——大文件一旦塞进上下文，既贵又挤占推理空间。该功能即将在 Claude 和 Claude Code 中面向 Pro、Max、Ultra 及符合条件的 Team、Enterprise 套餐推出。

**上传分两次调用。** 服务器按本次请求检查 Files 扩展声明的方向。首次调用先核对用户写权限、配额、类型和大小。为每个需要传输的非空文件分配独立暂存目标，把入参中的 `id` 对应到目标的 `fileId`。返回 `upload_required` 和有期限的 `requestState`。全部字节存好后，上传端才返回 2xx；零字节文件无需分配上传目标。

**第二次调用才执行业务。** Claude 原样带回参数和状态。服务端先校验状态的有效期、工具名、参数和用户，再从存储核对文件是否到齐及实际大小。若要求摘要，则校验实际字节的 SHA-256。可能重复产生副作用的工具应原子消费状态，再将已核验文件移出暂存区并执行。失败且没有等到第二次调用时，到期清理暂存数据。

**下载走相反方向。** 例如报表工具生成 CSV，先确认当前调用声明支持 download，在结果的 `_meta` 中提供下载目标，在 `content` 里向用户说明生成了什么。Claude 再从目标读取文件。若客户端无法下载，则说明文件未送达及可用的获取方式；工具必须交付文件才能工作时，返回能力错误 `-32021`。[Claude 连接器文件收发指南](https://claude.com/docs/connectors/building/files?open_in_browser=1)

### 五、背景数字：MCP 已经大到值得重新设计协议

- MCP SDK 月下载量超过 **7 亿次**，Claude 可用的 MCP 连接器超过 **1 万个**；
- 工具搜索按需加载工具定义，多服务器场景下可把工具定义占用的上下文**减少 85% 以上**；
- 最新 MCP 规范采用无状态设计，已在全产品线支持，服务器更易构建、更易在规模化时保持可靠；
- 企业托管授权扩展支持管理员一次性授权，用户自动连接；MCP Apps 扩展把完整界面嵌入 Claude，可侧栏展示或全屏。

### 六、对开发者的直接行动项

这四项能力都属于开放的 MCP 规范或扩展，支持它们的服务器可以与任何兼容客户端配合使用。如果要给现有连接器加支持，从这几个方向入手收益最大：

1. **把「老员工才知道的流程」写成技能**，随服务器一起发布。写的时候记住三条硬约束：固定内容带完整 manifest、frontmatter 的 `name` 必须和父目录名一致、相对引用相对技能根目录解析。
2. **把耗时超过十几秒的操作改成 Tasks**，别让客户端干等。记得任务要在返回 `taskId` 之前持久化，并给 `pollIntervalMs` 留足余量。
3. **在任何会花钱或会删数据的地方加上 Elicitation 确认。** 普通确认字段可用 form；收集密码、令牌或支付凭证必须用 URL 模式。
4. **服务器端记得双向检查能力声明**——客户端没声明 `tasks` 就绝不返回任务，服务器声明 `directoryRead: true` 后，客户端才可调用 `resources/directory/read`。

## 结尾

MCP 前两年的主线是「连接」——把散落在各处的系统和数据接到 AI 面前。这次更新的主线换成了「协作」：连接不只是把工具递过去，还要让对方知道怎么用、什么时候该问人、什么时候可以放手让它跑。

把三节的技术细节并排看，会发现一条一致的思路：**每一项能力都同时补了一条安全约束。** 技能要 digest 校验、授权绑 manifest；任务要持久化 ID、取消是协作式；Elicitation 要把敏感信息挡在客户端之外、还要防钓鱼重放。这不是「规范写得很啰嗦」，而是 MCP 从「工具接口」走向「协作协议」必然要付的成本——协作意味着更多的信任传递，也就意味着更多的边界要划清。

对内容选题而言，这里有两条延伸线可以接着挖：一是「技能随服务器分发」对本地 Skill 维护模式的冲击；二是 Elicitation 把人审确认和凭证隔离推到协议层，对 Agent 安全设计的意义——后者正好呼应「prompt injection 怎么防护、危险操作怎么加确认和人审」这个待写选题，而且规范里那条钓鱼攻击链路本身就够写一篇。

---

## 参考来源

- [Anthropic 官方公告：MCP servers can now ship skills, run tasks, and more with Claude](https://claude.com/resources/articles/skills-over-mcp-tasks-and-more)
- [Skills over MCP 扩展规范总览](https://modelcontextprotocol.io/extensions/skills/overview)
- [MCP Tasks 扩展规范总览](https://modelcontextprotocol.io/extensions/tasks/overview)
- [MCP Elicitation 规范（2026-07-28）](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation)
- [Claude Code MCP 参考文档](https://code.claude.com/docs/en/mcp)
- [ext-skills 仓库（SEP-2640）](https://github.com/modelcontextprotocol/ext-skills) · [ext-tasks 仓库](https://github.com/modelcontextprotocol/ext-tasks)
