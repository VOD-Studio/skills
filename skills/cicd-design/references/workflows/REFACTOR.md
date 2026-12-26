# Refactor without changing delivery behavior

Identify the duplication or complexity the user wants removed. Read the callers of a shared job, script, or template before changing it. Derive the existing contract from the effective configuration and relevant runs; keep the comparison internal unless a difference matters.

| Contract | Preserve on each affected event |
| --- | --- |
| Trigger and identity | Event and ref filters, actor, tested SHA or merged result, workflow inputs and external status names/producers |
| Scheduling | Job inclusion, dependency ordering, matrix expansion, conditional skips, concurrency keys, cancellation and approval boundaries |
| Execution | Runner trust, shell, working directory, tool versions, commands, timeouts, cache keys and isolation |
| Privilege | Token permissions, checkout credentials, explicit secret forwarding, protected environments and fork behavior |
| Outputs | Job outputs, artifact names, paths, retention, consumers and version/digest identity |
| Failures and side effects | Allowed failures, skipped prerequisites, rollback, retries, publish/deploy targets and ordering |

## Choose the narrowest reuse boundary

- Repeated shell logic → a locally runnable repo command. Preserve exit codes, quoting and environment scope.
- Repeated setup in the same job → a step-level abstraction (composite action, shared script, or native template). Keep checkout order, filesystem and credentials explicit.
- Repeated jobs → a reusable workflow, component or include with typed inputs and minimal explicit permissions. A new job changes workspace, cache visibility, scheduling and often the displayed check name.
- Repeated builds → reuse a verified output only if source, toolchain, flags, platform and trust match. Do not replace artifacts with caches.
- Cheap one-off steps → keep inline. Remove wrappers that only forward inputs without reducing complexity.

Compare the old and new event outcomes using [verification](../VERIFICATION.md), including the failure and skip paths. A shorter file is not evidence of equivalence. Do not silently “fix” unrelated policy or release behavior. If an external check must change, keep the old contract working until its replacement has reported and the authorized policy migration is complete.
