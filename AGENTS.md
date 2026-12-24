# agent-autoloop 协作约定（Codex / Claude 必读）

Agent 自动化中台：收事件、按规则派给 Agent、在通道里问人、记下每一步。这是常浩自己的项目，自己深度开发、自己使用；代码源自 KKKKhazix/agent-autoloop（见 [NOTICE](NOTICE)），2026-11-20 起不再与上游同步。进入顺序：本文件 → [CURRENT.md](CURRENT.md)（当前状态与唯一下一步）。设计以 [docs/protocol.md](docs/protocol.md) 和[架构图](docs/architecture.svg)为准。所有面向用户的文字用简体中文大白话。

本文件只留机器查不了的东西；内核边界、依赖这些由测试和推送前的规则检查管，以报错为准。

## 做什么事之前读哪份

| 要做的事 | 先读 |
|---|---|
| 改协议、内核、插件约定 | [docs/protocol.md](docs/protocol.md#日志与确定性)（内核边界在「日志与确定性」）、[docs/state-machines.md](docs/state-machines.md)、[docs/plugins.md](docs/plugins.md) |
| 改交付插件 `plugins/delivery/` | [OPERATIONS](docs/OPERATIONS.md)「交付插件的约定」，必须保住的事故逻辑逐条在那里 |
| 合并前跑哪些检查，真机、安装和 Windows 怎么验 | OPERATIONS「检查范围」「验证范围」 |
| 一批改动收尾、升级本机中台、打版本标签 | OPERATIONS「一批怎么收尾」「怎么发版」 |
| 排障、改脚本、装 launchd 或定时任务 | 先 `grep -n 关键词 docs/LESSONS.md`，再搜全局坑 `/Users/nat/Documents/ChatGPT/个人/work/agent-kit/LESSONS.md` |
| 改命令行输出、通知文案、配置格式，或判断某处算不算已定 | [docs/DECIDED.md](docs/DECIDED.md) |
| 开分支、提 PR、合并 | `/Users/nat/Documents/ChatGPT/个人/work/agent-kit/工程流程.md` |

## 运行

```sh
npm ci                                   # 先装开发依赖
npm run format:check && npm run typecheck && npm run test:quick   # 快速检查，约 2 分钟
npm test                                 # 全量，含模拟与穷举；动了 kernel/、protocol/、sim/ 必须跑
node --test tests/*.test.mjs             # 交接格式、文档的路径和边界
git config core.hooksPath scripts/hooks  # 装提交、推送前的必经检查（每个克隆、每台电脑各一次；不用 --no-verify 绕过）
```

## 边界

- 外部事件只能带资料。Agent、目录、权限、交付仓库、审查命令由可信规则与项目 main 决定。
- 交付进程不能检出或运行 PR 的代码、测试、配置、hooks；只能把裸 Git 对象变成文字快照。
- 真实交付脚本 `scripts/delivery-e2e.ts` 会创建并删除指定私有测试仓库；只有用户明确要求运行时才执行。飞书用假 CLI；不能拿已在线的应用再开一个事件监听。通道不发真消息。
- 改动合进 `main` 后要不要升级本机中台、什么时候升，单独问常浩。版本标签打不打、什么时候打由常浩定；发出去的 tag 不挪不删。
- 验证用的备份、日志等证据放 `~/Library/Application Support/agent-autoloop/evidence/`，不放 `/tmp`；私人数据、真实配置和完整日志不进仓库。本机中台的数据目录是 `~/.agent-autoloop`，测试一律用临时 `AGENT_AUTOLOOP_HOME`。

## 原则

- **内核只收、只分、只派、只记。** `kernel/` 不主动连接任何东西，不知道任何产品的名字。新的产品、新的连接方式都是外面的插件。
- **没有界面。** 中台只有口子：事件插件、接单程序、通道、本人。总览页、大屏都是别人用这些口子做的客户端，不进这个仓库。唯一的页面是卡片链接：一个不跑脚本的表单，给只会发文字的通道用。
- **协议是产品。** 改协议就是改所有插件的约定：先核对 `docs/protocol.md` 与现有行为测试，改了要写清兼容。
- **文字是资料，规则才是指令。** 事件里的字不进提示词，也影响不了交给谁、在哪、用什么权限。
- **一轮不等人。** 要问人就结束这一轮。不加任何让 Agent 阻塞等待的东西。
- **没有运行时依赖。** Node 24 自带的够用。`package.json` 不写 `dependencies`。
- 代码只写现在需要的。加锁、重试、兜底，要有真实事故或接口文档作依据。

## 怎么改

- 测试写在实现之前；修 bug 先写复现它的失败测试。一个行为一条测试，边角情况不单写，不补复述实现的测试。
- 现有测试是行为规格，不为迁就实现改预期；不写守数字的测试（行数、内存、检查条数）。
- 代码注释用英文，只写代码看不出来的原因。
- 改同一个约定时一起检查代码、协议、示例、两份 README、INSTALL、SKILL、SECURITY 和架构图。搜索旧路径、旧名称、旧数量和旧的能力限制。设计直接写进协议。

## 外部贡献

- 这是常浩自用的项目：仓库公开，但不征集外部贡献；不同步上游，也不向上游提 PR（见 [NOTICE](NOTICE)）。
- 有人提了 Issue 或 PR：用得上的，由维护者照本仓库规矩自己改好再合，提交写 `Fixes #编号`，用 `Co-authored-by: <编号>+<账号>@users.noreply.github.com` 署上对方；用不上的说明原因后关闭。

## 审查要点

改 `kernel/`、`worker/`、`protocol/`、`host/` 的 PR，合并前让一个没写这段代码的 Agent 审一遍：只给它代码，不给作者的结论。它要回答三句：改的函数还有谁在用；接外部程序的有没有真实运行记录；同类问题别处还有没有。把对应的提交号和审查结论记在 PR 的「如何验证」里，代码差异有变化就重新审。涉及安装、后台服务或接外部程序的改动，一起记下真机环境、跑到的步骤和结果。

PR 一开出来就开审查，几个 PR 同时审，不排队。审查报的问题只修必须修的。必须修只算两种：真实用户大概率会碰到的，或者踩了下面这份清单的。几个罕见条件凑在一起才发生的记下来，有人碰到再修，不排进下一批；假程序复现不等于事故，不能当加兜底的依据。

审计只审真有人在用的功能，结果先交清单，不默认当批全修。

这些算出错：

- 没有密钥、拿错种类的密钥也能进门；一个来源能以别的来源的名义发事件；一轮的 token 能碰别的轮次；通道的回答没核对回答者和原消息。
- 事件里别人写的文字进了提示词，或者能影响交给谁、在哪个目录、用什么权限。
- 同一条事件被记两次或派两次；同一组同时跑起超过规定的轮数；没跑成的活丢了、马上重派、或没和期间新来的同一事项的事件合在一起。
- 回答没叫醒提问的事项，或者一张卡片的回答被算了两次；回答和结案都改变了同一张卡片。
- 回执写错导致业务重做。
- 接单程序丢了跑完的结果、把还在跑的当成跑完、把接上原会话后断了的一轮换新会话重做、停止时留下子进程。
- 内核里出现了对外请求、产品名字或界面。
- 卡片页面把别人写的字当成标记显示，或者打开链接就算回答。
- 老插件、规则或配置不改就跑不了，这一版却不是第一位版本（见[协议](docs/protocol.md#版本与兼容)）。

## Agent skills

- Issue tracker：本仓库 GitHub Issues，见 `docs/agents/issue-tracker.md`。
- Triage labels：见 `docs/agents/triage-labels.md`。
- Domain docs：single-context，见 `docs/agents/domain.md`。

## 交接格式

每轮完成后，在 CURRENT.md 顶部新增一节（旧节保留，过长时归档到 `docs/history/`），骨架照抄 [docs/templates/handoff.md](docs/templates/handoff.md)（缺行测试会红）；写法和验收见 [OPERATIONS](docs/OPERATIONS.md)「交接写法」「报告与验收」。没做就写「未做」。
