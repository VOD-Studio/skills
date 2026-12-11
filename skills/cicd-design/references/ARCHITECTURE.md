# CI/CD Architecture, Tiers & Efficiency Playbook

Match pipeline architecture to measured repository scale. Escalate to a higher tier only when an objective bottleneck justifies the added complexity. All patterns below are platform-agnostic; see [PLATFORMS.md](PLATFORMS.md) for GitLab/Gitee/Forgejo/generic mappings and [PATTERNS.md](PATTERNS.md) for GitHub Actions syntax.

## 1. Complexity Tiers (Right-Sizing)

| Tier | Repository Profile | Typical Wall-Clock | Recommended Architecture | Avoid |
| :--- | :--- | :--- | :--- | :--- |
| **Tier 1: Lightweight** | Docs/skills repo, small library, single-language CLI | `< 2 min` | Flat parallel checks → single summary gate (`CI OK`); security baseline; release automation if needed | Path filtering, dynamic sharding, runner probing, sub-gates |
| **Tier 2: Standard App** | Full-stack app, multi-package repo, container image build | `2–8 min` | Job-level change detection (`Detect Changes`) → domain parallel fan-out (`lint`, `typecheck`, `test`, `build`, `image`) → shared setup templates & cache → `CI OK` | Over-fragmented matrices when each test job is `< 2 min` |
| **Tier 3: Heavy / Monorepo** | Large monorepo, long-tail tests (`> 3 min` single job), or self-hosted runners | `> 8 min` (unoptimized) | `Pick runner` → `Detect Changes` → `Plan tests` + timing-balanced dynamic shards + `Record test timings` → domain sub-gates (`Frontend`, `Backend`) → `CI Gate` → post-gate (`Release evidence`, `Notify`) + Merge Queue / Merge Train | Unbounded serial jobs, untrusted forks on self-hosted runners, unguarded empty matrices |

### Objective Escalation Triggers

- Add **job-level path filtering (`Detect Changes` / `rules:changes`)** only when total CI exceeds `5 min` or unrelated subsystems (e.g. docs vs container builds) waste significant compute.
- Add **dynamic test sharding (`Plan` → `Matrix` / Dynamic Child Pipeline)** only when a single test job consistently exceeds `3 min` and can be split by file/package/suite.
- Add **domain sub-gates** (`Frontend`, `Backend` → `CI Gate`) when the top-level gate would otherwise depend on `> 6` leaf jobs or multiple dynamic matrices.
- Add **dynamic runner selection (`Pick runner`)** when self-hosted runners exist and you need automatic fallback for offline runners or untrusted external fork PRs/MRs.
- Add **Merge Queue / GitLab Merge Trains** when strict sync causes frequent branch-update churn (e.g. `> 10` PRs/day or CI `> 10 min`).

## 2. Parallel vs Serial Orchestration (Critical Path)

Every pipeline's wall-clock time is governed by its **critical path** (the longest serial dependency chain from trigger to gate). Optimize in this order:

1. **Short cheap front gates first (Serial by design)**:
   - `Pick runner` (`~5s`) → `Detect Changes` (`~10s`). These prune unnecessary downstream compute before spinning up heavy VMs/containers.
2. **Maximum safe fan-out in the middle (Parallel)**:
   - Split independent concerns (`lint`, `typecheck`, `unit tests`, `build`, `image build`) into parallel jobs instead of stacking them serially in one 10-minute job.
   - Keep fast feedback (`lint` / `typecheck` in `< 1 min`) decoupled from heavy jobs so developers see obvious errors immediately.
3. **Hierarchical convergence at the gate**:
   - Tier 1/2: All leaf jobs feed directly into `CI OK`.
   - Tier 3: Leaf jobs and shards feed into domain sub-gates (`Frontend`, `Backend`), which feed into a single top-level `CI Gate` configured in branch protection.
4. **Move non-blocking side effects after or beside the gate (Post-gate tail)**:
   - Recording test timings (`Record test timings`), collecting release evidence/attestations (`Release evidence`), and sending failure notifications (`Notify CI failure`) belong after or beside the gate so they never delay PR/MR feedback.

## 3. Diff Slicing & Timing-Balanced Test Sharding

When test suites dominate the critical path (`> 3 min`):

1. **Diff-aware selection (`Plan tests`)**:
   - Inspect changed files (`git diff --name-only $BASE...$HEAD`) and dependency graph (or package/suite mapping) to select only impacted test groups on PRs/MRs; run the full suite on `main`, merge queue / merge train, or when shared config/infrastructure changes.
2. **Timing-balanced sharding (LPT bin-packing)**:
   - Read historical per-file or per-package test durations (from cache or a committed baseline JSON) and greedily assign slowest tests first across `N` shards so all shards finish at nearly the same time.
3. **Timing feedback loop (`Record test timings`)**:
   - Upload each shard's JUnit/JSON timing artifact; a lightweight post-matrix job merges durations and refreshes the timing cache on `main`.
4. **Empty-matrix guard**:
   - On engines where an empty dynamic matrix crashes the workflow (e.g. GitHub Actions `fromJSON('[]')`), always emit a boolean flag (`has_unit: true/false`), guard the matrix job with `if: has_unit == 'true'`, and allow `skipped` in the downstream gate. On GitLab, emit a lightweight no-op child pipeline or skip the trigger cleanly.

## 4. Reuse & Deduplication Boundaries

Choose the lightest abstraction that eliminates duplication without hiding behavior:

| Need | Right Abstraction | Why |
| :--- | :--- | :--- |
| Multi-line build/test/lint logic | **`Makefile` / `Taskfile` / `scripts/`** | Developers run the exact same command locally (`make test`); pipeline YAML stays thin and portable across CI engines |
| Repeated environment setup + caching across jobs in one repo | **Composite Action** (GitHub/Forgejo) / **`extends:` & `!reference`** (GitLab) / **Pinned base image** (Gitee/Generic) | Reuses steps without spawning extra VMs; shares runner filesystem & cache |
| Repeated full job or workflow across repos | **Reusable Workflow (`workflow_call`)** / **GitLab `include:` & CI/CD Components** / **Jenkins Shared Library** | Standardizes runner selection, permissions, secrets boundaries, and multi-job release flows |
| Expensive build output needed by test, scan, or image jobs | **Build-Once Artifact / Layer Cache** | Compile once, pass artifacts or Buildx registry/CI layer cache downstream |

### Cache Hygiene Rules
- Warm shared caches on the default branch (`main`) so feature branches inherit warm caches on their very first run.
- Key caches on lockfile hash + OS + runtime version.
- Never restore caches written by untrusted PRs/MRs inside privileged release or deploy jobs (`V6`).

## 5. Dynamic Runner Selection & Fork Fallback

When using self-hosted runners (especially in public or mixed-trust repositories):

1. Run a lightweight `Pick runner` step/job on a hosted/ephemeral runner (`~5s`) before main jobs.
2. Enforce the **trust boundary first**: if the event is a PR/MR from an external fork, **unconditionally route to isolated hosted/ephemeral runners** (never expose persistent or internal-network self-hosted runners to untrusted fork code — `V3`).
3. For trusted internal refs, probe self-hosted availability with a short timeout; if healthy, select self-hosted runners, otherwise fall back gracefully to hosted runners and record the choice in the run summary.
