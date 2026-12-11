# CI/CD Glossary (Colloquial → Standard Terms)

Map user descriptions to standard terminology and explain briefly in the user's language.

| Colloquial Description | Standard Term | One-Line Explanation |
| :--- | :--- | :--- |
| Checks before merging a PR | **Pre-merge CI** (`pull_request`) | GitHub tests the simulated merge commit (`refs/pull/N/merge`), not just the branch tip |
| CI runs again after merge | **Post-merge CI** (`push` to `main`) | Verifies the final `main` tree, warms shared caches, or triggers release/deploy |
| Must pass before merge | **Required status checks** (branch protection / ruleset) | Enforces green checks before merging |
| Branch must be up to date with `main` | **Strict mode** (`strict_required_status_checks_policy`) | Blocks merging behind-`main` PRs until updated and re-tested |
| Queue PRs and test stacked merges | **Merge queue** (`merge_group`) | Platform tests queued PRs sequentially on combined states before landing |
| Force merge without waiting for CI | **Bypass** (`bypass_actors`, `bypass_mode`) | Overrides protection (`pull_request` vs `always`); distinct from auto-merge |
| Merge automatically once green | **Auto-merge** | Platform merges only after all required checks and approvals pass |
| Stop old CI when pushing new commits | **Cancel superseded runs** (`concurrency` + `cancel-in-progress`) | Cancels in-flight runs for the same PR only |
| Only run checks for changed code | **Incremental CI / Job-level path filtering (`Detect Changes`)** | Skips unaffected subsystems inside jobs without hiding required checks (`S7`) |
| Split slow tests across parallel runners | **Test sharding / Dynamic matrix (LPT balancing)** | Planner slices tests by diff + historical timings into balanced matrix jobs |
| Empty test list crashes workflow | **Empty-matrix guard** | Conditional `if: has_suite == 'true'` prevents `fromJSON('[]')` failure |
| Longest chain determining total CI time | **Critical path** | Longest serial dependency chain from trigger to gate; target this first when optimizing |
| Group domain checks before top gate | **Hierarchical summary gates** | Domain sub-gates (`Frontend`, `Backend`) converge into one required `CI Gate` |
| Pick self-hosted vs hosted runner safely | **Dynamic runner selection (`Pick runner`)** | Routes trusted refs to self-hosted runners and falls back to `ubuntu-latest` on fork PRs or outages |
| Compile once, reuse everywhere | **Build-once / Artifact & layer cache sharing** | Eliminates duplicate builds across test, scan, and image jobs |
| Share steps vs share whole jobs | **Composite Action** vs **Reusable Workflow (`workflow_call`)** | Composite Action reuses steps inside a job; Reusable Workflow reuses complete jobs/permissions |
| Summary report shown on the run page | **Job Step Summary (`$GITHUB_STEP_SUMMARY`)** | Markdown summary rendered directly on the GitHub Actions run overview |
| Two green PRs break when combined | **Semantic / logical merge conflict** | No Git conflict, but combined behavior fails; prevented by `strict` or merge queue |
| Release PR missing recent commits | **Stale release PR** | Merged before `release-please`/`changesets` regenerated version & changelog |
| Merge a bot PR to cut a release | **Release PR flow** (`release-please`, `changesets`) | Accumulates releasable commits into a PR; merging is the release decision |
| Release on every merge to `main` | **Continuous release** (`semantic-release`) | Cuts a version automatically on every qualifying merge |
| Downgrade bumps before `1.0` | **Pre-major SemVer rules** (`bump-minor-pre-major`) | Before `1.0`, `feat` bumps patch and `feat!` bumps minor |
| Force a specific next version | **Version override** (`Release-As:` / `release-as`) | Overrides computed SemVer once (must be removed if in config) |
| Green PR CI, failing release | **Dry-run parity gap / environment drift** | Release diverges from PR dry-run in tooling, signing, registry push, or checkout ref |
| Safe to rerun a failed release | **Idempotent / retryable release** | Draft-first release that refuses to overwrite published versions |
| Sign content hash, not mutable tag | **Sign by digest** | Tags can move; cryptographic digests are immutable |
| Proof of who built an artifact from what commit | **Provenance (SLSA) / Attestation** | Verifiable build-origin metadata attached to artifacts |
| Bot PR does not trigger CI | **`GITHUB_TOKEN` workflow suppression** | Dispatch CI via `gh workflow run` + `workflow_dispatch`, or use a GitHub App token |
| Untrusted PR injects shell commands | **Script injection (`V1`)** | Direct `${{ github.event.* }}` interpolation inside `run:` instead of `env:` |
| External fork PR gets repo secrets | **Pwn request (`pull_request_target` / `V2`)** | Executing untrusted fork code in a privileged workflow context |
| Untrusted PR corrupts shared cache | **Cache poisoning (`V6`)** | Untrusted branch writes cache consumed by privileged jobs |
| Tests pass/fail randomly | **Flaky test / Quarantine** | Isolate unreliable tests and track root fix rather than globally retrying |
| Queued run silently disappeared | **Pending run replaced (`S8`)** | GitHub concurrency keeps only 1 running + 1 pending run per group |
