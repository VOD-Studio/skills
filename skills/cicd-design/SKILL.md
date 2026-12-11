---
name: cicd-design
description: Platform-agnostic CI/CD pipeline design, security/logic auditing, performance tuning, and refactoring across GitHub Actions, GitLab CI, Gitee Go, Forgejo/Gitea Actions, Bitbucket, Jenkins, and generic pipelines. Use when setting up CI/CD from scratch, auditing an existing pipeline for vulnerabilities or merge/release bugs, speeding up slow or flaky CI, refactoring duplicated workflows, or debugging why CI reruns or releases fail.
---

# CI/CD Design & Engineering

Follow a 5-stage loop: **Route & Detect Platform → Discover & Profile → Diagnose → Propose & Confirm (1 Round) → Implement & Verify**.

Operating principles:
- **Platform-agnostic core, native implementation**: Detect the repository's Git/CI platform first (GitHub, GitLab, Gitee, Forgejo/Gitea, Bitbucket, Jenkins, etc.). Apply universal architecture and security invariants, then translate into native syntax via [PLATFORMS.md](references/PLATFORMS.md) and [PATTERNS.md](references/PATTERNS.md).
- **Right-size by tier**: Match pipeline complexity to measured bottlenecks (Tier 1 / 2 / 3). Never over-engineer a 10-second repo, and never ship a flat toy pipeline for a 15-minute monorepo.
- **Proposal-first, exception-only Q&A**: Never interrogate the user with 8–10 sequential questions. Gather evidence first, propose a complete blueprint with standard defaults already enabled, and ask **at most 1–3 high-leverage preference forks** in a single round.
- **Language & terminology**: Reply in the user's language. Map colloquial phrases to standard terms using [GLOSSARY.md](references/GLOSSARY.md).

## 0. Route Intent

Classify the request into one or more modes (discovery runs once regardless):

| Mode | Trigger | Primary Focus |
| :--- | :--- | :--- |
| **Design** | No CI/CD yet, or adding release/deploy from scratch | Platform fit, Tier selection, workflow DAG, branch protection, release automation |
| **Audit** | Existing CI/CD; find vulnerabilities, logic bugs, or release gaps | P0/P1/P2 report covering Security (`V1–V8`), Merge/Release (`S1–S16`), and Hygiene (`E1–E6`) |
| **Optimize** | Slow, expensive, or flaky CI | Real job/step timing profile, critical-path analysis, parallelism, caching, diff slicing & sharding |
| **Refactor** | Copy-pasted YAML, mega-scripts, unmaintainable pipelines | Shared actions/components/includes, local 1:1 entrypoints, hierarchical gates, run summaries |

## 1. Detect Platform & Read-Only Discovery

First detect the Git host and CI engine without modifying anything:

```bash
git remote -v
ls -la .github/workflows .github/actions .gitlab-ci.yml .workflow .gitee .gitea/workflows .forgejo/workflows bitbucket-pipelines.yml Jenkinsfile .buildkite .woodpecker* 2>/dev/null
ls -la .github/dependabot.yml renovate.json release-please-config.json .releaserc* .goreleaser.y*ml Makefile Taskfile.yml .nvmrc .tool-versions mise.toml 2>/dev/null
git log --merges --oneline | head -n 10
```

Then run the detected platform's read-only API / CLI commands from [PLATFORMS.md](references/PLATFORMS.md) (e.g. `gh api` + `gh run view --json jobs` on GitHub, `glab api` / `glab ci get` on GitLab, Gitee OpenAPI or web-settings checklist on Gitee) to inspect:
- Merge methods, branch protection / rulesets, required checks, strictness / merge queues / merge trains, bypass actors, auto-merge, and secret scanning;
- Recent run history, flakiness, and **per-job / per-step durations** to identify the real critical path.

**Completion standard**: Produce a baseline table with concrete evidence (file paths, API fields, or timing numbers) covering: Platform, Project shape, Artifacts & destination, Release & versioning, Actual merge method, Branch protection / strict / bypass / auto-merge, PR/MR & release wall-clock duration + longest job, Recent failures / flakiness, and assigned **Complexity Tier (Tier 1 / 2 / 3)** per [ARCHITECTURE.md](references/ARCHITECTURE.md).

## 2. Evidence-Backed Diagnosis

Evaluate against [AUDIT.md](references/AUDIT.md):
- **Security & Supply Chain (`V1–V8`)**, **Merge/Concurrency/Release Logic (`S1–S16`)**, and **Efficiency & Engineering (`E1–E6`)**.
- Rank concrete findings as **P0 (security/data-loss/broken gate)**, **P1 (release/race risk or major bottleneck)**, or **P2 (maintainability/hygiene)**, each backed by exact file/line, API output, or timing evidence. Never write unsupported claims like "looks fine".
- In **Optimize** mode, include a **Critical Path Breakdown** listing the top 2–3 wall-clock bottlenecks and the estimated speedup per change.
- Summarize non-applicable checks concisely in one line unless the user asks for a full matrix.

## 3. Proposal-First Blueprint & 1-Round Confirmation

Before editing any file or platform setting, present **one consolidated proposal**:

1. **Platform, Tier & Diagnosis Summary**: Detected platform, why this Tier fits, and prioritized P0/P1 findings or critical-path gains.
2. **Target Pipeline DAG**: Left-to-right topology showing triggers, parallel branches, conditional skips, matrices/child pipelines, and gate(s). For existing pipelines, show **Before → After**.
3. **Auto-Applied Standard Baseline**: List the consensus defaults from [DECISIONS.md](references/DECISIONS.md) §Baseline enabled automatically unless overridden (least-privilege permissions, immutable action/image/include pinning, explicit job timeouts, superseded PR/MR cancellation, single-source runtime/tool versions, summary gate, secret scanning + push protection, dependency updates with cooldown & non-releasing commit prefix).
4. **High-Leverage Decisions (max 1–3 items in 1 round)**: Ask ONLY the open forks from [DECISIONS.md](references/DECISIONS.md) §Key Forks that depend on human/product preference and were not answered in Step 1 (use `ask_question` when available; put the repo-tailored recommendation first). If the user picks custom/other, restate your understanding before implementing.

**Completion standard**: User confirms the blueprint and 1–3 forks (or overrides any baseline item), producing a concise Decision Record table.

## 4. Implementation & Invariants

Implement using [ARCHITECTURE.md](references/ARCHITECTURE.md), [PLATFORMS.md](references/PLATFORMS.md) (for GitLab / Gitee / Forgejo / generic), and [PATTERNS.md](references/PATTERNS.md) (for GitHub Actions). State explicitly and obtain agreement before breaking any invariant:

- **Single Summary Gate**: Branch protection requires one top-level gate job (or platform equivalent) that always evaluates every upstream dependency explicitly (`skipped` allowed only for intentionally conditional jobs; never stuck pending). Large repos aggregate via domain sub-gates (`Frontend`, `Backend`) into the single top-level gate.
- **Single Source of Truth & Local Parity**: Language versions derive from manifest/version files (`.nvmrc`, `go.mod`, `pyproject.toml`); tool versions and complex build/test commands live in `Makefile` / `scripts/` / `Taskfile` so developers reproduce CI locally 1:1.
- **Least Privilege, Immutable Pinning & Bounds**: Minimal default token permissions with per-job elevation only where needed, no unnecessary git credential persistence, third-party actions/images/templates pinned to immutable SHAs/digests/tags, and explicit timeouts on every job.
- **Immutable Release & Draft-Verify-Publish**: When shipping build artifacts, check out by tag or commit SHA (never a moving branch), sign by digest, publish draft/candidate → verify/smoke-test → promote, support idempotent retries, and run PR/MR dry-runs via the exact same command minus sign/push.
- **Safe Dynamic Sharding & Fork Isolation**: Guard dynamic matrices/child pipelines against empty inputs and never execute untrusted fork PR/MR code on privileged self-hosted runners or with write/secret tokens.

Follow the target repository's commit conventions (`AGENTS.md` / `CONTRIBUTING.md`). Use non-releasing commit types (`ci`, `chore`, `docs`) for CI-only changes.

## 5. Verification & Final Delivery

| Change | Minimum Required Check |
| :--- | :--- |
| Pipeline definitions | Platform linter (`actionlint` for GitHub/Forgejo, `glab ci lint` / GitLab CI Lint API for GitLab, YAML + schema validation for Gitee/others; if unavailable locally, state so and wait for CI) |
| Release config (`goreleaser`, `release-please`, `semantic-release`) | JSON/YAML schema check + dry-run (`goreleaser check`, `--snapshot --clean`, or `release-please` dry-run) |
| Branch protection / ruleset / repo settings | Re-read via platform CLI/API (or list exact web UI settings to verify when API is unavailable) |
| Behavioral change (sharding, caching, path filter, concurrency) | Observe an actual PR/MR or push run, or state which run the user should inspect |

**Completion standard**: Every delivery MUST include:
1. **Final Pipeline DAG**: Left-to-right diagram for each created or modified pipeline (filename, triggers, job nodes, dependency edges, conditional skips/shards, and gate) in Mermaid `flowchart LR` and/or terminal-readable ASCII (see [PATTERNS.md](references/PATTERNS.md#final-workflow-dag-display)).
2. **Verification Ledger**: Explicitly separate checks executed locally, checks verified on live CI, checks still pending CI (**pending ≠ passed**), and items requiring web UI confirmation.
