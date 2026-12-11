# 决策点目录

每个决策点都写明**何时要问**、选项（各自的适用场景和代价），以及**默认推荐的判断依据**。提问时按 SKILL.md 第 3 步的格式，把推荐项放到第一位，并结合摸底时看到的现状重写理由。用户随时可以选 other。

## 版本与发版

### D1 发版由什么触发？（所有会发版的项目都要问）
- a **发版 PR**（release-please、changesets）：可发版的改动累积在一个 PR 里，维护者合并它就是发版决定。适合：希望人来决定发版时机。代价：多一个机器人 PR，需要处理 S2、S11。
- b **持续发布**（semantic-release）：每次合进 main 都自动发版。适合：库、下游会固定版本号的场景。代价：发版频繁，无法攒批。
- c **手动打 tag**：推送 `v*` tag 触发发版。适合：低频发版的小项目。代价：版本号和 changelog 靠人维护。
- d **手动触发 workflow**（`workflow_dispatch` 输入版本号）。适合：内部工具。代价：同 c。
- 默认推荐：需要人控节奏选 a；纯库、追求零人工选 b。

### D2 版本号怎么算？（D1 选 a 或 b 时要问）
- a **SemVer + Conventional Commits，1.0 之前降一级**：release-please 配置 `versioning: default`、`bump-minor-pre-major: true`、`bump-patch-for-minor-pre-major: true`。效果：1.0 之前 `feat` 和 `fix` 升 patch，`feat!` 升 minor；1.0 之后 `fix` 升 patch，`feat` 升 minor，`!` 升 major。代价：依赖提交里正确标出 `!`。
- b **SemVer 标准规则**（`default`，不加 pre-major 开关）：1.0 之前一出现 `!` 就直接跳到 1.0.0。适合：已经进入 1.0 的项目。
- c **永远只升 patch**（`always-bump-patch`）：适合维护分支和回补，release-please 设计这个策略就是为了这类场景。代价：破坏性变更也只升 patch，升 minor 或 major 都要手写 `Release-As`，浮动标签 `X.Y` 实际上等于 `latest`。
- d **CalVer**（`2026.12.1`）：适合按时间发布的应用或服务。代价：版本号不表达兼容性。
- 默认推荐：主分支选 a；只有维护分支选 c。
- 补充说明（要告诉用户）：
  - 从 0.x 升到 1.0.0 永远需要一次手动覆盖。推荐在配置里加 `"release-as": "1.0.0"`（走 PR 评审），发版后立刻删掉；否则它会一直生效。
  - 合并后发现漏标了 `!`：压缩合并的 PR 可以在 PR 描述里加 `BEGIN_COMMIT_OVERRIDE … END_COMMIT_OVERRIDE` 补救；普通合并的 PR 只能在发版前往 main 补一个带 `Release-As:` 的提交。

### D3 合并方式？（要问；同时决定提交格式检查查什么）
- a **普通合并（merge commit）**：保留 PR 里每一笔原子提交，每笔各成一条 changelog。代价：每笔提交都要符合 Conventional Commits，`BEGIN_COMMIT_OVERRIDE` 用不了。
- b **压缩合并（squash）**：一个 PR 变成一笔提交，标题取 PR 标题。代价：PR 内的拆分信息丢失；格式检查只需要查 PR 标题。
- c **变基合并（rebase）**：历史是线性的，每笔提交都保留。代价：同 a，而且合并后 commit SHA 会变。
- 默认推荐：仓库要求原子提交时选 a，否则选 b。在仓库设置或规则集的 `allowed_merge_methods` 里只保留选中的方式，避免混用。

### D9 发版的构建来源和演练？（会产出构建产物时要问）
- D9a 构建来源：
  - a **从 tag 检出，先草稿、验收后公开**（推荐）；
  - b 在 main 上构建后再打 tag：代价是 S1 的风险。
- D9b PR 阶段的演练：
  - a **和正式发版用同一个命令，只关掉签名和推送**（推荐）；
  - b 在 a 的基础上推送到本地镜像仓库，跑通按 digest 验证：适合多架构镜像，能防 S9；
  - c 不演练：代价是发版时才发现问题。

### D15 发布渠道？（有外部用户时要问）
- a 只有稳定版；
- b 稳定版加预发布（`-rc.N`），release-please 用 `prerelease` 策略或单独的分支；
- c 再加 main 上每次构建的 nightly 或 edge 渠道（独立 tag，比如 `edge`，不进 changelog）；
- 默认推荐：a，等用户提出需要再加。

### D16 老版本还修吗？（有外部用户、并且会出 1.x 和 2.x 这样的大版本时要问）
- a 只维护最新版；
- b 维护分支（`release/1.x`，用 `always-bump-patch`）加回补机器人；
- 默认推荐：a。

## 合并保护

### D4 合并前要把 main 保证到什么程度？（要问）
- a **开启 strict（要求分支与 main 同步）**：能防 S2、S3。代价：main 每次前进后，其他 PR 都要更新分支并重跑 CI。适合每天合并几次的仓库。
- b **合并队列（merge queue）**：同样能防 S2、S3，而且不用手动更新分支。代价：需要平台支持（GitHub 上组织的公开仓库或企业版），CI 要加 `on: merge_group`。适合高频合并。
- c **保持非 strict，靠合并后的 CI 兜底**：代价是问题在合并后才暴露，发版 PR 可能过期。适合个人仓库。
- 默认推荐：CI 不超过 10 分钟、合并频率低时选 a；合并频率高或 CI 慢时选 b。

### D5 谁能绕过必选检查？（要问）
- a 没有人能绕过；
- b 管理员可以绕过，只用于紧急情况（GitHub 规则集里 `bypass_mode: pull_request` 只能在 PR 中绕过，`always` 连直接推送都允许）；
- c 管理员可以绕过，同时在合并后的 CI 上开启失败通知；
- 默认推荐：单人维护选 c；团队选 a 或 b，并且绕过方式用 `pull_request`。

### D6 要不要自动合并？
- a 关闭；
- b 全部开启（作者标记后，检查和审批满足就自动合并）；
- c 只对依赖更新的 patch 版本开启（配合 Dependabot 或 Renovate 的自动合并规则）；
- 默认推荐：a 或 c。自动合并不会绕过任何检查，可以放心说明这一点。

### D7 PR 推新提交后，CI 怎么省时间？
- a **全量重跑，同时取消旧的运行，配合构建缓存**：适合 CI 总时长不超过 10 分钟。
- b **在 job 级做路径过滤**：比如只改文档时跳过构建，只改前端时跳过后端（S7 的坑要避开）。
- c **受影响目标分析**（nx、turbo、bazel、`go list -deps`）：适合 monorepo。
- d **增量 lint**（只报告新问题）：可以和以上任意一项叠加，适合历史包袱重的仓库。
- 默认推荐：a；CI 超过 10 分钟再考虑 b 或 c。

### D8 合并后 main 上的 CI 跑多少？
- a 全量（推荐，在 D4 选 c 或者有人能绕过时必须全量）；
- b 精简：只跑生成缓存和发版相关的部分（D4 选 a 或 b，而且没有人能绕过时可以选）；
- c 不跑：只有合并队列加禁止绕过、也不需要 main 生成缓存时才合理。

## 质量、安全与供应链

### D10 产物的可信度做到哪一级？（有对外分发的产物时要问）
- a 只提供 checksums；
- b 加 cosign 无密钥签名（按 digest 签名）和 SBOM；
- c 在 b 的基础上加 SLSA provenance 或 GitHub artifact attestation（`actions/attest-build-provenance`）；
- 默认推荐：开源分发选 b；被企业下游消费时选 c。

### D11 加哪些扫描？（可多选）
- a 依赖漏洞（govulncheck、`npm audit`、osv-scanner、pip-audit）；
- b SAST 静态分析（CodeQL、semgrep）；
- c 密钥泄露扫描（GitHub secret scanning 加 push protection、gitleaks）；
- d 容器镜像扫描（Trivy、Grype）；
- e 许可证合规；
- f API 兼容性检查（apidiff、oasdiff、api-extractor），对应 S12；
- 默认推荐：a 加 c 必选；有镜像加 d；有对外的库或 API 契约加 f。

### D12 依赖怎么更新？
- a Dependabot；
- b Renovate：分组、自动合并、monorepo 支持更强；
- c 手动；
- 不论选哪个都要说明：
  - 分组：安全更新单独一组；
  - 冷却期（cooldown）：新版本发布几天后才升级；
  - 提交前缀：运行时依赖用会触发发版的前缀，比如 `deps`；只影响 CI 的依赖用不会触发发版的前缀，比如 `ci`。

### D17 失败通知怎么做？
- a 用平台默认的邮件；
- b main、发版、定时任务失败时推送到 IM（Slack、飞书、钉钉 webhook）；
- c 定时任务失败时自动建议题（`gh issue create`，如果已有同名议题就去重）；
- 默认推荐：c；团队协作再加上 b。

## 部署（只对自部署服务问）

### D13 怎么部署到环境？
- a 不部署：产物交给用户自行部署（库、CLI、镜像分发）；
- b main 合并后自动部署到预发环境，正式环境要人工审批（GitHub Environments 的 required reviewers）；
- c 在 b 的基础上，正式环境用金丝雀、蓝绿或滚动发布，并能自动回滚；
- d GitOps：CI 只负责更新清单仓库，由 Argo CD 或 Flux 同步到集群；
- 默认推荐：b。规模变大或者有多个集群时选 d。

### D14 每个 PR 要不要一个预览环境？
- a 不需要；
- b 需要：前端或全栈应用为每个 PR 部署一个临时环境，PR 关闭时销毁；
- 默认推荐：前端应用选 b，其余选 a。

### D18 用什么运行 CI？
- a GitHub 托管的 runner；
- b 更大规格的托管 runner；
- c 自托管 runner：不要给公开仓库的 PR 使用，否则有安全风险（S14）；
- 默认推荐：a。
