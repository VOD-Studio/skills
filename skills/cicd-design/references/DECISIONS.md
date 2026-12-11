# CI/CD Decision Catalog (Key Forks vs Auto-Applied Baseline)

To avoid interrogating the user with 8–10 sequential questions, separate decisions into **Part A (Key Forks — ask at most 1–3 relevant items in one round)** and **Part B (Standard Baseline — apply automatically unless the user overrides)**.

---

## Part A: Key Forks (Ask Only What Applies & Is Unanswered)

Present all applicable forks together in **one round**, with the repo-specific recommendation first and concrete trade-offs grounded in Step 1 discovery.

### D1 Release & Versioning Model *(ask if repo has external consumers or no release flow yet)*
- **None (Git-only / rolling `main`)**: Best when consumers pull `main` directly and do not pin releases. Zero release maintenance.
- **Release PR (`release-please` / `changesets`)**: Accumulates releasable commits into a bot PR; merging the PR cuts the release. Best when humans control release cadence. *(Requires S2 strict/queue + S11 CI dispatch.)*
  - If chosen and repo is `0.x`, default to **SemVer pre-major** (`bump-minor-pre-major: true`, `bump-patch-for-minor-pre-major: true`: `feat`/`fix` → patch, `feat!` → minor; post-`1.0` standard SemVer). Note: graduating `0.x → 1.0.0` requires one temporary `"release-as": "1.0.0"` commit, removed right after release.
  - Alternatives: standard SemVer (`!` jumps to `1.0.0`), `always-bump-patch` (maintenance branches), or CalVer (`YYYY.MM.N`).
- **Continuous release (`semantic-release`)**: Releases on every merge to `main`. Best for libraries where downstream pins exact versions.
- **Manual tag (`v*`) / `workflow_dispatch`**: Best for infrequent releases or internal tools.

### D2 Merge Strategy *(ask when repo currently allows multiple strategies or conflicts with commit style)*
- **Merge commit**: Preserves every atomic commit in the PR as its own changelog entry. Recommended when `AGENTS.md` enforces atomic Conventional Commits. *(Trade-off: every commit in the PR must follow format; `BEGIN_COMMIT_OVERRIDE` unavailable.)*
- **Squash merge**: Collapses each PR into one commit titled from the PR title. Recommended for most teams wanting linear history and simple PR-title linting. *(Trade-off: drops intra-PR commit granularity.)*
- **Rebase merge**: Linear history preserving individual commits. *(Trade-off: rewrites commit SHAs on merge.)*
- *Enforcement*: Disable unselected merge methods in repo settings and enable `delete_branch_on_merge`.

### D3 Branch Protection Strictness & Bypass Balance *(ask when default branch is unprotected or changing policy)*
- **Strict + Admin PR-only bypass** (`strict: true`, `bypass_mode: pull_request`, direct push blocked): Recommended when CI `< 10 min` and merge frequency is low-to-moderate. Prevents S2 (stale release PR) and S3 (semantic conflicts) while letting admins unblock emergencies via PR.
- **Merge queue + No bypass** (`merge_group` enabled): Recommended for high merge frequency (`> 10` PRs/day) or slow CI (`> 10 min`) in org public/enterprise repos.
- **Strict + Admin `always` bypass** (allows direct push): Acceptable for solo-maintained repos wanting occasional fast direct pushes, paired with full post-merge CI on `main`.
- **Non-strict + Full post-merge CI**: Lowest friction for personal repos; accepts S2/S3 exposure until after merge.

### D4 Deployment / Runner / Scale Fork *(ask ONLY when repo deploys services, has self-hosted runners, or hits Tier 3 bottlenecks)*
- **Deployment (self-hosted services only)**:
  - Staging auto-deploy on `main` + Production manual approval via GitHub Environment required reviewers (default recommendation);
  - Progressive delivery (canary / blue-green / rolling with automated rollback);
  - GitOps (CI updates manifest repo; Argo CD / Flux reconciles).
  - Preview environments per PR (recommended for frontend/full-stack web apps).
- **Runners (when self-hosted runners exist)**:
  - Dynamic `Pick runner` (self-hosted for trusted internal refs; automatic fallback to `ubuntu-latest` for fork PRs and offline runners);
  - GitHub-hosted only (standard or larger runners).
- **Tier 3 Speedup Scope (when CI `> 8 min` or single test job `> 3 min`)**:
  - Confirm whether to invest in `Plan tests` + timing-balanced dynamic sharding + `Record test timings` now, or start with Tier 2 (`Detect Changes` + parallel fan-out + caching).

---

## Part B: Standard Engineering Baseline (Auto-Applied, Override-by-Exception)

State these concisely in the Step 3 proposal as **"Enabled by default (tell me if you want to change any)"**—do NOT burn Q&A rounds on them:

| Area | Default Baseline | Exception / Note |
| :--- | :--- | :--- |
| **Summary Gate** | Single required check (`CI OK` / `CI Gate`), `if: always()` | Tier 3 adds domain sub-gates feeding `CI Gate` |
| **PR Concurrency** | Cancel superseded PR runs (`cancel-in-progress: ${{ github.event_name == 'pull_request' }}`); never cancel `main` or release | Always enabled |
| **Post-Merge `main` CI** | Full run whenever bypass exists or `main` warms caches/releases; trimmed only under strict/queue + zero bypass | Derived automatically from D3 |
| **Auto-Merge** | Off by default (or patch-only Dependabot/Renovate PRs if requested) | Note: auto-merge never bypasses required checks |
| **Permissions & Pinning** | Top-level `permissions: contents: read`, `persist-credentials: false`, 40-char SHA-pinned Actions with `# vX.Y.Z`, explicit `timeout-minutes` | Non-negotiable security invariant |
| **Single-Source Versions** | Derive runtime version from `.nvmrc` / `go.mod` / `pyproject.toml`; tool versions from `Makefile` / `mise.toml` | Eliminates local-vs-CI drift |
| **Repo Security** | Enable GitHub `secret_scanning` + `secret_scanning_push_protection` | Add `govulncheck`/`npm audit`/Trivy/API diff when repo has runtime deps, images, or public APIs |
| **Dependency Updates** | Dependabot (or Renovate for monorepos) with 7-day `cooldown`, separate security updates, `ci` commit prefix for CI-only deps (non-releasing) and `deps` for runtime deps | Maintains SHA-pinned Actions automatically |
| **Release Safety (when building artifacts)** | Build from tag/SHA, draft → verify/smoke-test → publish, cosign digest signing + SBOM (add SLSA attestation for enterprise consumers), PR dry-run parity | Skip draft/signing when repo has no build artifacts (e.g. pure Git/Markdown release) |
| **Failure Notification** | Platform default (no custom webhook) for Tier 1; add deduplicated auto-issue for `schedule` workflows and optional IM webhook for team Tier 2/3 repos | User can opt out cleanly |
| **Channels & Backports** | Stable channel only, latest major only | Add `-rc.N` / `nightly` or `release/1.x` (`always-bump-patch`) only when external users require it |
