# CI/CD Audit Checklist (Security, Logic & Efficiency)

Rank every concrete finding as **P0** (critical security flaw, data/release corruption, or broken required gate), **P1** (high-impact reliability/release risk or primary speed bottleneck), or **P2** (engineering debt / hygiene). Always attach evidence (file path + line, `gh api` output, or `gh run view` timings).

## Part A: Security & Supply-Chain Vulnerabilities (`V1–V8`)

### V1 Script Injection via Untrusted Contexts — **P0**
- **Risk**: Interpolating untrusted inputs (`github.event.pull_request.title`, `.body`, `.head.ref`, `.head.label`, `github.event.issue.title`, `github.event.comment.body`, commit messages) directly inside `${{ ... }}` in `run:` enables arbitrary shell command injection.
- **Check**: Search `.github/workflows` and `.github/actions` for `${{ github.event.` inside `run:` blocks.
- **Fix**: Bind untrusted values through `env:` variables and quote them (`"$VAR"`).

### V2 Unsafe `pull_request_target` / `workflow_run` Checkout — **P0**
- **Term**: Pwn request
- **Risk**: Checking out PR head code and executing scripts/builds inside `pull_request_target` or `workflow_run` exposes write tokens and repository secrets to external forks.
- **Check**: Inspect triggers for `pull_request_target` or `workflow_run` paired with `actions/checkout` referencing PR head SHA/ref.
- **Fix**: Run untrusted code strictly under `pull_request` (read-only token, no secrets); pass data-only artifacts to a separate privileged workflow if write actions (e.g. PR comments) are needed.

### V3 External Fork PRs on Self-Hosted Runners — **P0**
- **Risk**: Fork PR code executing on a persistent or internal-network self-hosted runner can steal host credentials, pivot into private networks, or poison subsequent jobs.
- **Check**: Any job triggered by `pull_request` using `runs-on: self-hosted` (or custom labels) on a public repo without fork filtering.
- **Fix**: Use GitHub-hosted runners for public PRs, or add a `Pick runner` gate that forces `ubuntu-latest` whenever `head.repo.full_name != github.repository`.

### V4 Over-Broad Token Permissions & Credential Persistence — **P1**
- **Risk**: Omitting top-level `permissions` inherits repository default (sometimes `write-all`); `actions/checkout` persists `GITHUB_TOKEN` in `.git/config` by default.
- **Check**: Top-level `permissions` in every workflow; `persist-credentials: false` on checkout steps that do not push.
- **Fix**: Set top-level `permissions: contents: read`, elevate only specific jobs, and set `persist-credentials: false`.

### V5 Unpinned Third-Party Actions — **P1**
- **Risk**: Mutable tags (`@v4`, `@main`) can be silently retargeted in a supply-chain compromise (and stale majors trigger runtime deprecation failures).
- **Check**: `uses:` lines referencing non-local actions without a 40-char commit SHA.
- **Fix**: Pin every third-party Action to a 40-char commit SHA with a `# vX.Y.Z` version comment, maintained via Dependabot/Renovate.

### V6 Cache Poisoning Across Trust Boundaries — **P1**
- **Risk**: Untrusted PRs poisoning shared caches, or privileged release/deploy jobs consuming caches produced by untrusted refs.
- **Check**: Cache keys shared across branches or restored inside release/deploy workflows.
- **Fix**: Scope cache writes cleanly; disable untrusted cache restoration in release/signing jobs.

### V7 Missing Secret Scanning & Push Protection — **P1**
- **Risk**: Accidental token/key leaks go unnoticed on public or private repositories.
- **Check**: `gh api repos/{owner}/{repo} --jq '.security_and_analysis'` (`secret_scanning`, `secret_scanning_push_protection`).
- **Fix**: Enable GitHub secret scanning + push protection (or add `gitleaks` where native scanning is unavailable).

### V8 Missing Job Timeouts (`timeout-minutes`) — **P2**
- **Risk**: Hung tests or deadlocked network calls burn runner minutes for GitHub's 6-hour default before failing.
- **Check**: Jobs lacking `timeout-minutes`.
- **Fix**: Set explicit `timeout-minutes` on every job (typically 2–3× normal duration, e.g. `10`–`30`).

---

## Part B: Merge, Concurrency & Release Logic (`S1–S16`)

### S1 Release Built from Moving Branch — **P0**
- **Term**: Mutable build ref
- **Risk**: New PRs merge into `main` while a release runs; checking out `main` packages unreleased code not in the changelog.
- **Check**: Release checkout uses `ref: refs/tags/<tag>` or exact SHA; release `concurrency` groups by tag with `cancel-in-progress: false`.

### S2 Stale Release PR Merged — **P1**
- **Term**: Stale release PR
- **Risk**: Merging a `release-please` / `changesets` PR before it regenerates after recent merges drops commits (or a `!` breaking bump) from version and changelog.
- **Check**: Ruleset `strict_required_status_checks_policy` or merge queue enabled.

### S3 Semantic Merge Conflict — **P1**
- **Risk**: Two PRs pass independently against an older `main`, then break when combined.
- **Check**: Same as S2 (`strict` or merge queue), plus post-merge CI on `main`.

### S4 Post-Merge CI Redundancy vs Safety Net — **P2**
- **Check**: Post-merge CI on `main` is redundant ONLY if all 3 hold: (1) `strict` or merge queue enabled, (2) zero bypass actors can skip checks or push directly, (3) `main` is not needed to warm caches, badges, or deploy. Otherwise keep `main` CI (full or trimmed to cache/release).

### S5 Unchecked Bypass / Unprotected Default Branch — **P0/P1**
- **Term**: Bypass (distinct from auto-merge)
- **Check**: `rulesets` (`bypass_actors`, `bypass_mode`) or legacy `protection` (`enforce_admins`). Prefer `bypass_mode: pull_request` over `always` (which allows direct push).

### S6 Superseded PR Runs Not Cancelled — **P2**
- **Check**: `concurrency.group` includes PR number and `cancel-in-progress: ${{ github.event_name == 'pull_request' }}` (never cancel `main` or release runs).

### S7 Workflow-Level Path Filter Leaves Required Check Pending Forever — **P0**
- **Risk**: `on.pull_request.paths` skips the entire workflow so required checks never report.
- **Check**: Any required-check workflow declaring `paths` or `paths-ignore`.
- **Fix**: Move filtering to a job-level `Detect Changes` job and accept `skipped` in the `CI OK` summary gate.

### S8 Pending Run Replaced on Concurrency Group — **P1**
- **Risk**: GitHub keeps at most 1 running + 1 pending run per concurrency group; newer runs silently replace the pending one even when `cancel-in-progress: false`.
- **Check**: Whether one-shot actions (creating releases, deploying) self-heal on the next run (e.g., `release-please` `autorelease: pending` label or idempotent scripts).

### S9 CI Green, Release Red (Dry-Run Parity Gap) — **P1**
- **Risk**: Tool patch drift (`check-latest`), missing cache, signing/OIDC, registry push/digest verification, tag checkout, or GitHub API eventual consistency only surface during real release.
- **Check**: PR dry-run executes the exact same command/script as release minus sign/push (and pushes to local `registry:2` service container for multi-arch image digest verification).

### S10 Half-Failed Release Not Idempotent — **P1**
- **Check**: Draft-first release, refusal to overwrite already-published releases, and `workflow_dispatch` retry entrypoint taking `tag`.

### S11 Bot PRs Do Not Trigger CI (`GITHUB_TOKEN` Limitation) — **P0**
- **Risk**: PRs created/updated by `GITHUB_TOKEN` (e.g. `release-please`) do not trigger `on: pull_request`, blocking merge when required checks are enabled.
- **Check**: Whether release workflow dispatches CI via `gh workflow run ... --ref <branch>` (with `workflow_dispatch` on CI) or uses a GitHub App token.

### S12 Unmarked Breaking Changes — **P2**
- **Check**: Versioning strategy (`D2`) and optional API diff checks (`apidiff`, `oasdiff`, `api-extractor`) for public contracts.

### S13 Version / Tag Collision — **P1**
- **Check**: Release concurrency grouped per tag; immutable published releases; floating container tags (`latest`, `1.2`) verified against the exact same digest as the version tag.

### S14 Untrusted Fork PR Exposure — **P0**
- **Check**: Covered jointly by `V2`, `V3`, and `V4`.

### S15 Flaky Tests — **P1**
- **Check**: Same commit passing only on rerun in `gh run list`. Fix root cause or quarantine + track with an issue; never enable global blind retries that hide races.

### S16 Silent Scheduled Workflow Failures — **P2**
- **Check**: `schedule` workflows lacking notification or deduplicated auto-issue creation.

---

## Part C: Efficiency & Engineering Anti-Patterns (`E1–E6`)

### E1 Serial Monolith Job Hiding Parallelism — **P1**
- **Check**: Single job running lint + typecheck + build + tests serially for `> 4 min`.
- **Fix**: Fan out independent checks in parallel behind `Detect Changes`.

### E2 Unsharded Long-Tail Test Suite — **P1**
- **Check**: Single test job taking `> 3 min` and dominating the critical path in `gh run view --json jobs`.
- **Fix**: Introduce `Plan tests` + timing-balanced dynamic matrix (with empty-matrix guard) + `Record test timings`.

### E3 Redundant Setup / Build Across Jobs — **P2**
- **Check**: Copy-pasted checkout/runtime/install/cache blocks in `>= 3` jobs, or compiling identical artifacts multiple times.
- **Fix**: Extract Composite Action (`.github/actions/setup-*`) or pass built artifacts / Buildx cache between jobs.

### E4 Workflow-Embedded Mega-Scripts (No Local Parity) — **P2**
- **Check**: `> 30` lines of business/build shell embedded inside YAML `run:` blocks that developers cannot execute locally.
- **Fix**: Move logic into `Makefile`, `Taskfile`, or `scripts/`; YAML invokes one-line entrypoints.

### E5 Flat Gate Overload — **P2**
- **Check**: Top-level `CI OK` depending on `> 6` leaf jobs/matrices, making failure triage noisy.
- **Fix**: Group into domain sub-gates (`Frontend`, `Backend`) feeding a single top-level `CI Gate`.

### E6 Poor Observability (No Step Summary / Unclear Skip State) — **P2**
- **Check**: Multi-job or release workflows producing zero `$GITHUB_STEP_SUMMARY` output (developers must dig through logs to see which shards ran, which runner was picked, or why checks were skipped).
- **Fix**: Write concise Markdown summaries to `$GITHUB_STEP_SUMMARY` in planner, runner-picker, gate, and release jobs.
