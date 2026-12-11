# CI/CD Decision Catalog (Key Forks vs Auto-Applied Baseline)

Separate decisions into **Part A (Key Forks — ask at most 1–3 relevant items in one round)** and **Part B (Standard Baseline — apply automatically unless the user overrides)**.

---

## Part A: Key Forks (Ask Only What Applies & Is Unanswered)

Present all applicable forks together in **one round**, with the repo-specific recommendation first and trade-offs grounded in Step 1 discovery.

### D1 Release & Versioning Model *(ask if repo has external consumers or no release flow yet)*
- **None (Git-only / rolling `main`)**: Best when consumers pull `main` directly and do not pin releases. Zero release maintenance.
- **Release PR/MR (`release-please` / `changesets`)**: Accumulates releasable commits into a bot PR/MR; merging it cuts the release. Best when humans control release cadence. *(Requires S2 strict/queue/train + S11 bot CI trigger.)*
  - For brand-new `0.x` repos, default to **SemVer pre-major** (`bump-minor-pre-major: true`, `bump-patch-for-minor-pre-major: true`, **and explicit `"initial-version": "0.1.0"`** so `release-please` does not jump straight to `1.0.0` on the first release). Graduating `0.x → 1.0.0` uses one temporary `"release-as": "1.0.0"` commit, removed right after release.
  - Alternatives: standard SemVer (`!` jumps to `1.0.0`), `always-bump-patch` (maintenance branches), or CalVer (`YYYY.MM.N`).
- **Continuous release (`semantic-release`)**: Releases automatically on every qualifying merge to `main`. Best for libraries with pinned downstream consumers (works on GitHub, GitLab, Gitee via plugins).
- **Manual tag (`v*`) / manual trigger**: Best for infrequent releases or internal tools.

### D2 Merge Strategy *(ask when repo currently allows multiple strategies or conflicts with commit style)*
- **Merge commit**: Preserves every atomic commit in the PR/MR as its own changelog entry. Recommended when `AGENTS.md` enforces atomic Conventional Commits. *(Trade-off: every commit in the PR/MR must follow format.)*
- **Squash merge**: Collapses each PR/MR into one commit titled from the PR/MR title. Recommended for teams preferring linear history and simple PR-title linting.
- **Rebase / Fast-forward merge**: Linear history preserving individual commits (rewrites SHAs on rebase).
- *Enforcement*: Disable unselected merge methods in platform settings and enable auto-deletion of merged source branches.

### D3 Branch Protection Strictness & Bypass Balance *(ask when default branch is unprotected or changing policy)*
- **Strict sync + Admin PR-only bypass** (direct push blocked): Recommended when CI `< 10 min` and merge frequency is low-to-moderate. Prevents S2 (stale release PR) and S3 (semantic conflicts) while letting admins unblock emergencies via PR/MR.
- **Merge Queue (GitHub) / Merge Trains (GitLab) + No bypass**: Recommended for high merge frequency (`> 10` PRs/day) or slow CI (`> 10 min`).
- **Strict + Admin direct-push bypass**: Acceptable for solo-maintained repos wanting occasional fast direct pushes, paired with full post-merge CI on `main`.
- **Non-strict + Full post-merge CI**: Lowest friction for personal repos; accepts S2/S3 exposure until after merge.

### D4 Deployment / Runner / Scale Fork *(ask ONLY when repo deploys services, has self-hosted runners, or hits Tier 3 bottlenecks)*
- **Deployment (self-hosted services only)**:
  - Staging auto-deploy on `main` + Production manual approval (GitHub Environment reviewers / GitLab manual protected job);
  - Progressive delivery (canary / blue-green / rolling with automated rollback);
  - GitOps (CI updates manifest repo; Argo CD / Flux reconciles);
  - Preview environments per PR/MR (recommended for frontend/full-stack web apps).
- **Runners (when self-hosted runners exist)**:
  - Dynamic `Pick runner` / isolated runner pools (self-hosted for trusted internal refs; isolated hosted/ephemeral runners for fork PRs/MRs and outages);
  - Hosted runners only.
- **Tier 3 Speedup Scope (when CI `> 8 min` or single test job `> 3 min`)**:
  - Confirm whether to invest in `Plan tests` + timing-balanced dynamic sharding + `Record test timings` now, or start with Tier 2 (`Detect Changes` + parallel fan-out + caching).

---

## Part B: Standard Engineering Baseline (Auto-Applied, Override-by-Exception)

Present these concisely in Step 3 as **"Enabled by default (tell me if you want to override any)"**—do NOT burn Q&A rounds on them:

| Area | Default Baseline | Exception / Note |
| :--- | :--- | :--- |
| **Summary Gate** | Single required check (`CI OK` / `CI Gate`) evaluating every upstream job | Tier 3 adds domain sub-gates feeding `CI Gate` |
| **PR/MR Cancellation** | Cancel superseded PR/MR runs (`concurrency` / `interruptible: true`); never cancel `main` or release | Always enabled |
| **Post-Merge `main` CI** | Full run whenever bypass exists or `main` warms caches/releases; trimmed only under strict/queue + zero bypass | Derived automatically from D3 |
| **Auto-Merge** | Off by default (or patch-only dependency update PRs/MRs if requested) | Auto-merge never bypasses required checks |
| **Permissions & Pinning** | Minimal read-only default token, `persist-credentials: false`, SHA/digest-pinned actions/images/templates, explicit job timeouts | Non-negotiable security invariant |
| **Single-Source Versions & Local Parity** | Runtime versions from `.nvmrc` / `go.mod` / `pyproject.toml`; build/test commands in `Makefile` / `scripts/` | Prevents local-vs-CI drift and CI vendor lock-in |
| **Repo Security** | Native secret scanning + push protection (or `gitleaks` if native scanning is unavailable); add vuln/container/API scans when repo has runtime deps, images, or public APIs | Low/zero friction on public repos |
| **Dependency Updates** | Dependabot or Renovate (Renovate preferred on GitLab/Gitee/monorepos) with 7-day `cooldown`, separate security group, `ci` commit prefix for CI-only deps (non-releasing) | Keeps pinned SHAs/digests fresh automatically |
| **Release Safety (when shipping artifacts)** | Build from tag/SHA, draft → verify/smoke-test → publish, digest signing + SBOM (+ provenance for enterprise consumers), PR dry-run parity | Skip draft/signing when repo ships no build artifacts |
| **Failure Notification** | Platform default for Tier 1; deduplicated auto-issue for `schedule` jobs; optional IM webhook for team Tier 2/3 repos | User can opt out cleanly |
| **Channels & Backports** | Stable channel only, latest major only | Add `-rc.N` / `nightly` or `release/1.x` (`always-bump-patch`) only when external users need them |
