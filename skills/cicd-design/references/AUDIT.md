# CI/CD Audit Checklist (Security, Logic & Efficiency)

Rank every concrete finding as **P0** (critical security flaw, data/release corruption, or broken required gate), **P1** (high-impact reliability/release risk or primary speed bottleneck), or **P2** (engineering debt / hygiene). Always attach evidence (file path + line, API output, or real job timings).

## Part A: Security & Supply-Chain Vulnerabilities (`V1–V8`)

### V1 Script Injection via Untrusted Metadata — **P0**
- **Risk**: Interpolating untrusted PR/MR metadata (title, body, branch name, issue/comment text, commit message) directly into shell scripts (`${{ github.event.* }}` in GitHub `run:`, or unquoted `$CI_MERGE_REQUEST_TITLE` / `$GITEE_PULL_REQUEST_TITLE` in `eval`/shell) enables arbitrary command execution.
- **Check**: Scan pipeline files and helper actions for direct untrusted metadata interpolation inside shell commands.
- **Fix**: Pass untrusted values through environment variables and always quote them (`"$VAR"`), or parse via JSON stdin (`jq`).

### V2 Privileged Execution of Untrusted Fork Code — **P0**
- **Term**: Pwn request
- **Risk**: Checking out and executing fork PR/MR code inside a privileged trigger (`pull_request_target` / `workflow_run` on GitHub, or unprotected secret-bearing pipelines on GitLab/Gitee) leaks write tokens and deployment secrets.
- **Check**: Inspect privileged triggers for PR head checkouts or secret exposure on external fork events.
- **Fix**: Run untrusted code strictly in read-only, secret-free PR/MR contexts; transfer data-only artifacts if a separate privileged job must post comments/labels.

### V3 External Fork PRs/MRs on Self-Hosted Runners — **P0**
- **Risk**: Fork code running on persistent or internal-network self-hosted runners can exfiltrate host credentials, pivot into private networks, or poison later builds.
- **Check**: Public/mixed-trust PR/MR jobs targeting self-hosted runners without fork isolation.
- **Fix**: Use ephemeral hosted runners for public PRs/MRs, or enforce a `Pick runner` / runner-tag trust boundary isolating fork code.

### V4 Over-Broad Token Permissions & Credential Persistence — **P1**
- **Risk**: Default `write-all` tokens, overly permissive `CI_JOB_TOKEN` cross-project access, or persisted git credentials inside checkout directories expand blast radius.
- **Check**: Top-level `permissions` (GitHub/Forgejo), `CI_JOB_TOKEN` allowlist (GitLab), `persist-credentials: false`, and minimal secret scoping per job.
- **Fix**: Default to read-only permissions, elevate only specific jobs, disable unnecessary credential persistence, and restrict release credentials to protected branches/tags/environments.

### V5 Unpinned Third-Party Actions, Templates & Images — **P1**
- **Risk**: Mutable references (`@v4`, `@main`, `:latest`, floating `include: ref: main`) can be silently compromised or break builds via upstream runtime deprecations.
- **Check**: Third-party Actions without 40-char commit SHAs, CI container images without `@sha256:` digests, or GitLab `include:` templates tracking mutable branches.
- **Fix**: Pin Actions to 40-char SHAs with `# vX.Y.Z` comments, pin critical build/release images by digest, and keep pins fresh via automated dependency updates.

### V6 Cache Poisoning Across Trust Boundaries — **P1**
- **Risk**: Untrusted PRs/MRs corrupting shared caches, or privileged release/deploy jobs restoring caches built by untrusted branches.
- **Check**: Shared cache keys writable by untrusted refs or restored in release/signing pipelines.
- **Fix**: Isolate untrusted cache writes and disable untrusted cache restoration in release/deploy jobs.

### V7 Missing Secret Scanning & Push Protection — **P1**
- **Risk**: Hardcoded API keys or private credentials land in Git history unnoticed.
- **Check**: Platform native secret scanning & push protection settings (or `gitleaks` / `trufflehog` in CI on platforms without native push protection).
- **Fix**: Enable native secret scanning + push protection (GitHub/GitLab) or add a lightweight `gitleaks` check on PRs/MRs.

### V8 Missing Job Timeouts — **P2**
- **Risk**: Deadlocked tests or hung network calls waste runner quota until platform defaults (often 1–6 hours).
- **Check**: Jobs lacking explicit `timeout-minutes` (GitHub/Forgejo) or `timeout:` (GitLab/Gitee/Jenkins).
- **Fix**: Set explicit timeouts on every job (~2–3× normal runtime, e.g. `10`–`30` min).

---

## Part B: Merge, Concurrency & Release Logic (`S1–S16`)

### S1 Release Built from Moving Branch — **P0**
- **Risk**: New PRs/MRs merge into `main` during a release build; checking out `main` packages code absent from the changelog.
- **Check**: Release checks out `refs/tags/<tag>` or exact SHA; release concurrency groups per tag with cancellation disabled.

### S2 Stale Release PR/MR Merged — **P1**
- **Risk**: Merging a `release-please` / `changesets` PR before it regenerates after recent merges omits commits (or `!` breaking bumps) from version and changelog.
- **Check**: Branch protection strict up-to-date sync, GitHub Merge Queue, or GitLab Merge Trains enabled.

### S3 Semantic Merge Conflict — **P1**
- **Risk**: Two PRs/MRs pass independently on an older `main` and break once combined.
- **Check**: Same as S2 (`strict` / merge queue / merge train) plus post-merge CI on `main`.

### S4 Post-Merge CI Redundancy vs Safety Net — **P2**
- **Check**: Post-merge CI on `main` is redundant ONLY when all 3 hold: (1) strict sync or merge queue/train enabled, (2) zero bypass actors can skip checks or push directly, (3) `main` is not needed for cache warming, badges, or deployment.

### S5 Unchecked Bypass / Unprotected Default Branch — **P0/P1**
- **Check**: Rulesets / protected branch settings (`bypass_actors`, `bypass_mode`, allowed pushers). Prefer PR-only emergency bypass over direct-push bypass.

### S6 Superseded PR/MR Runs Not Cancelled — **P2**
- **Check**: `concurrency` + `cancel-in-progress` (GitHub/Forgejo) or `interruptible: true` + `auto_cancel_pending_pipelines` (GitLab) active on PRs/MRs only—never cancelling `main` or releases.

### S7 Pipeline-Level Path Filter Leaves Required Check Pending Forever — **P0**
- **Risk**: Filtering at the entire workflow/pipeline trigger level (`on.pull_request.paths`) prevents required checks from reporting at all.
- **Check**: Required-check workflows using top-level `paths` / `paths-ignore`.
- **Fix**: Move path detection to a job-level `Detect Changes` job (or GitLab `rules:changes` with an always-run gate) and accept `skipped` in the summary gate.

### S8 Pending Run Replaced on Concurrency Group — **P1**
- **Risk**: Engines keeping at most 1 running + 1 pending run per concurrency group silently drop superseded queued runs even when cancellation is off.
- **Check**: Ensure one-shot release/deploy actions self-heal on the next run (e.g. `release-please` pending label or idempotent deployment scripts).

### S9 CI Green, Release Red (Dry-Run Parity Gap) — **P1**
- **Risk**: Tool patch drift, missing cache, signing/OIDC, container registry digest verification, tag checkout, or API eventual consistency only appear during real release.
- **Check**: PR/MR dry-run executes the exact same build/package script as release minus sign/push (using a local `registry:2` service container for multi-arch image digest verification).

### S10 Half-Failed Release Not Idempotent — **P1**
- **Check**: Draft/candidate-first release, refusal to overwrite published releases, and manual retry trigger accepting `tag`.

### S11 Bot PRs/MRs Do Not Trigger CI — **P0**
- **Risk**: PRs/MRs opened by default CI tokens (`GITHUB_TOKEN`, restricted bot tokens) do not trigger pre-merge CI, blocking merge under required checks.
- **Check**: Explicit CI dispatch (`gh workflow run` + `workflow_dispatch`), GitHub App token, or GitLab Project Access Token.

### S12 Unmarked Breaking Changes — **P2**
- **Check**: SemVer strategy (`D1`) and optional API diff checks (`apidiff`, `oasdiff`, `api-extractor`) for public contracts.

### S13 Version / Tag Collision — **P1**
- **Check**: Per-tag release concurrency; immutable published releases; floating container tags (`latest`, `1.2`) verified against the exact same digest as the version tag.

### S14 Untrusted Fork PR/MR Exposure — **P0**
- **Check**: Covered jointly by `V2`, `V3`, and `V4`.

### S15 Flaky Tests — **P1**
- **Check**: Same commit passing only on rerun. Fix root cause or quarantine + track via issue; avoid global blind retries that hide races.

### S16 Silent Scheduled Pipeline Failures — **P2**
- **Check**: Scheduled jobs lacking failure notification or deduplicated auto-issue creation.

---

## Part C: Efficiency & Engineering Anti-Patterns (`E1–E6`)

### E1 Serial Monolith Job Hiding Parallelism — **P1**
- **Check**: Single job running lint + typecheck + build + tests serially for `> 4 min`.
- **Fix**: Fan out independent checks in parallel behind `Detect Changes`.

### E2 Unsharded Long-Tail Test Suite — **P1**
- **Check**: Single test job taking `> 3 min` and dominating the critical path in real job timings.
- **Fix**: Add `Plan tests` + timing-balanced dynamic sharding (`Matrix` / Dynamic Child Pipeline) + `Record test timings`.

### E3 Redundant Setup / Build Across Jobs — **P2**
- **Check**: Copy-pasted setup/install/cache blocks in `>= 3` jobs, or compiling identical artifacts multiple times.
- **Fix**: Extract shared setup abstractions (`Composite Action` / GitLab `extends:` / pinned image) and pass built artifacts or layer caches downstream.

### E4 Pipeline-Embedded Mega-Scripts (No Local Parity) — **P2**
- **Check**: `> 30` lines of complex build/test shell embedded in YAML that developers cannot run locally (also creates vendor lock-in).
- **Fix**: Move logic into `Makefile`, `Taskfile`, or `scripts/`; YAML invokes one-line entrypoints.

### E5 Flat Gate Overload — **P2**
- **Check**: Top-level gate depending on `> 6` leaf jobs/shards, making triage noisy.
- **Fix**: Group into domain sub-gates (`Frontend`, `Backend`) feeding a single top-level `CI Gate`.

### E6 Poor Observability (No Run Summary / Unclear Skip State) — **P2**
- **Check**: Multi-job or release pipelines producing no concise run summary (hard to see which shards ran, which runner was picked, or why jobs were skipped).
- **Fix**: Emit concise Markdown/text summaries (`$GITHUB_STEP_SUMMARY`, GitLab job reports/artifacts, or gate summary output).
