# Runner trust, eligibility and capacity

Prefer an existing fixed pool when it meets the need. Add dynamic selection only for a demonstrated routing or availability problem. A label is not a security boundary.

## Choose trust before availability

| Input | Eligible execution |
| --- | --- |
| Fork, untrusted branch, unverified artifact or unknown origin | Isolated, disposable workers with no privileged credentials, writable trusted caches or internal network access |
| Trusted revision running ordinary checks | An eligible project pool with minimal read access |
| Protected release or deployment | A dedicated trusted pool and explicit environment policy bound to the verified source and artifact |

Enforce eligibility in runner groups, server settings and credentials policy. A selector defined by untrusted code cannot protect a privileged pool. Same-repository origin alone is not proof of trust. Never promote a job to a more privileged pool because an isolated runner is offline.

## Diagnose or implement routing

1. Separate approval, concurrency backlog, missing label matches and real capacity shortage. Inspect queue duration, group membership, online state, current load, architecture, tools and network requirements.
2. For an authorized dynamic selector, run trusted selection logic outside the unavailable pool. Probe only eligible pools through a bounded read-only API if access already exists. A response must identify a usable matching runner; a comment or hard-coded label is not a health check.
3. On timeout, permission denial, stale data or no match, use a preapproved equivalent isolated pool if one exists. Otherwise stop with an actionable scheduling error. Never request admin credentials just to optimize routing.
4. Emit only allowlisted labels, not user-controlled expressions. Availability can change after selection; a job timeout is not necessarily a queue timeout. Verify actual assignment and avoid duplicate side effects when retrying.

Exercise trusted/available, trusted/offline, denied probe, untrusted and no-safe-fallback paths. Record the reason and actual pool without exposing host details or credentials.
