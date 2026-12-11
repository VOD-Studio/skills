# CI/CD Architecture, Tiers & Efficiency Playbook

Match pipeline architecture to measured repository scale. Escalate to a higher tier only when an objective bottleneck justifies the added complexity.

## 1. Complexity Tiers (Right-Sizing)

| Tier | Repository Profile | Typical Wall-Clock | Recommended Architecture | Avoid |
| :--- | :--- | :--- | :--- | :--- |
| **Tier 1: Lightweight** | Docs/skills repo, small library, single-language CLI | `< 2 min` | Flat parallel checks → `CI OK` gate; security baseline; release automation if needed | Path filtering, dynamic sharding, runner probing, sub-gates |
| **Tier 2: Standard App** | Full-stack app, multi-package repo, Docker image build | `2–8 min` | `Detect Changes` (job-level) → domain parallel fan-out (`lint`, `typecheck`, `test`, `build`, `image`) → composite setup actions & cache → `CI OK` | Over-fragmented matrices when each test job is `< 2 min` |
| **Tier 3: Heavy / Monorepo** | Large monorepo, long-tail tests (`> 3 min` single job), or self-hosted runners | `> 8 min` (unoptimized) | `Pick runner` → `Detect Changes` → `Plan tests` + timing-balanced dynamic matrices + `Record test timings` → domain sub-gates (`Frontend`, `Backend`) → `CI Gate` → post-gate (`Release evidence`, `Notify`) + Merge Queue | Unbounded serial jobs, untrusted forks on self-hosted runners, unguarded empty matrices |

### Objective Escalation Triggers

- Add **job-level path filtering (`Detect Changes`)** only when total CI exceeds `5 min` or unrelated subsystems (e.g. docs vs Docker builds) waste significant compute.
- Add **dynamic test sharding (`Plan` → `Matrix`)** only when a single test job consistently exceeds `3 min` and can be split by file/package/suite.
- Add **domain sub-gates** (`Frontend`, `Backend` → `CI Gate`) when `CI Gate` would otherwise depend on `> 6` leaf jobs or multiple dynamic matrices.
- Add **dynamic runner selection (`Pick runner`)** when self-hosted runners exist and you need automatic fallback for offline runners or untrusted external fork PRs.
- Add **merge queue** when `strict` mode causes frequent branch-update churn (e.g. `> 10` PRs/day or CI `> 10 min`).

## 2. Parallel vs Serial Orchestration (Critical Path)

Every pipeline's wall-clock time is governed by its **critical path** (the longest serial chain from trigger to gate). Optimize in this order:

1. **Short cheap front gates first (Serial by design)**:
   - `Pick runner` (`~5s`) → `Detect Changes` (`~10s`). These prune unnecessary downstream compute before spinning up heavy VMs.
2. **Maximum safe fan-out in the middle (Parallel)**:
   - Split independent concerns (`lint`, `typecheck`, `unit tests`, `build`, `image build`) into parallel jobs instead of stacking them serially in one 10-minute job.
   - Keep fast feedback (`lint` / `typecheck` in `< 1 min`) decoupled from heavy jobs so developers see obvious errors immediately.
3. **Hierarchical convergence at the gate**:
   - Tier 1/2: All leaf jobs feed directly into `CI OK`.
   - Tier 3: Leaf jobs and matrices feed into domain sub-gates (`Frontend (React)`, `Backend (Go)`), which feed into a single top-level `CI Gate` configured in branch protection.
4. **Move non-blocking side effects after or beside the gate (Post-gate tail)**:
   - Recording test timings (`Record test timings`), collecting release evidence/attestations (`Release evidence`), and sending failure notifications (`Notify CI failure`) belong after or parallel-beside the gate so they never delay PR status feedback.

## 3. Diff Slicing & Timing-Balanced Test Sharding

When test suites become the critical path (`> 3 min`):

1. **Diff-aware selection (`Plan tests`)**:
   - Inspect changed files (`git diff --name-only $BASE...$HEAD`) and dependency graph (or package/suite mapping) to select only impacted test groups on PRs; run full suite on `main`, `merge_group`, or when shared infrastructure/config changes.
2. **Timing-balanced sharding (LPT bin-packing)**:
   - Read historical per-file or per-package test durations (from cache or committed baseline JSON) and greedily assign slowest tests first across `N` shards so all matrix jobs finish at nearly the same time.
3. **Timing feedback loop (`Record test timings`)**:
   - Upload each shard's JUnit/JSON timing artifact; a lightweight post-matrix job merges durations and refreshes the timing cache on `main` (or PRs if safe).
4. **Empty-matrix guard (Critical GitHub Actions pitfall)**:
   - GitHub Actions fails a workflow with a syntax/runtime error if `strategy.matrix` resolves to an empty array `[]`.
   - Always emit a boolean output (e.g. `has_unit: true/false`) alongside the JSON matrix array, gate the matrix job with `if: needs.plan.outputs.has_unit == 'true'`, and allow `skipped` in the downstream sub-gate.

## 4. Reuse & Deduplication Boundaries

Choose the lightest abstraction that eliminates duplication without hiding behavior:

| Need | Right Abstraction | Why |
| :--- | :--- | :--- |
| Multi-line build/test/lint logic | **`Makefile` / `Taskfile` / `scripts/`** | Developers run the exact same command locally (`make test`); YAML stays thin orchestration |
| Repeated environment setup + caching across jobs in one repo | **Composite Action** (`.github/actions/setup-*/action.yml`) | Reuses steps within a job without spawning extra VMs; shares runner filesystem & cache |
| Repeated full job / pipeline across workflows or repos | **Reusable Workflow** (`on: workflow_call`) | Reuses runner selection, permissions, secrets boundary, and multi-job graphs (e.g. `Pick runner`, release flow) |
| Expensive build output needed by test, scan, or image jobs | **Build-Once Artifact / Layer Cache** | Compile once, pass dist/binary via `actions/upload-artifact` or Docker Buildx cache (`type=gha` / registry cache) |

### Cache Hygiene Rules
- Warm shared caches on `main` (GitHub Actions caches created on a feature branch are invisible to other PRs; caches created on `main` are readable by all branches).
- Key caches on lockfile hash + OS + runtime version (`${{ runner.os }}-pnpm-${{ hashFiles('**/pnpm-lock.yaml') }}`).
- Never restore caches written by untrusted PRs inside privileged release or deploy jobs (`V6`).

## 5. Dynamic Runner Selection & Fork Fallback

When using self-hosted runners (especially in public or mixed-trust repositories):

1. Run a lightweight `Pick runner` job (`ubuntu-latest`, `~5s`) before main jobs.
2. Check **trust boundary first**: if `github.event_name == 'pull_request'` and `github.event.pull_request.head.repo.full_name != github.repository`, **unconditionally route to `ubuntu-latest`** (never expose self-hosted runners to fork PRs — `V3`).
3. For trusted internal refs, probe runner availability (e.g. GitHub API or label availability with short timeout); if healthy, emit the self-hosted runner JSON/label, otherwise gracefully fall back to `ubuntu-latest` and log the decision in `$GITHUB_STEP_SUMMARY`.
