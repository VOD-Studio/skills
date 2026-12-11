# 术语对照：口语 → 标准说法

左列是用户常见的口语描述，回复时先给出标准术语，再用一句话解释。

| 口语描述 | 标准说法 | 一句话解释 |
|---|---|---|
| 合并 PR 之前跑的检查 | **PR 检查 / pre-merge CI**（`pull_request` 事件） | GitHub 默认测试的是「PR 合并进当前 main 后的结果」（`refs/pull/N/merge`），不只是分支本身 |
| 合并进 main 后又跑了一遍 | **合并后 CI / post-merge CI**（`push` 到 main） | main 上的最终状态再验证一次，见 SCENARIOS 里的「合并后 CI 是否多余」 |
| 必须检查通过才能合并 | **必选状态检查 / required status checks**，属于分支保护（branch protection）或规则集（ruleset） | — |
| 必须和 main 同步才能合并 | **strict 模式 / Require branches to be up to date** | PR 落后于 main 时不让合并，必须先更新分支并重跑 CI |
| 排队一个个合并、合并前在合并结果上测 | **合并队列 / merge queue** | 平台把排队的 PR 依次叠加起来测试，通过才进 main，CI 要监听 `merge_group` 事件 |
| 不等 CI 跑完就强行合并 | **绕过 / bypass**（规则集的 bypass list、管理员覆盖） | 不要和下一行混淆 |
| CI 通过后自动帮我合并 | **自动合并 / auto-merge** | 检查和审批都满足后由平台自动合并，不绕过任何检查 |
| PR 又推了代码，之前那次 CI 停掉 | **取消被取代的运行 / cancel superseded runs**（`concurrency` + `cancel-in-progress`） | — |
| 只扫改动的部分 | **增量 CI / 路径过滤（path filtering）/ 受影响目标分析（affected targets）** | 按改动文件决定要跑哪些 job，monorepo 里常用 nx、turbo、bazel 来算受影响范围 |
| 只看新增的 lint 问题 | **增量 lint / new-issues-only**（如 golangci-lint 的 `only-new-issues`） | — |
| 比较接口有没有改坏 | **API 兼容性检查 / API diff**（apidiff、oasdiff、api-extractor） | — |
| 两个 PR 各自通过，合到一起却坏了 | **语义冲突 / 逻辑冲突（semantic / logical merge conflict）** | Git 层面没有冲突，但组合起来行为错误；strict 或合并队列能防住 |
| 版本 PR 没更新就被合了 | **发版 PR 过期 / stale release PR** | 版本号或 changelog 漏掉了最近合并的改动 |
| 合了版本 PR 就自动发 | **发版 PR 模式 / release PR flow**（release-please、changesets） | 可发版的改动先累积在一个 PR 里，合并它就是发版决定 |
| 每次合并都直接发版 | **持续发布 / continuous release**（semantic-release） | — |
| 只升最后一位 / 升中间 / 升第一位 | **补丁版 patch / 次版本 minor / 主版本 major**（SemVer `MAJOR.MINOR.PATCH`） | — |
| 1.0 之前不兼容改动升中间位 | **pre-major 规则**（release-please 的 `bump-minor-pre-major`） | — |
| 手动指定下一个版本号 | **版本覆盖 / version override**（`Release-As:` footer、配置项 `release-as`） | — |
| 先发个测试版 | **预发布 / prerelease**（`1.2.0-rc.1`），或**发布渠道**（stable / beta / nightly） | — |
| 已经发的版本出了问题，在老版本上修 | **回补 / backport**、**维护分支 / maintenance branch** | — |
| CI 是绿的，发版那一步却挂了 | **演练与正式发版不等价 / dry-run parity gap**、**环境漂移 / environment drift** | 见 SCENARIOS |
| 同一次发版重跑不会出问题 | **幂等 / idempotent**、**可重试发版 / retryable release** | — |
| 按内容签名，不按名字签名 | **按 digest 签名 / sign by digest**；tag 可以改指向，digest 不能 | — |
| 产物是谁、从哪份代码构建的证明 | **出处证明 / provenance（SLSA）**、**构建证明 / attestation** | — |
| 产物里有哪些依赖的清单 | **SBOM**（软件物料清单） | — |
| 正式环境发布前要人点批准 | **部署审批 / environment protection rules（required reviewers）** | — |
| 每个 PR 一个可以访问的测试环境 | **预览环境 / preview environment（ephemeral environment）** | — |
| 先放一小部分流量试试 | **金丝雀发布 / canary**；新旧两套切换叫**蓝绿发布 / blue-green**；逐台替换叫**滚动发布 / rolling** | — |
| 用 Git 仓库的声明驱动部署 | **GitOps**（Argo CD、Flux） | — |
| 测试时好时坏 | **不稳定测试 / flaky test**；单独隔离它们叫 **quarantine** | — |
| 机器人开的 PR 不跑 CI | **GITHUB_TOKEN 不触发后续 workflow** | 用 `workflow_dispatch` 派发，或改用 GitHub App token |
| 外部 fork 的 PR 拿到了密钥 | **`pull_request_target` 注入 / pwn request** | — |
| 排队的那次运行没了 | **排队运行被替换 / pending run replaced**（concurrency 每组只保留一个等待中的运行） | — |
| 工作流之间复用 | **可复用工作流 / reusable workflow**（`workflow_call`）、**组合 Action / composite action** | 前者复用整个 job，后者复用若干 step |
