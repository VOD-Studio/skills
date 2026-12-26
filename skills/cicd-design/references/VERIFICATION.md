# Verify the behavior that changed

Select only relevant checks. Compare the expected and observed outcomes for the affected event and a nearby counterexample. Use local, non-publishing checks first. A validator proves syntax or schema, not the actual trigger, privileges or delivery outcome.

| Change | Local or read-only evidence | Runtime evidence when available |
| --- | --- | --- |
| Workflow or include | Engine linter, expanded configuration, referenced commands and caller inputs | Event, producer, expected SHA, attempt, jobs and final check names |
| Trigger or paths | PR/MR, docs-only, shared input, default branch, tag, queue/train as applicable | Required check is reported on every protected event; unrelated changes skip only intended work |
| Cache, shards or runners | Cold and warm inputs, empty and non-empty plans, new tests, unavailable pool and fork trust | Contents, coverage, actual runner identity, comparable timings and failures |
| Concurrency | Two revisions of one PR, another PR and independent releases; include a third pending run | Obsolete work stops without losing required promotions or cancelling unrelated work |
| Release | Validate config; run the real build/package and smoke checks without production writes | Source commit, immutable version, candidate and published artifact digests match |
| Deployment | Validate rendered target, ordering, rollout and recovery preconditions | Environment, live digest, health, traffic and rollback status; a successful CI job alone is insufficient |
| Remote setting | Inspect effective policy, inherited rules and bypass actors for the target ref | Re-read after an authorized change; if inaccessible, mark enforcement unknown |

## Conditional gate truth table

Exercise the actual gate predicate, not an independent reimplementation. These rows assume the optional job must follow the plan exactly.

| Planner and mandatory jobs | Planned | Job result | Gate |
| --- | --- | --- | --- |
| All succeeded | Yes | Success | Pass |
| All succeeded | No | Intentionally skipped | Pass |
| All succeeded | Yes | Skipped or absent | Fail |
| All succeeded | Unknown or missing | Any | Fail |
| All succeeded | Either | Failed or cancelled | Fail |
| Failed, cancelled, skipped or missing | Any | Any | Fail |

Also check that the gate itself runs after a failed dependency and that an empty plan cannot hide a planner failure. See the [GitHub example](../assets/github-gate.yml).

## Report the limit of the evidence

State the checks actually run and their results. Identify a live result by run and revision. If the platform, linter, credentials or a fresh event are unavailable, name the unverified behavior; pending is not passed. Do not trigger remote side effects to complete a checklist. For documentation or explanation only, evidence from inspection is sufficient.
