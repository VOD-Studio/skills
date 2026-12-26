# Choose the smallest effective pipeline

Preserve the [entry invariants](../SKILL.md). Do not assign a mandatory architecture from elapsed time, repository size, or runner type. A ten-minute queue is not a ten-minute test.

## Engineering defaults for work in scope

- Derive runtime and package manager versions from project files. Keep build/test commands in the same scripts developers use locally. Do not introduce another task runner to wrap one command.
- Bound jobs using observed durations and a margin. Cancel superseded checks on the same PR/MR when safe, not releases, deployments, or work other pipelines depend on.
- Pin external actions and templates to verified commits and container images to digests. A movable tag is a label, not an immutable identity. Preserve an update path through existing dependency tooling.
- Separate verification from side effects. Move notifications, timing uploads, and optional reports off the merge path; keep mandatory artifact checks before promotion.

## Add complexity only for a demonstrated need

| Signal | First choice | Watch for |
| --- | --- | --- |
| One fast required check | Keep its stable name and direct result | A new gate adds a runner wait and can require a ruleset migration |
| Several conditional checks must yield a stable result | Aggregate explicit outcomes against the plan; add domain gates only if they simplify ownership | A failed planner must not imply “nothing changed” |
| Independent expensive commands wait on one another | Fan out the work that shortens the critical path | Setup cost, queue capacity and higher runner usage can erase the gain |
| Many short jobs spend most time starting up | Coalesce related commands and reuse the workspace | Keep distinct required statuses and privilege boundaries |
| Unrelated changes repeatedly trigger expensive jobs | Plan affected jobs using paths **and** dependencies | Run the safe full set on shared inputs, ambiguous diffs, missing history or merge simulations |
| Repeat installs or image builds | Key caches by platform, runtime, lockfile and relevant build inputs | Cache misses must remain correct; do not trust writes from less trusted contexts |
| Several consumers need identical build output | Build once, pass an immutable artifact and verify its identity | A cache is disposable, not a release artifact |
| A splittable test suite dominates completion | Try static groups before [timing-balanced shards](topics/SHARDING.md) | Empty sets, setup duplication, skew and coordination overhead |
| Jobs wait for capacity | Inspect concurrency limits, matching labels and [runner pools](topics/RUNNERS.md) | Adding shards can make the queue longer |
| Strict updates repeatedly invalidate each other | Evaluate a merge queue or merge train if supported | Required checks must actually run on the combined revision |

Use “lightweight”, “standard”, or “heavy” only as shorthand if useful. A small repo may need strong release controls; a monorepo may need only one well-cached build. Remove unnecessary machinery when its cost exceeds its value and contracts are preserved.

## Merge policy is not just a trigger choice

Auto-merge waits for checks; bypass can skip them. Strict synchronization or a queue reduces stale-base risk but cannot prove a release bot regenerated the right version and changelog. Before trimming default-branch CI, check direct pushes and bypasses, the actual tested tree, cache warming, downstream publishing/deploy triggers and badge consumers. Keep the safety net if any dependency is unknown.
