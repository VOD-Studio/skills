---
name: cicd-design
description: CI/CD 流水线的设计、体检与改造。Use when the user wants to set up or review CI/CD, branch protection, merge strategy, release/versioning automation (release-please, semantic-release, goreleaser), or asks why CI reruns, why a release failed after CI passed, or how concurrent merges and releases interact.
---

# CI/CD 设计

按**摸底 → 场景体检 → 决策 → 实施 → 验证**五步走。用户常用口语描述场景，先用 [GLOSSARY.md](references/GLOSSARY.md) 把口语对上标准术语，再回答或提问，回复里同时给出两种说法。

## 1. 摸底

只读收集现状，不改任何东西。GitHub 项目的常用命令：

```bash
ls .github/workflows .github/actions 2>/dev/null; cat .github/dependabot.yml renovate.json 2>/dev/null
ls release-please-config.json .releaserc* .goreleaser.y*ml Makefile Taskfile.yml 2>/dev/null
gh api repos/{owner}/{repo} --jq '{squash:.allow_squash_merge,merge:.allow_merge_commit,rebase:.allow_rebase_merge,auto_merge:.allow_auto_merge}'
gh api repos/{owner}/{repo}/rulesets --jq '.[].id' | xargs -I{} gh api repos/{owner}/{repo}/rulesets/{}
gh api repos/{owner}/{repo}/branches/main/protection 2>/dev/null   # 旧式分支保护
gh run list --limit 30                                             # 时长与失败记录
git log --merges --oneline | head                                  # 实际使用的合并方式
```

**完成标准**：下表每一行都有值，或者写明「无」，并附上证据（文件路径或命令输出）：

| 项 | 示例 |
|---|---|
| 项目形态 | 库 / CLI 或镜像分发 / 自部署服务 / monorepo |
| 产物与去向 | 二进制、镜像推 ghcr、npm 包、部署到 k8s… |
| 发版工具与版本策略 | release-please `always-bump-patch` |
| 实际合并方式 | merge commit（看 `git log --merges`，不只看仓库设置） |
| 必选检查 / strict / 绕过者 / 自动合并 | `CI OK` / 关 / 管理员 always / 关 |
| PR CI 时长、发版时长 | 约 1.5 min / 约 3 min |
| 近期失败 | 发版第一次失败、CI 抖动… |

## 2. 场景体检

逐条对照 [SCENARIOS.md](references/SCENARIOS.md) 里的**每一个**场景，给出结论：**已覆盖 / 有风险 / 不适用**。

**完成标准**：每个场景都有结论和一条证据（配置行、API 字段或运行记录）。不得写「应该没问题」这类没有证据的结论。

## 3. 决策

[DECISIONS.md](references/DECISIONS.md) 列出了全部决策点和选项。对第 2 步里「有风险」的场景，以及该项目形态需要的决策点，**一次问一题**。有提问工具（如 `ask_question`）就用它，没有就按下面的格式写在回复里：

```
**D4 合并前要把 main 保证到什么程度？**
现状：必选检查 `CI OK`，未开 strict，所以合并时 PR 可能落后于 main。
a（推荐）开启 strict（要求分支与 main 同步）：适合每天合并几次的仓库；代价是 main 每次前进后，其他 PR 都要更新分支并重跑 CI。
b 合并队列（merge queue）：适合高频合并；代价是需要平台支持，CI 还要监听 merge_group 事件。
c 保持现状，靠合并后的 CI 兜底：适合个人仓库；代价是问题在合并后才暴露。
other：自己描述
```

规则：
- 推荐项放在第一位并标「推荐」，结合第 1 步的现状说明理由，不能只照抄通用建议。
- 第 1 步已经能回答的、或者该项目形态不涉及的决策点，不问。
- 用户选 other 时，复述一遍你的理解，确认后再记录。

**完成标准**：生成一张决策记录表（决策点 → 选项 → 理由）。每个「有风险」场景要么对应一项决策，要么由用户明确接受这个风险。

## 4. 实施

按 [PATTERNS.md](references/PATTERNS.md) 落地。下面几条是不变量，违反任何一条都要先向用户说明：

- **汇总门禁**：分支保护只要求一个汇总任务（如 `CI OK`），它必须 `if: always()`，并逐项判定 `needs` 的结果。被跳过的任务不得算作失败，也不得让必选检查一直卡在等待状态。
- **单一来源**：工具版本只在一处定义（Makefile、`.tool-versions` 或 `mise.toml`），CI 和本地都从那里读取。语言版本从清单文件（`go.mod`、`.nvmrc`、`pyproject.toml`）推导。
- **不可变构建来源**：发版从 tag 或 commit SHA 检出，不从分支名检出。按 digest 签名，不按 tag 签名。已公开的产物永不覆盖。
- **先草稿、验收后公开**：发版先产出草稿或候选，下载回来验签、做冒烟测试，全部通过后再公开。失败时可以对同一个版本幂等重跑。
- **最小权限**：顶层写 `permissions: contents: read`，各 job 按需提升。第三方 Action 按 commit SHA 固定，并在注释里写上版本号。
- **演练等价**：PR 阶段的发版演练和正式发版调用同一个命令或脚本，只差签名和推送开关（见 SCENARIOS 里的「CI 绿、发版红」）。

提交时遵守目标仓库自己的提交规范（`AGENTS.md`、`CONTRIBUTING.md`）。只改 CI 的提交用不会触发发版的类型（常见为 `ci`）。

## 5. 验证

| 改动 | 至少要跑 |
|---|---|
| workflow 或 composite action | `actionlint`（无法本地安装时说明，等 CI 跑） |
| 发版配置（goreleaser、release-please） | `goreleaser check`、`goreleaser release --snapshot --clean`；release-please 用 `npx release-please release-pr --dry-run` |
| 分支保护或仓库设置 | 用第 1 步的 `gh api` 命令重新读取，确认生效 |
| 行为变化（缓存、路径过滤、并发） | 开一个试验 PR 观察实际运行情况，或说明需要用户观察哪一次运行 |

**完成标准**：交付时列出哪些检查实际跑过、哪些在等 CI、哪些需要用户在网页上确认。还在等 CI 的检查不算通过。
