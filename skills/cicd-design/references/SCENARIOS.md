# 场景体检清单

每个场景给出**已覆盖 / 有风险 / 不适用**的结论，并附一条证据。「检查」一栏说明去哪里找证据，「对策」一栏对应 DECISIONS 里的决策点。

## 合并与并发

### S1 多个 PR 先后合并，期间点了发版
- **术语**：发版构建来源不可变（build from immutable ref）
- **风险**：发版运行期间又有 PR 合进 main。如果发版从 `main` 分支名检出，就会把没进 changelog 的代码一起打包进去。
- **检查**：发版 job 的 `actions/checkout` 是否用 `ref: refs/tags/<tag>` 或 SHA；发版 workflow 的 `concurrency` 是否按版本号分组，且 `cancel-in-progress: false`。
- **对策**：从 tag 检出（PATTERNS「从 tag 发版」）。

### S2 连续合并多个 PR 后，马上合并发版 PR
- **术语**：发版 PR 过期（stale release PR）
- **风险**：release-please 或 changesets 还没根据最新的 main 重建发版 PR，你就合并了。结果代码已经包含新 PR，但版本号和 changelog 漏掉了它们。如果漏掉的恰好是 `feat!`，版本还会升少。
- **检查**：必选检查是否开了 strict（规则集里的 `strict_required_status_checks_policy`），或者是否用了合并队列。
- **对策**：D4。最低成本的做法是开 strict：发版 PR 落后于 main 时无法合并，等发版工具重建它即可。

### S3 两个 PR 各自通过，合起来坏了
- **术语**：语义冲突（semantic merge conflict）
- **检查**：同 S2；另看合并后 CI 失败时有没有人收到通知。
- **对策**：D4（strict 或合并队列），D17（通知）。

### S4 合并后 CI 是否多余
- **术语**：合并后 CI（post-merge CI）
- **判断**：只有同时满足下面三条时才真正多余：
  1. 开了 strict 或合并队列，合并后的代码树就是测过的那一份；
  2. 没有绕过者能直接推送或跳过检查合并；
  3. 不依赖 main 上的运行来生成缓存（PR 上产生的缓存只有本 PR 能用，main 上产生的缓存所有分支都能用）、徽章或部署。
- **对策**：D8。常见折中是在 main 上只跑生成缓存和发版相关的部分。

### S5 不等必选检查就合并
- **术语**：绕过（bypass），注意与自动合并（auto-merge）区分
- **检查**：规则集的 `bypass_actors` 和 `bypass_mode`；旧式分支保护的 `enforce_admins`。
- **对策**：D5、D6。

### S6 PR 推了新提交
- **术语**：取消被取代的运行（cancel superseded runs）、增量 CI
- **检查**：`concurrency.group` 是否包含 PR 号，`cancel-in-progress` 是否只在 `pull_request` 事件上为真（main 和发版不能取消）。
- **对策**：D7。CI 总时长在 10 分钟以内时，一般只需要取消旧运行，再配合构建缓存，不值得做路径过滤。

### S7 路径过滤导致 PR 一直卡在等待必选检查
- **术语**：必选检查未上报（required check pending forever）
- **风险**：用 workflow 级的 `on.pull_request.paths` 过滤后，整个 workflow 不运行，必选检查永远不会上报结果。
- **检查**：必选检查对应的 workflow 是否有 `paths` 或 `paths-ignore`。
- **对策**：改在 job 级别用改动检测来跳过，汇总任务 `if: always()` 并把 `skipped` 视为通过（PATTERNS「汇总门禁」「改动检测」）。

### S8 排队中的运行被替换
- **术语**：等待中的运行被替换（pending run replaced）
- **风险**：GitHub 的 `concurrency` 每组最多一个运行中、一个等待中。新来的运行会替换掉等待中的那个，即使 `cancel-in-progress: false` 也一样。
- **检查**：被替换的那次运行里是否有一次性的动作（创建 Release、部署）。
- **对策**：一次性动作要能在下一次运行里自愈。release-please 靠 `autorelease: pending` 标签做到了这一点；自己写的发版逻辑要做到幂等。

## 发版

### S9 CI 是绿的，发版却在同一阶段失败
- **术语**：演练与正式发版不等价（dry-run parity gap）、环境漂移
- **常见差异**：
  - 工具链补丁版本不同（发版用了 `check-latest`）；
  - 发版不用缓存；
  - 真实的签名和 OIDC 权限；
  - 真实推送到镜像仓库，以及按 digest 或多架构 manifest 的行为；
  - 从 tag 检出而不是从分支检出；
  - GitHub API 的最终一致性（草稿 Release 刚创建时查不到）；
  - 外部服务限流。
- **检查**：演练和发版是否调用同一个命令；只在发版里出现的步骤（推送、签名、按 digest 验证）在演练里有没有对应的替代。
- **对策**：D9b。演练时推送到本地镜像仓库（service container `registry:2`），把按 digest 验证的步骤也跑一遍；对网络操作加重试。

### S10 发版做到一半失败
- **术语**：幂等重试（idempotent retry）
- **检查**：是否先建草稿或候选再公开；重跑时是否拒绝覆盖已公开的版本；是否有手动重跑入口（`workflow_dispatch` 加 tag 输入）。
- **对策**：PATTERNS「从 tag 发版」。

### S11 机器人开的 PR 不跑 CI
- **术语**：GITHUB_TOKEN 不触发后续 workflow
- **检查**：发版 PR 和依赖更新 PR 上必选检查是否会出现。
- **对策**：由发版 workflow 用 `gh workflow run ci.yml --ref <branch>` 派发；或者改用 GitHub App token（会消耗该 App 的额度，也要管理权限）。

### S12 不兼容的改动没被标记
- **术语**：漏标破坏性变更（unmarked breaking change）
- **风险**：版本号由提交信息计算，忘了加 `!` 就会少升一级，跟随浮动标签的用户会被动升级到不兼容的版本。
- **检查**：版本策略；对外接口（库的 API、OpenAPI、CLI、配置格式、数据库迁移）是否有自动的兼容性检查。
- **对策**：D2；可选 D11 里的 API diff；漏标时的补救见 DECISIONS D2 的说明。

### S13 版本或 tag 冲突
- **术语**：版本不可变（immutable versions）
- **检查**：发版是否可能对同一个版本跑两次（并发组、手动重跑）；镜像的浮动标签（`latest`、`1.2`）和固定标签是否指向同一个 digest。
- **对策**：发版的并发组按版本号分组；公开后拒绝重建。

## 安全与稳定

### S14 外部 fork 的 PR
- **术语**：pwn request
- **检查**：是否用了 `pull_request_target` 或 `workflow_run`，并且检出了 PR 的代码。
- **对策**：不受信任的代码只在 `pull_request` 下运行（只读 token、拿不到密钥）；确实需要写权限时，拆成两个 workflow，用产物（artifact）传递结果。

### S15 不稳定测试
- **术语**：flaky test、隔离（quarantine）
- **检查**：近期 `gh run list` 里有没有同一个 commit 重跑后才通过的情况。
- **对策**：先修，修不了就隔离并开议题跟踪。不要在 CI 里全局开启自动重试，那会掩盖竞态。

### S16 定时任务失败没人知道
- **检查**：`schedule` 触发的 workflow 失败时有没有通知或自动建议题。
- **对策**：D17。
