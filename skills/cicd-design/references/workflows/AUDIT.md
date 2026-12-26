# Evidence-based CI/CD audit

Stay read-only unless remediation was explicitly requested. Review the named scope only. For a full audit, cover the applicable rows across workflows, included code, settings and observed runs. Use [discovery](../DISCOVERY.md) for missing evidence, not a mandatory survey.

Classify each applicable check internally: **PASS** (positive evidence), **FAIL** (observed violation), **UNKNOWN** (insufficient evidence), or **N/A** (condition absent). An inaccessible protection setting is unknown, not a finding. Do not infer live enforcement from a YAML file alone.

Prioritize by demonstrated impact: **P0** for a reachable privilege breach, corrupt publication or broken required gate; **P1** for material reliability, delivery or performance risk; **P2** for lower-impact debt. Report distinct failures first: ID, evidence (path:line, setting, run or measurement), consequence, smallest correction and how to verify. Summarize material unknowns separately. No full matrix unless requested.

## Trust and supply chain

| ID | When applicable, check this evidence | Correction and proof |
| --- | --- | --- |
| V1 | Untrusted titles, refs or payload fields enter shell source or `eval` | Use structured inputs or quoted environment values; verify literal handling of spaces and metacharacters |
| V2 | A privileged trigger executes PR code or trusts artifacts as executable input | Separate read-only testing from privileged reporting; trace the checked-out ref and artifact consumers |
| V3 | External contributions can reach persistent or internal runners | Enforce [runner isolation](../topics/RUNNERS.md); check the actual pool for fork events |
| V4 | A job has unnecessary write scopes, persisted checkout credentials or broad job-token access | Limit permissions, credentials and environment access to their consumers; compare effective scopes |
| V5 | Third-party actions, templates or images follow mutable refs | Pin verified commits/digests, keep updates maintainable and verify resolved identities |
| V6 | An untrusted context can populate a cache used by a privileged job | Separate writers and restore scopes; check both exact and fallback keys |
| V7 | Secret exposure controls are required but absent | Verify native scanning and push protection separately; CI scanning detects after push and is not equivalent to prevention |
| V8 | Hung work has no effective time bound | Set a realistic limit and check inherited and job-specific timeouts |

## Merge, concurrency and delivery

| ID | When applicable, check this evidence | Correction and proof |
| --- | --- | --- |
| S1 | Release checkout follows a moving branch or retargetable tag | Resolve and bind the exact commit; compare it with the built artifact's recorded source |
| S2 | A release PR can merge with stale version or changelog data | Check regenerated contents against all intended commits, not just branch freshness |
| S3 | Concurrent changes are tested only in isolation | Require an appropriate current merged result or queue/train check and inspect its tested SHA |
| S4 | Default-branch CI duplicates work or was removed despite distinct consumers | Check bypass, final tree, caches, badges, publishing and deployment before trimming |
| S5 | Effective rules allow unintended direct pushes, bypasses or missing checks | Verify protected refs, actors and actual enforcement; do not change governance during an audit |
| S6 | Old PR work competes with current checks, or cancellation crosses release boundaries | Scope supersession to the same change; inspect two revisions and an independent release |
| S7 | Protected events never report, or a gate accepts absent work | Check paths, queue events, direct dependencies and plan vs outcome; exercise [gate cases](../VERIFICATION.md) |
| S8 | A shared concurrency key drops pending one-shot operations | Check replacement semantics; use ordered delivery or reconcile durable pending work |
| S9 | PR validation and publication build different artifacts | Share the build/package path without production credentials; compare inputs and verified output |
| S10 | Partial publication cannot resume or retries overwrite existing versions | Check [candidate recovery](../topics/RELEASE.md) with absent, partial, matching and conflicting published states |
| S11 | Bot-created branches, PRs or tags do not start required checks | Trace actor, event, token restrictions and target ref; verify the check on the expected commit |
| S12 | Public interface changes escape version policy | Compare compatibility evidence and the computed version including pre-major/channel rules |
| S13 | Concurrent versions collide or a floating alias points to the wrong artifact | Serialize competing writes, enforce immutable versions and compare alias digests after promotion |
| S14 | Fork events cross workflow boundaries | Trace the full chain using V2–V4, including downstream artifacts; report one root cause, not duplicate findings |
| S15 | Identical revisions produce inconsistent results | Compare attempts and isolate test, infrastructure or external causes before quarantine; no blanket retries |
| S16 | Scheduled failures go unnoticed | Check alert routing, owner and deduplication against a failed scheduled run |

## Efficiency and maintainability

| ID | When applicable, check this evidence | Correction and proof |
| --- | --- | --- |
| E1 | Independent serial work delays required feedback | Compare the [critical path](OPTIMIZE.md) before and after fan-out, including setup costs |
| E2 | A splittable test dominates the measured tail | Compare balanced [shards](../topics/SHARDING.md) with original coverage, latency and runner cost |
| E3 | Identical setup or builds are repeated | Reuse only compatible inputs; verify cache misses and artifact consumers |
| E4 | Embedded scripts obscure commands or differ from local builds | Extract a shared command and check the same failure exit locally and in CI |
| E5 | A large gate obscures dependencies or skips | Group by ownership only when useful; verify failure propagation to the original required status |
| E6 | Operators cannot tell what ran, skipped, failed or shipped | Surface the plan, reason and artifact identity without secrets; inspect a real run summary |
