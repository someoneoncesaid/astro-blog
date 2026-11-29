# Astro 博客邮箱登录与数据库技术方案

更新日期：2026 年 11 月 27 日。目标项目：`/Users/zhiyuan/Workspace/astro-blog`。

在现有博客中接入邮箱验证码登录，为 React AI 聊天页面提供身份认证。前端采用现有 Astro 博客与 React 组件，后端采用独立 Hono + TypeScript 项目，数据库使用 Drizzle 和 Neon PostgreSQL。Hono 部署到 Cloudflare Workers，通过 Wrangler 开发和部署。会话由项目创建、验证和撤销，浏览器使用 HttpOnly Cookie 携带随机凭证，数据库仅保存凭证摘要。

本方案采用独立 Hono 后端及项目自有认证模块。为让验证码消费、用户创建和会话写入具备明确的事务边界，首版验证码也由轻量认证模块处理，不同时启用 Better Auth 或 Astro.session。代码为设计骨架，尚未修改博客代码或执行数据库迁移。

## 1 首版范围

支持邮箱验证码免密码登录、首次验证创建用户、查看当前用户、固定期限会话、退出和页面保护。博客文章保持公开，登录后可使用个人 AI 对话；聊天记录按用户隔离。

邮箱验证属于单因素认证，不描述为双因素认证。首版不做密码、JWT、刷新 token、自动续期、多设备管理、跨站共享登录、邮箱修改或多租户。此前工作台的团队与成员方案不作为本次博客功能的前置条件。

技术成本集中在验证码防滥用、Cookie、事务与并发测试。自研认证不意味着自制加密算法：随机数、SHA-256、HMAC 均调用 Web Crypto，Cookie 解析与 SQL 使用成熟库或框架能力。

## 2 架构与项目改动

```text
浏览器访问 https://blog.example.com
  ├── /*       → Astro 博客与 React 组件
  └── /api/*   → 独立 Hono 后端 Worker
                    ├── email-login：验证码签发与消费
                    ├── session：创建、查验、撤销
                    ├── CSRF、限流与权限
                    ├── Neon PostgreSQL / Drizzle
                    └── HTTPS 邮件服务与后续模型 API
```

两个项目独立开发、构建和部署，对浏览器统一为同一 origin。Hono 是后端框架，Cloudflare Workers 是运行平台，Wrangler 是连接本地开发与云端部署的工具。它们都不能代替数据库，也不自动提供业务登录。

首版登录不依赖 Redis、BullMQ、DSH 或常驻任务 Worker。当前计划中的平台 Worker 是接收 HTTP 请求的运行实例，不能与后台队列 Worker 混淆。

### 2.1 技术栈与现有项目

| 层 | 方案 | 职责 |
| --- | --- | --- |
| 前端 | Astro + React + TypeScript | 博客、登录表单、用户菜单、聊天界面 |
| 后端 | Hono + TypeScript | 路由、中间件、认证、聊天 API |
| 数据库 | Neon PostgreSQL + Drizzle | 用户、验证码、会话、限流与业务数据 |
| 部署 | Cloudflare Workers | 前端资源与后端运行环境 |
| 开发发布 | Wrangler | 本地模拟、类型生成、secret 和发布 |

前次检查的博客版本为 Astro 5.16.9、Cloudflare 适配器 12.6.12、Wrangler 4.136.1；已有 nodejs_compat。当前 main 流水线使用 DEPLOY_TARGET=gh-pages 发布纯静态版本，实施前检查其是否变化。

本方案不再向 Astro 中添加认证 API。博客可以保持静态页面，React 在运行时请求 Hono。推荐最终将前端也发布到 Cloudflare，并配置统一域名；若保留 GitHub Pages 作为源站，需有自己的域名并通过 Cloudflare 代理及路由接入。默认 github.io 地址不具备自己的 Cloudflare zone，不能直接套用同源路由方案。

Hono 可以直接作为 Cloudflare Worker 的请求入口，不需要常驻 Node.js 服务或自行启动 listen。[Hono Workers 指南](https://hono.dev/docs/getting-started/cloudflare-workers)

### 2.2 路由归属

| 路由 | 归属与行为 |
| --- | --- |
| `/`、`/blog/*`、`/summaries/*`、`/about` | Astro 公开静态内容 |
| `/login` | Astro 页面承载 React 登录表单 |
| `/account`、`/chat` | 首版为公开页面壳，React 检查登录，私有数据由 Hono API 授权后返回 |
| `/api/auth/email/send` | Hono 发送验证码 |
| `/api/auth/email/verify` | Hono 验证并创建会话 |
| `/api/auth/session` | Hono 返回当前用户和 CSRF token |
| `/api/auth/logout` | Hono 撤销当前会话 |
| `/api/chat` | Hono 独立检查身份、数据归属和额度 |
| `/api/health` | Hono 最小健康响应，不暴露配置和连接信息 |

公开页面壳不包含聊天历史、邮箱等私有数据；前端跳转不构成权限边界。如果以后要求页面 HTML 本身也登录后可见，需要给前端增加服务端会话检查和安全的后端调用，作为单独扩展实现。

### 2.3 两个项目的建议目录

保留现有 astro-blog，独立后端暂名 astro-blog-api。以下是拟建结构，不代表已经初始化或移动文件。

```text
astro-blog/
  src/components/auth/LoginForm.tsx
  src/components/auth/UserMenu.tsx
  src/lib/auth-client.ts
  src/pages/login.astro
  src/pages/account.astro
  src/pages/chat.astro
  astro.config.mjs                  本地 /api 代理
  wrangler.json                    前端部署配置

astro-blog-api/
  src/index.ts                     Hono 路由注册与导出
  src/routes/auth.ts
  src/routes/chat.ts
  src/middleware/require-user.ts
  src/middleware/request-policy.ts
  src/lib/db.ts
  src/lib/auth/email-login.ts
  src/lib/auth/session.ts
  src/lib/auth/crypto.ts
  src/lib/auth/csrf.ts
  src/lib/auth/rate-limit.ts
  src/lib/auth/mail.ts
  src/db/schema/auth.ts
  src/db/schema/chat.ts
  drizzle/
  drizzle.config.ts
  wrangler.jsonc                   后端入口、bindings 与环境
  .dev.vars.example                仅占位符
  package.json
```

前端不连接数据库，不保存邮件和模型密钥，也不包含另一套会话校验。认证功能只在 Hono 后端实现。客户端仅共享必要的接口类型，不导入后端模块。

## 3 登录过程与默认策略

```mermaid
sequenceDiagram
  actor U as 用户
  participant R as React
  participant A as Hono API
  participant D as PostgreSQL
  participant M as 邮件服务
  U->>R: 输入邮箱
  R->>A: POST email/send
  A->>D: 原子限流与创建挑战
  A->>M: 请求发送验证码
  A-->>R: challengeId 与重发等待时间
  M-->>U: 验证码邮件
  U->>R: 输入验证码
  R->>A: POST email/verify
  A->>D: 事务内消费挑战并创建会话
  A-->>R: Set-Cookie 与最小用户信息
  R->>A: GET auth/session
  A->>D: 按 token 摘要查会话及用户
  A-->>R: 用户、到期时间与 CSRF token
```

| 项目 | 首版默认值 |
| --- | --- |
| OTP | 6 位数字，5 分钟有效，最多 5 次错误尝试 |
| 重发 | 同邮箱至少间隔 60 秒，新码使旧码失效 |
| 发送额度 | 同邮箱每小时 5 次，同 IP 每小时 20 次，另设全局日额度 |
| 验证额度 | 同邮箱每小时最多 20 次失败；另设 IP 请求上限 |
| 会话 token | 32 字节安全随机数，base64url 编码 |
| 会话有效期 | 从创建起固定 7 天，不自动续期 |
| 私有响应 | Cache-Control: private, no-store |

这些是项目建议值，可通过服务端配置调整。倒计时仅改善界面，过期、冷却和限流由服务端执行。

## 4 数据库设计

### 4.1 用户与挑战

| 表 | 主要字段与约束 |
| --- | --- |
| users | id UUID 主键、email、email_normalized UNIQUE、email_verified_at、status、created_at、updated_at |
| login_challenges | id UUID 主键、email_normalized、purpose、code_mac、key_version、expires_at、failed_attempts、consumed_at、invalidated_at、delivery_status、created_at |
| auth_email_state | email_key 主键、current_challenge_id、next_send_at；作为同邮箱锁定与冷却状态 |
| auth_rate_limits | scope、key_hash、window_start、count；前三者联合主键 |

users 只在验证成功的事务内创建。status 使用 active / disabled 等固定值，验证邮箱不能解除停用。邮箱规范化策略：trim、域名规范化，账号标识首版按大小写不敏感处理；不删除加号后缀或 Gmail 点号。所有入口使用同一个 normalizeEmail 函数。

purpose 首版仅允许 login。验证码使用安全随机源均匀生成；生成整数后补齐前导零，不能使用 Math.random 或直接取模造成明显分布偏差。

code_mac = HMAC-SHA-256(OTP_HMAC_SECRET, version + purpose + challengeId + email_normalized + code)，字段使用确定编码或长度前缀，避免拼接歧义。数据库不保存原始 OTP；短数字码不使用可离线穷举的单纯无密钥 SHA-256。key_version 支持短期保留旧密钥直至挑战到期，或轮换时明确作废未消费挑战。

### 4.2 会话表

下面是可作为迁移起点的 SQL；users 定义应先完成，最终仍通过 Drizzle schema 生成受版本控制的迁移。

```sql
CREATE TABLE sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id),
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CHECK (expires_at > created_at)
);

CREATE INDEX sessions_user_created_idx
  ON sessions (user_id, created_at DESC);
CREATE INDEX sessions_expires_idx
  ON sessions (expires_at);
```

浏览器持有原始 token，数据库持有 SHA-256 摘要。token 有足够随机熵，摘要用于降低数据库泄漏后凭证直接重放的风险，无需采用密码哈希算法。原始 token 不能进入数据库、日志、响应 JSON、URL 或 localStorage。

每次验证成功创建新 token，不接受调用方提供的旧 token 作为新会话，避免会话固定。首版允许多设备分别登录；退出仅撤销当前会话。

### 4.3 时间与索引

时间使用 timestamptz，存储与运算统一 UTC。挑战索引建议 `(email_normalized, created_at DESC)` 和 `(expires_at)`；状态表按 email_key 唯一定位；限流表以作用域、键摘要与时间窗联合定位。邮箱失败计数独立于 challenge，重发不会重置它。

同邮箱状态行需要覆盖发送与验证两个入口的锁顺序，统一先锁 auth_email_state，再锁 login_challenges，避免重发与消费竞争和相反锁顺序导致死锁。

### 4.4 后续聊天数据

conversation 包含 id、user_id、title、created_at、updated_at、deleted_at；message 包含 id、conversation_id、role、content、status、client_request_id、created_at。user_id 外键指向 users.id。

查询、写入、删除与导出均通过当前会话 user.id 检查会话归属，不信任请求中的 userId。conversation 索引 `(user_id, updated_at, id)`，message 索引 `(conversation_id, created_at, id)`；客户端消息请求标识用于受约束的幂等提交。

## 5 验证码签发与原子消费

### 5.1 发送流程

1. 检查 Origin、请求方法、JSON 类型与自定义请求头，校验邮箱、请求体大小和 IP 限流。
2. 开始短事务；按邮箱创建或锁定 auth_email_state，检查冷却和邮箱/全局发送额度。
3. 将旧挑战标记 invalidated，插入新的挑战和 code_mac，更新 current_challenge_id 与 next_send_at，提交事务。
4. 在事务外以短超时调用邮件服务；数据库事务不等待外部网络。
5. 更新当前 challenge 的 delivery_status。失败时条件更新该 challenge 为不可用，不能误伤稍后新发的挑战；供应商超时可能已发送邮件，保留冷却和额度消耗。
6. 返回 challengeId、有效期和重发等待时间，不返回验证码或用户是否存在。

发送中发生进程崩溃时，客户端可能收不到 challengeId；允许冷却后重新发送。首版不保证恰好一次投递。供应商支持幂等键时绑定 challengeId，避免网络重试造成重复邮件。

### 5.2 验证流程

输入只需 challengeId 与 code，邮箱从挑战记录读取。先根据挑战定位邮箱，再按统一顺序在事务中锁定邮箱状态和挑战，并再次校验记录未变化。

事务内检查 current_challenge_id、purpose、到期时间、consumed_at、invalidated_at、尝试次数与邮箱累计验证额度。使用固定长度比较方式校验 MAC。

验证码错误时增加 challenge.failed_attempts 和邮箱级失败计数；到达上限标记失效。**错误分支必须提交计数后再返回失败，不能抛异常让计数回滚。** 已过期或无效挑战返回统一错误，并按 IP/请求级限流处理。

验证成功时，在同一事务内：

1. 标记挑战 consumed。
2. 根据 email_normalized 查找或创建用户，邮箱唯一约束处理并发，检查用户仍为 active。
3. 创建全新会话，保存 token_hash 与固定 expires_at。
4. 提交事务后，才写 Set-Cookie 返回成功。

数据库失败使消费和会话写入一起回滚；两个并发验证中，后到者发现 consumed，只能有一个成功。响应丢失时验证码已被消费，不自动再次创建会话；用户重新获取验证码登录。

## 6 自研会话生命周期

### 6.1 创建

```ts
// Web Crypto 工具示例；base64url 编码函数另行实现并测试
const raw = crypto.getRandomValues(new Uint8Array(32));
const token = encodeBase64Url(raw);
const digest = await crypto.subtle.digest(
  "SHA-256",
  new TextEncoder().encode(token),
);
const tokenHash = encodeHex(new Uint8Array(digest));
```

随机 token 一次生成；code、token 与会话 ID 不是同一个概念。SHA-256 摘要不需要额外盐，因为输入为高熵随机凭证。crypto 工具使用明确的字符编码并覆盖格式测试。

### 6.2 Cookie

生产环境示意：

```http
Set-Cookie: __Host-session=<token>; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800
Cache-Control: private, no-store
```

不设置 Domain。Cookie 只通过 Cookie 头接受，接口不兼容 URL 参数或 JSON sessionToken。数据库有效期为最终依据，Cookie 过期时间不能替代服务端校验。

本地 HTTP 使用独立名称 blog_session_dev 和单独配置；不要把放宽 Secure 的开发选项带入生产。生产浏览器与 API 同源，避免跨域凭据配置。

### 6.3 校验

1. 从 Cookie 读取凭证，检查预期格式与长度，拒绝重复或歧义的同名 Cookie。
2. 计算 token_hash，以参数化查询关联 sessions 和 users。
3. 要求 revoked_at IS NULL、expires_at > now()、users.status = active、email_verified_at 非空。
4. 返回只包含 user、session.id 和 expires_at 的服务端上下文；不返回原始 token 或摘要。

每个受保护请求重新校验数据库，不跨请求缓存鉴权结果。一个请求内部可以复用已验证上下文，避免页面和接口工具重复查询。数据库不可用返回 503，不伪装成未登录，不放行私有数据。

随机凭证、服务端到期与 Cookie 属性的依据见 [OWASP 会话管理](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)。

### 6.4 退出与撤销

POST logout 验证来源和 CSRF 后，先提交 revoked_at 更新，再发送清除 Cookie。清除时使用与写入相同的名称、Path 与作用域，Max-Age=0。数据库撤销失败返回可重试错误，不声称退出完成。

重复退出安全：无有效会话时仍校验可信来源和 JSON 自定义头，清除 Cookie 并返回 204。已撤销凭证不能再次授权。停用用户通过每次查询状态使后续请求失权；必要时同时批量撤销该用户的 sessions。

退出只影响之后的授权检查，不自动中止已经开始的流式生成。后续聊天功能需要单独的取消操作，敏感写操作可在提交前再次确认授权。

### 6.5 到期与续期

首版固定 7 天到期，不更新 expires_at，不发 refresh token，不把每次会话查询变成写操作。到期后重新验证邮箱登录。

后续如增加空闲到期、自动续期或凭证轮换，需要额外处理并发请求和旧凭证宽限，不在第一版隐式加入。

## 7 接口与 CSRF 防护

### 7.1 请求契约

| 接口 | 输入 | 输出 |
| --- | --- | --- |
| POST /api/auth/email/send | email | 200：challengeId、expiresInSeconds、retryAfterSeconds |
| POST /api/auth/email/verify | challengeId、code | 200：最小 user、expiresAt，并 Set-Cookie |
| GET /api/auth/session | Cookie | 200：user、expiresAt、csrfToken；未登录 401 |
| POST /api/auth/logout | Cookie、X-CSRF-Token | 204：撤销并清除 Cookie |

格式错误返回 400，验证码无效统一返回 400，未登录 401，无权限 403，限流 429 并带 Retry-After，依赖服务不可用 503。请求已受理不代表邮件已送达；已注册和未注册邮箱使用相同发送逻辑和反馈。

成功 session 响应示例：

```json
{
  "user": {
    "id": "用户 UUID",
    "email": "reader@example.com",
    "emailVerified": true
  },
  "expiresAt": "2026-12-04T04:00:00Z",
  "csrfToken": "会话绑定的 CSRF 值，不是登录凭证"
}
```

### 7.2 登录前防护

首版浏览器写请求要求：Origin 与服务端配置 APP_ORIGIN 完全匹配、Content-Type 为 application/json、自定义头 X-App-Request: 1。缺少或为 null 的 Origin 拒绝，不从用户提供的 Host 推断可信 origin。禁用跨域凭据访问，不返回宽泛 CORS 许可。

这套组合覆盖发送、验证等尚无会话的入口，降低登录 CSRF 与跨站表单请求风险。只有客户端请求头而没有严格 CORS/Origin 策略不够；脚本和机器人仍可以构造 HTTP 请求，限流独立实施。

### 7.3 登录后防护

会话接口在成功授权后返回 csrfToken，计算方式为 HMAC-SHA-256(CSRF_HMAC_SECRET, version + session.id)，使用明确编码。用户切换或重新登录时 session.id 变化，旧 CSRF 值不可复用。

React 把它保存在内存，所有写请求携带 X-CSRF-Token；服务端先验证会话，再计算并比较预期值，并继续检查 Origin、JSON 与自定义头。读取 session 的响应必须禁止缓存，不在 URL、日志或 HTML 公共缓存中泄漏该值。CSRF 值不能独立充当认证凭证。

读接口不得产生登录、退出、删记录等副作用；SameSite 是附加防护，不代替写接口检查。参考 [OWASP CSRF 防护](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)。

## 8 Hono 与数据库实现组织

### 8.1 入口与运行时配置

Hono 在 src/index.ts 创建应用，导出 app，由 Workers 调用其 fetch 入口。配置和 secret 通过 c.env 获取，不再使用 Astro.locals.runtime.env 或 Astro APIRoute。

```ts
// src/index.ts：路由结构示例
import { Hono } from "hono";
import { authRoutes } from "./routes/auth";

export type Bindings = {
  APP_ORIGIN: string;
  DATABASE_URL: string;
  OTP_HMAC_SECRET: string;
  CSRF_HMAC_SECRET: string;
  AUTH_RATE_HMAC_SECRET: string;
  MAIL_API_KEY: string;
  MAIL_FROM: string;
  MAIL_MODE: string;
};

const app = new Hono<{ Bindings: Bindings }>();
app.get("/api/health", (c) => c.json({ ok: true }));
app.route("/api/auth", authRoutes);
// 后续在此注册 /api/chat，并明确挂载身份与 CSRF 中间件
export default app;
```

Bindings 是设计示例。实现时以 Wrangler 生成的环境类型为基础，补充应用上下文变量；所有路由共享同一类型定义，避免手工维护不同的 env 形状。

### 8.2 请求级数据库作用域

建议使用 Neon serverless driver 的 WebSocket Pool 与 Drizzle neon-serverless，支持交互式事务。请求内创建数据库作用域，用完释放，不跨请求共享 socket、事务或已授权用户上下文。[Neon Workers 指南](https://neon.com/docs/guides/cloudflare-workers)、[Drizzle Neon 指南](https://orm.drizzle.team/docs/connect-neon)

以下是应用级控制流程，createRequestScope、verifyEmailAndCreateSession、applySessionCookie 等需要自行实现；这不是复制后即可运行的完整模块。

```ts
// src/routes/auth.ts：验证路由核心示意
import { Hono } from "hono";
import type { Bindings } from "../index";

export const authRoutes = new Hono<{ Bindings: Bindings }>();

authRoutes.post("/email/verify", async (c) => {
  assertLoginRequest(c.req.raw, c.env.APP_ORIGIN);
  const input = parseVerifyInput(await c.req.json());
  const scope = createRequestScope(c.env);
  try {
    const result = await verifyEmailAndCreateSession(scope, input);
    // 事务提交后才写 Cookie，原始 token 不进入 JSON
    applySessionCookie(c, result.token, result.expiresAt);
    c.header("Cache-Control", "private, no-store");
    return c.json({ user: result.user, expiresAt: result.expiresAt });
  } finally {
    await scope.close();
  }
});
```

通过统一错误处理映射输入错误、限流、依赖故障与数据库错误。Cookie 可使用 Hono 的 cookie helper 序列化，属性仍按第 6 节配置。关闭失败单独脱敏记录，不覆盖已提交的登录结果。流式聊天的连接生命周期需要单独安排，不能直接在返回流的同时关闭仍被读取的数据库连接。

登录成功后可在同一事务内撤销当前浏览器的旧会话，避免切换账号遗留会话；新验证失败不影响旧登录。前端同时清理旧用户数据与 CSRF 值。

### 8.3 权限与迁移

require-user 中间件从数据库校验会话，把最小用户与会话上下文写入 Hono c.set，再由路由使用 c.get 读取。只有一个请求内复用授权结果。/api/chat 等私有接口明确注册中间件，GET session 单独处理 401，发送与验证码验证不要求已登录。

项目自行维护 Drizzle schema，通过固定版本的 drizzle-kit generate 生成 SQL，再用 drizzle-kit migrate 应用。先测试空数据库迁移，再在部署前执行生产迁移，不在请求中自动建表。迁移账号与运行账号分离，开发、预览、生产数据库独立。

本地普通 PostgreSQL 使用兼容 Node 驱动配置，不能假设 Neon WS 驱动直接连接 localhost Postgres。初期可直接连接 Neon 开发分支，让 Wrangler 本地运行时验证与生产一致的驱动路径。

## 9 前端与邮件体验

React 登录页分邮箱和验证码两个步骤，调用自有 fetch 客户端，credentials 使用同源默认行为。开发时由 Astro 的 Vite server.proxy 将 /api 转发到本地 Hono，前端不硬编码 workers.dev 地址。发送成功把 challengeId 留在当前页面内存，修改邮箱清空挑战和验证码；验证码与会话凭证不进入 localStorage。

GET session 获取用户与 CSRF 值，401 显示登录入口；网络故障显示“暂时无法确认登录状态”，不要当作退出。登录成功后刷新 session，上报当前用户状态，再进入白名单站内 returnTo。退出成功后清除用户、聊天列表和 CSRF 内存状态。

邮件通过 HTTPS 事务邮件服务发送，生产完成域名验证，本地使用收件箱模拟器。测试从收件箱读取验证码，不增加生产“读取验证码”接口。发信失败、超时、延迟到达都给出可恢复提示。

## 10 环境变量与部署

| 配置 | 用途 | 保存方式 |
| --- | --- | --- |
| APP_ORIGIN | 当前站点完整可信 origin | 环境配置 |
| DATABASE_URL | 运行账号数据库连接 | secret |
| OTP_HMAC_SECRET | 验证码 MAC 密钥 | secret |
| CSRF_HMAC_SECRET | CSRF 值签发密钥 | secret |
| AUTH_RATE_HMAC_SECRET | 邮箱与 IP 限流键摘要 | secret |
| MAIL_API_KEY | 邮件服务密钥 | secret |
| MAIL_FROM、MAIL_MODE | 发件地址与开发/生产适配器 | 环境配置 |
| MIGRATION_DATABASE_URL | 迁移账号连接 | 本地或 CI secret，不部署给 Worker |

移除旧方案的 BETTER_AUTH_SECRET 和认证库初始化配置。会话 token 摘要本身不需要签名密钥，登录凭证有效性通过数据库判断。

后端在自己的项目根目录使用 .dev.vars，生产通过 Wrangler secret 写入；secret 不使用 PUBLIC_ 前缀，不提交到仓库。Hono 使用 c.env 读取配置，新增 bindings 后重新生成类型。前端与后端的 Wrangler 配置及 secret 独立，数据库和邮件密钥只配置到后端。

部署顺序：锁定依赖 → 应用数据库迁移 → 配置后端邮件域名和 secret → 后端检查与 dry-run → 部署 Hono → 部署前端并配置同源路由 → 验证 Cookie 与真实邮件。开发与生产 Cookie 名称、origin、数据库与密钥分开配置。

日志只记录 requestId、错误类别和脱敏标识，不记录 Cookie、验证码、原始 token、token_hash、MAC、CSRF 值或完整数据库 URL。先明确敏感字段处理再启用请求体采集。

### 10.1 Wrangler 的作用

Wrangler 是 Cloudflare 官方命令行工具。Hono 定义接口逻辑，Workers 执行接口，Wrangler 负责本地运行、构建发布、环境类型与密钥管理。推荐安装在后端 devDependencies 并锁定版本，通过 npm scripts 使用。[Wrangler 命令文档](https://developers.cloudflare.com/workers/wrangler/commands/)

后端 package.json 的脚本示例：

```json
{
  "scripts": {
    "dev": "wrangler dev --port 8787",
    "typegen": "wrangler types",
    "typecheck": "tsc --noEmit",
    "deploy:check": "wrangler deploy --dry-run",
    "deploy": "wrangler deploy"
  }
}
```

Hono 直接导出 app，Wrangler 打包 TypeScript 并部署。dry-run 检查构建与发布产物，不代表认证逻辑、数据库权限或路由配置已通过运行验证。

### 10.2 后端 Wrangler 配置

下面仅为生产配置结构示例；域名、zone、发件地址和兼容性日期必须按自己的环境设置。compatibility_date 首版可沿用现有项目基线，驱动需要的兼容能力通过预览验证后再升级。

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "astro-blog-api",
  "main": "src/index.ts",
  "compatibility_date": "2025-10-08",
  "compatibility_flags": ["nodejs_compat"],
  "vars": {
    "APP_ORIGIN": "https://blog.example.com",
    "MAIL_MODE": "provider",
    "MAIL_FROM": "Blog <login@example.com>"
  },
  "routes": [
    {
      "pattern": "blog.example.com/api/*",
      "zone_name": "example.com"
    }
  ]
}
```

APP_ORIGIN 是浏览器看到的博客地址，不是独立后端的 workers.dev 地址。vars 里不保存 DATABASE_URL 或任何密钥。多环境部署时每个环境分别核对 routes、vars、secret 和数据库，不能把预览入口指向生产数据。

### 10.3 同源路由与本地代理

前端使用 blog.example.com 的 Custom Domain 承载页面，后端 Worker 使用同域名更具体的 /api/* Route 接管 API。该组合需要自己控制的 Cloudflare zone，以及正确的域名和 DNS 配置；Cloudflare 文档说明 Route 可优先于同主机上的 Custom Domain。[路由文档](https://developers.cloudflare.com/workers/configuration/routing/routes/)

两个项目独立发布不会自动配置这条链路。上线验证 API 响应来自 Hono，未知 /api 路由返回 API 404 而不是前端 HTML；明确裸 /api 的 404 或跳转策略。首版不依赖跨站 Cookie，也不通过 URL 携带 token。

本地浏览器访问 Astro 的 localhost:4321，Astro 的 Vite dev server 将 /api 代理到 Hono 的 localhost:8787。后端 .dev.vars 的 APP_ORIGIN 设置为 http://localhost:4321，保留原始 Origin 用于校验；浏览器仍按 4321 origin 接收 Cookie。前端构建预览需要另配代理或测试域名，Vite 开发代理不会自动进入生产产物。

### 10.4 操作顺序

下面命令在拟建后端目录执行，只是操作说明，未实际登录、配置密钥或发布。

```bash
# 首次在本机授权 Cloudflare
npx wrangler login

# 生成环境类型并运行后端；前端在另一个终端启动
npm run typegen
npm run dev

# 发布前检查
npm run typecheck
npm run deploy:check

# 生产密钥以交互方式输入，不把值写进命令或仓库
npx wrangler secret put DATABASE_URL
npx wrangler secret put OTP_HMAC_SECRET
npx wrangler secret put CSRF_HMAC_SECRET
npx wrangler secret put AUTH_RATE_HMAC_SECRET
npx wrangler secret put MAIL_API_KEY

# 数据库迁移和路由配置准备完成后再发布
npm run deploy
```

本地依赖已安装并固定 Wrangler 版本时，npx 使用该本地版本。开发 .dev.vars 使用测试数据库及测试邮件配置，加入 .gitignore；生产值通过 secret 管理，不复制到前端项目。发布后检查同源 health、验证码、session、退出和 Cookie 属性，部署成功本身不等于登录功能验收成功。

## 11 维护成本与失败处理

低访问量博客的会话主要消耗数据库存储与每次授权查询，不需要额外 Redis。固定期限、没有 last_seen 写入和自动续期，可减少读写。免费额度是否足够取决于请求量和数据库活跃时间，不保证完整服务零成本。

每日清理到期挑战、失效会话和过期限流窗口，设置分批删除与保留期；清理延迟不影响授权，读取时始终检查过期与撤销。日常维护任务可后续加入定时触发，不影响登录首版设计。

上线前导出数据库并验证恢复。数据库备份包含可被离线分析的认证数据，访问受限；恢复旧备份可能使撤销记录回退，应在恢复服务前删除或统一撤销所有历史 sessions，强制重新登录。OTP 与 CSRF 密钥变化同样需要明确失效策略。

并发投递、网络中断或进程崩溃不应误报成功。邮件失败保留限流消耗；验证事务失败允许重试；成功提交后响应丢失要求重新登录。会话数据库不可用停止授权，返回 503。

## 12 测试与实施路线

### 12.1 必须验证的行为

| 场景 | 预期 |
| --- | --- |
| 首次登录与再次登录 | 同规范化邮箱只产生一个用户，验证成功才建身份 |
| 验证码失败 | 次数持久化，到达上限失效，重发不清空邮箱累计次数 |
| 新码与旧码竞争 | 统一锁顺序，只有当前有效挑战可消费 |
| 两个并发正确验证 | 只创建一个成功登录会话 |
| 验证事务中断 | 挑战消费与会话写入一起回滚 |
| 未登录或 token 格式错误 | 401，不调用模型，不读取私有数据 |
| Cookie 被伪造 | 摘要无匹配记录，拒绝访问 |
| 固定 7 天到期 | 拒绝访问，读取不会延长有效期 |
| 退出与重复退出 | 当前会话撤销、Cookie 清除，旧凭证不能再次授权 |
| 数据库不可用 | 503，不误报退出成功或清空登录状态 |
| 恢复旧备份 | 历史会话先统一失效再开放服务 |
| Origin/CSRF 错误 | 拒绝写操作；跨站表单不能触发登录或退出 |
| A 用户访问 B 用户会话 | 404，不泄漏内容或存在性 |
| Worker 重启或换实例 | 会话、冷却与限流仍由数据库判断 |
| 公开页面与私有缓存 | 文章照常静态访问，私有响应无共享缓存 |

测试使用真实 PostgreSQL、测试收件箱、可控时间与并发请求；另外通过 Wrangler 预览验证 Cookie 与 runtime 行为。没有必要仅为了密码学原语重写其算法测试，但应测试编码、输入绑定和失效分支。

### 12.2 实施顺序

1. 定义 Drizzle 用户、挑战、会话和限流表，应用开发迁移。
2. 实现随机数、摘要、MAC、Cookie 和 Origin/CSRF 工具。
3. 完成发送与验证事务，接本地收件箱和 React 登录表单。
4. 完成 Hono session、logout、require-user 与 React 登录状态处理。
5. 完成并发、重放、退出、到期、依赖故障测试。
6. 分别部署 Astro 前端与 Hono 后端，配置同源路由、生产邮件与数据库权限并验收。
7. 再增加个人聊天历史、生成额度和只读博客工具。

第一个可交付结果：真实邮箱验证码登录后，刷新能读取同一用户，退出后旧 Cookie 失效；未登录无法访问聊天 API。后续需要 OAuth、多因素认证或复杂账号恢复时，再评估扩展自有模块还是迁移成熟认证服务。
