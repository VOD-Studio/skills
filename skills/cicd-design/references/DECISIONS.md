# When a choice actually blocks work

This is not an intake form. Skip decisions already settled by the request, project policy, observed configuration, or a reversible in-scope default. Missing configuration is not a request to add it.

## Decide without asking

- Use the repo's engine, runtime source, lockfile, commands, release conventions, and existing status names. Preserve a working delivery path.
- Choose implementation details such as job boundaries, timeouts, cache keys, pinning, and reuse from evidence. See [architecture](ARCHITECTURE.md) for trade-offs, not a checklist of features to install.
- If a preference is irrelevant, leave it alone. A request for tests does not imply a release, delivery channel, dependency bot, or branch policy change.
- If information is unavailable, state the limit. A read-only audit can finish with unknown settings; no need to request admin access.

## Ask only for a blocking choice or missing authority

| Unresolved decision within the requested scope | What matters |
| --- | --- |
| Consumers need a new release channel but the destination or cadence cannot be inferred | Who consumes it, where it goes, and whether publication is manual, release-PR driven, or continuous |
| Changing merge policy affects how history and checks are enforced | Squash vs preserved commits, strict sync vs queue/train, allowed bypasses and protected refs |
| Production rollout or rollback changes availability or data compatibility | Approval owner, acceptable downtime, irreversible migrations and recovery path |
| Faster feedback requires new paid capacity or broader access | The measured bottleneck, incremental cost or privileges, and the best option without expansion |

Use a single concise question with a recommendation and its trade-off. Combine independent blockers when useful. If only a remote action lacks authority, complete the safe local work and identify the unapplied action. Do not wait for blanket blueprint approval, repeat a question already answered, or treat silence as authorization.
