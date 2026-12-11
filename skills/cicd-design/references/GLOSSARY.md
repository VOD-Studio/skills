# CI/CD Glossary (Colloquial → Standard Terms)

Map user descriptions to standard terminology across CI platforms and explain briefly in the user's language.

| Colloquial Description | Standard Term | One-Line Explanation |
| :--- | :--- | :--- |
| Checks before merging a PR/MR | **Pre-merge CI** (`pull_request` / `merge_request_event`) | Tests the PR/MR (ideally the simulated merged result) before landing on `main` |
| CI runs again after merge | **Post-merge CI** (`push` to `main`) | Verifies the final `main` tree, warms shared caches, or triggers release/deploy |
| Must pass before merge | **Required status checks / PR gates** | Enforces green CI before merging (GitHub Rulesets, GitLab Protected Branches, Gitee protected-branch gates) |
| Branch must be up to date with `main` | **Strict mode** / fast-forward sync | Blocks merging behind-`main` PRs/MRs until updated and re-tested |
| Queue PRs/MRs and test stacked merges | **Merge Queue** (GitHub) / **Merge Trains** (GitLab) | Platform tests queued merges sequentially on combined states before landing |
| Force merge without waiting for CI | **Bypass** (`bypass_actors`, `bypass_mode`) | Overrides protection (`pull_request` vs `always`); distinct from auto-merge |
| Merge automatically once green | **Auto-merge** / **MWPS** (GitLab) | Platform merges only after all required checks and approvals pass |
| Stop old CI when pushing new commits | **Cancel superseded runs** (`concurrency` / GitLab `interruptible: true`) | Cancels in-flight runs for the same PR/MR only |
| Only run checks for changed code | **Incremental CI / Job-level path filtering** (`Detect Changes` / GitLab `rules:changes`) | Skips unaffected subsystems inside jobs without hiding required checks (`S7`) |
| Split slow tests across parallel runners | **Test sharding / Dynamic matrix / Dynamic Child Pipeline** | Planner slices tests by diff + historical timings (LPT) into balanced parallel shards |
| Empty test list crashes workflow | **Empty-matrix guard** | Conditional `if: has_suite == 'true'` prevents `fromJSON('[]')` failure on GitHub Actions |
| Longest chain determining total CI time | **Critical path** | Longest serial dependency chain from trigger to gate; target this first when optimizing |
| Group domain checks before top gate | **Hierarchical summary gates** | Domain sub-gates (`Frontend`, `Backend`) converge into one required `CI Gate` |
| Pick self-hosted vs hosted runner safely | **Dynamic runner selection (`Pick runner`)** / isolated runner pools | Routes trusted refs to self-hosted runners and falls back to isolated hosted runners for forks or outages |
| Compile once, reuse everywhere | **Build-once / Artifact & layer cache sharing** | Eliminates duplicate builds across test, scan, and image jobs |
| Share steps vs share whole jobs | **Composite Action / `extends:`** vs **Reusable Workflow / `include:` / CI/CD Components** | Step-level reuse inside a job vs full-job/pipeline reuse across workflows and repos |
| Summary report shown on the run page | **Run / Step Summary** (`$GITHUB_STEP_SUMMARY` / job reports) | Concise Markdown/report summary surfaced on the pipeline overview page |
| Two green PRs break when combined | **Semantic / logical merge conflict** | No Git conflict, but combined behavior fails; prevented by strict sync, Merge Queue, or Merge Trains |
| Release PR missing recent commits | **Stale release PR** | Merged before `release-please`/`changesets` regenerated version & changelog |
| Merge a bot PR to cut a release | **Release PR flow** (`release-please`, `changesets`) | Accumulates releasable commits into a PR; merging is the release decision |
| Release on every merge to `main` | **Continuous release** (`semantic-release`) | Cuts a version automatically on every qualifying merge |
| Downgrade bumps before `1.0` | **Pre-major SemVer rules** (`bump-minor-pre-major` + `initial-version: "0.1.0"`) | Before `1.0`, `feat` bumps patch and `feat!` bumps minor; set `initial-version` to prevent jumping to `1.0.0` |
| Force a specific next version | **Version override** (`Release-As:` / `release-as`) | Overrides computed SemVer once (must be removed if in config) |
| Green PR CI, failing release | **Dry-run parity gap / environment drift** | Release diverges from PR dry-run in tooling, signing, registry push, or checkout ref |
| Safe to rerun a failed release | **Idempotent / retryable release** | Draft-first release that refuses to overwrite published versions |
| Sign content hash, not mutable tag | **Sign by digest** | Tags can move; cryptographic digests are immutable |
| Proof of who built an artifact from what commit | **Provenance (SLSA) / Attestation** | Verifiable build-origin metadata attached to artifacts |
| Bot PR/MR does not trigger CI | **Default token workflow suppression** | Dispatch CI explicitly, or use an App / Project Access Token |
| Untrusted PR/MR injects shell commands | **Script injection (`V1`)** | Unquoted/direct interpolation of untrusted PR/MR metadata in shell commands |
| External fork PR gets repo secrets | **Pwn request (`pull_request_target` / `V2`)** | Executing untrusted fork code in a privileged workflow context |
| Untrusted PR corrupts shared cache | **Cache poisoning (`V6`)** | Untrusted branch writes cache consumed by privileged jobs |
| Tests pass/fail randomly | **Flaky test / Quarantine** | Isolate unreliable tests and track root fix rather than globally retrying |
| Queued run silently disappeared | **Pending run replaced (`S8`)** | Concurrency group keeps only 1 running + 1 pending run per group |
