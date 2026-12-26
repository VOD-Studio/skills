# Diagnose the first broken transition

Start with the given run, job, error, or missing outcome. Do not rerun a reported failure just to confirm it. Match the event, exact commit, run **attempt**, configuration revision and intended destination. Consult the relevant [engine adapter](../DISCOVERY.md) only as needed.

| Observation | Trace next |
| --- | --- |
| No run exists | Check the event producer, actor/token restrictions, workflow registration, branch/tag/path filters, workflow rules, fork approval and queue events. A new dispatch on another ref is not evidence for the missing run. |
| Required check is pending | Distinguish no run, a check renamed or reported by another producer, a skipped job, and a queued job. Match the required context to the SHA the host expects. |
| Run exists but work never starts | Inspect job inclusion, direct dependencies, manual/environment approval, concurrency replacement, [runner labels and capacity](../topics/RUNNERS.md). A waiting approval is not compute time. |
| Job skipped or succeeded without doing work | Evaluate the event-specific plan, missing outputs, default success conditions, optional dependencies, empty matrices, allowed failures and step-level skips. Compare planned and actual work. |
| Job fails | Find the first relevant failed step, command and exit status, even if sibling jobs are running. Separate the initiating error from cleanup, downstream cancellation or a final gate error. |
| Local passes, CI fails | Compare the checkout/merge revision, shell flags, working directory, runtime and lockfile, filesystem case, services, credentials **availability**, cache state and limits. Preserve CI shell semantics when reproducing locally. |
| Same SHA passes on retry | Compare attempts, runner, dependency resolution, order, shared state, timing, resource pressure and external service responses. A retry is evidence, not a fix or proof of a flaky test. |
| Duplicate or disappearing runs | Match event and ref pairs (PR vs push, branch vs MR, bot vs dispatch) and concurrency keys. Check if newer queued work replaced older work even with running cancellation disabled. |
| Release PR, tag, or assets missing | Follow the [release chain](../topics/RELEASE.md): actor, version decision, generated PR, checks, resolved tag, candidate state and published digest. |
| Pipeline green, consumers see an old version | Trace the [deployment](../topics/DEPLOYMENT.md) from published digest through desired state, environment lock, rollout and observed replicas. Check routing and caches only after identifying the served version. |

For shell steps, inspect the actual interpreter and `errexit`/`pipefail` behavior. A failing assignment like `out=$(command)` can exit before a later `$?` check; capture status in an explicit conditional. Do not hide errors with unconditional success or blind retries.

Stop at the first **supported** cause. If evidence is incomplete, distinguish the leading hypothesis from the missing observation. For a requested fix, change only the causal path and [verify](../VERIFICATION.md) the failing case and its nearest healthy counterpart. Do not dispatch, publish, or deploy merely to prove a diagnosis.
