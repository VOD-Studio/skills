---
name: cicd-design
description: Design, audit, optimize, and refactor CI/CD pipelines (GitHub Actions, branch protection, merge strategy, release automation, security auditing, critical-path performance tuning, test sharding, and workflow reuse). Use when setting up CI/CD from scratch, auditing an existing pipeline for security or logic flaws, speeding up slow or flaky CI, refactoring duplicated workflows, or debugging why CI reruns or releases fail.
---

# CI/CD Design & Engineering

Follow a 5-stage loop: **Route & Discover → Diagnose → Propose & Confirm (1 Round) → Implement → Verify & Visualize**.

Operating principles:
- **Right-size by tier**: Match pipeline complexity to measured repository bottlenecks (Tier 1 / 2 / 3). Never over-engineer a 10-second repo, and never ship a toy flat pipeline for a 15-minute monorepo.
- **Proposal-first, exception-only Q&A**: Never interrogate the user with 8–10 sequential questions. Gather evidence first, propose a complete blueprint with standard engineering defaults already enabled, and ask **at most 1–3 high-leverage preference forks** in a single round.
- **Language & terminology**: Reply in the user's language. Map colloquial phrases to standard CI/CD terms using [GLOSSARY.md](references/GLOSSARY.md) and include both when clarifying trade-offs.

## 0. Route Intent

Classify the request into one or more modes (discovery runs once regardless):

| Mode | Trigger | Primary Focus |
| :--- | :--- | :--- |
| **Design** | No CI/CD yet, or adding release/deploy from scratch | Tier selection, workflow DAG, branch protection, release automation |
| **Audit** | Existing CI/CD; find vulnerabilities, logic bugs, or release gaps | P0/P1/P2 report covering Security (`V1–V8`), Merge/Release (`S1–S16`), and Hygiene (`E1–E6`) |
| **Optimize** | Slow, expensive, or flaky CI | Real job/step timing profile, critical-path analysis, parallelism, caching, diff slicing & sharding |
| **Refactor** | Copy-pasted YAML, mega-scripts, unmaintainable workflows | Composite actions, reusable workflows, local 1:1 entrypoints, hierarchical gates, step summaries |

## 1. Read-Only Discovery & Timing Profile

Collect facts without modifying anything. Standard GitHub commands:

```bash
ls -la .github/workflows .github/actions 2>/dev/null; cat .github/dependabot.yml renovate.json 2>/dev/null
ls -la release-please-config.json .releaserc* .goreleaser.y*ml Makefile Taskfile.yml .nvmrc .tool-versions mise.toml 2>/dev/null
gh api repos/{owner}/{repo} --jq '{visibility,default_branch,squash:.allow_squash_merge,merge:.allow_merge_commit,rebase:.allow_rebase_merge,auto_merge:.allow_auto_merge,delete_branch_on_merge,security:.security_and_analysis}'
gh api repos/{owner}/{repo}/rulesets --jq '.[].id' | xargs -I{} gh api repos/{owner}/{repo}/rulesets/{}
gh api repos/{owner}/{repo}/branches/main/protection 2>/dev/null
gh run list --limit 20
git log --merges --oneline | head -n 10
```

When existing runs exist (especially in **Optimize / Audit**), pull step-level durations from the latest completed run(s) to compute the real critical path:

```bash
gh run view <run-id> --json jobs --jq '.jobs[] | {name,conclusion,startedAt,completedAt,steps:[.steps[]|{name,conclusion,startedAt,completedAt}]}'
```

**Completion standard**: Produce a baseline table with concrete evidence (file paths, API fields, or timing numbers) covering: Project shape, Artifacts & destination, Release & versioning, Actual merge method, Required checks / strict / bypass / auto-merge, PR & release wall-clock duration + longest job, Recent failures / flakiness, and assigned **Complexity Tier (Tier 1 / 2 / 3)** per [ARCHITECTURE.md](references/ARCHITECTURE.md).

## 2. Evidence-Backed Diagnosis

Evaluate against [AUDIT.md](references/AUDIT.md):
- **Security & Supply Chain (`V1–V8`)**, **Merge/Concurrency/Release Logic (`S1–S16`)**, and **Efficiency & Engineering (`E1–E6`)**.
- Rank concrete findings as **P0 (security/data-loss/broken gate)**, **P1 (release/race risk or major bottleneck)**, or **P2 (maintainability/hygiene)**, each backed by exact file/line, API output, or timing evidence. Never write unsupported claims like "looks fine".
- In **Optimize** mode, include a **Critical Path Breakdown** listing the top 2–3 wall-clock bottlenecks and the estimated time saved per optimization.
- Summarize non-applicable checks in one line unless the user requests a full row-by-row matrix.

## 3. Proposal-First Blueprint & 1-Round Confirmation

Before editing any file or repository setting, present **one consolidated proposal**:

1. **Tier & Diagnosis Summary**: Why this Tier fits, plus prioritized P0/P1 findings or critical-path gains.
2. **Target Workflow DAG**: Left-to-right topology showing triggers, parallel branches, conditional skips, matrices, and summary gate(s). For existing pipelines, show **Before → After**.
3. **Auto-Applied Standard Baseline**: List the industry-consensus defaults from [DECISIONS.md](references/DECISIONS.md) §Baseline that will be applied automatically unless the user objects (e.g., least-privilege permissions, SHA-pinned Actions, `timeout-minutes`, PR `concurrency` cancel-in-progress, single-source runtime/tool versions, summary gate, secret scanning + push protection, Dependabot with cooldown & `ci` prefix).
4. **High-Leverage Decisions (max 1–3 items in 1 round)**: Ask ONLY the open forks from [DECISIONS.md](references/DECISIONS.md) §Key Forks that depend on human/product preference and were not answered in Step 1 (use `ask_question` when available; put the repo-tailored recommendation first). If the user picks custom/other, restate your understanding before implementing.

**Completion standard**: User confirms the blueprint and 1–3 forks (or overrides any baseline item), producing a concise Decision Record table.

## 4. Implementation & Invariants

Implement using [ARCHITECTURE.md](references/ARCHITECTURE.md) and [PATTERNS.md](references/PATTERNS.md). State explicitly and obtain agreement before breaking any invariant:

- **Summary Gate**: Branch protection requires only one top-level gate job (e.g., `CI OK` / `CI Gate`) with `if: always()` evaluating every `needs` result explicitly (`skipped` allowed only for intentionally conditional jobs; never stuck pending). Large repos may aggregate via domain sub-gates (`Frontend`, `Backend`) into the single top-level gate.
- **Single Source of Truth & Local Parity**: Language versions come from manifest/version files (`.nvmrc`, `go.mod`, `pyproject.toml`); tool versions and multi-step build/test commands live in `Makefile` / `scripts/` / `Taskfile` so developers can reproduce CI locally 1:1.
- **Least Privilege, Supply-Chain Pinning & Bounds**: Top-level `permissions: contents: read`, job-level elevation only where needed, `persist-credentials: false`, every third-party Action pinned to a 40-char commit SHA with a `# vX.Y.Z` comment, and `timeout-minutes` on every job.
- **Immutable Release & Draft-Verify-Publish**: When publishing build artifacts, check out by tag or commit SHA (never branch name), sign by digest, publish as draft → verify/smoke-test → promote, support idempotent retries, and run PR dry-runs via the exact same command minus sign/push.
- **Safe Dynamic Matrix & Fork Isolation**: Guard dynamic matrices against empty arrays (`has_<suite> == 'true'`) and never run untrusted fork PRs on self-hosted runners or check out untrusted code inside `pull_request_target`.

Follow the target repository's commit conventions (`AGENTS.md` / `CONTRIBUTING.md`). Use non-releasing commit types (`ci`, `chore`, `docs`) for CI-only changes.

## 5. Verification & Final Delivery

| Change | Minimum Required Check |
| :--- | :--- |
| Workflow or composite action | `actionlint` (if unavailable locally, state so and wait for CI) |
| Release config (`goreleaser`, `release-please`) | JSON/schema validation + `goreleaser check` / `--snapshot --clean` or `release-please` dry-run |
| Branch protection / ruleset / repo settings | Re-read via Step 1 `gh api` commands to verify live state |
| Behavioral change (sharding, caching, path filter, concurrency) | Observe an actual PR or push run, or state which run the user should inspect |

**Completion standard**: Every delivery MUST include:
1. **Final Workflow DAG**: Left-to-right diagram for each created or modified workflow (filename, `on` triggers, job nodes, `needs` edges, conditional skips/matrices, and summary gate) in Mermaid `flowchart LR` and/or terminal-readable ASCII (see [PATTERNS.md](references/PATTERNS.md#final-workflow-dag-display)).
2. **Verification Ledger**: Explicitly separate checks executed locally, checks verified on live CI, checks still pending CI (**pending ≠ passed**), and items requiring web UI confirmation.
