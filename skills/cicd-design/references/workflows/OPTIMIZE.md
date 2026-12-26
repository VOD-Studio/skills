# Optimize the limiting factor

Use the stated goal: earlier merge feedback, lower runner cost, fewer retries, or faster delivery. Otherwise target the reported symptom. Do not repeat an expensive run to prove it is slow. For inconsistent results on the same SHA, start with [debugging](DEBUG.md).

1. Compare existing runs of the same workflow, event, job set, runner class and cache state. Separate first attempts from retries and interrupted runs. Record sample size. If timings are unavailable, identify a testable hypothesis and the missing measurement, not a predicted percentage.
2. Measure elapsed time from trigger to the **required outcome**. Separate waiting for dependencies, approvals and runners from setup, cache restore, execution and upload. Sum job time for resource use, not elapsed time. Examine both the typical case and the slow tail.
3. Follow the dependency chain to the gate. Inspect steps on competing paths as well as the longest one: reducing a parallel branch below its sibling cannot shorten the gate further. Check queue and resource contention against actual timestamps.
4. Select a [targeted change](../ARCHITECTURE.md). A slow queue calls for [capacity analysis](../topics/RUNNERS.md), not more shards; a splittable suite can use [balanced groups](../topics/SHARDING.md). Preserve coverage, trust and status checks. Remove orchestration that costs more than it saves.
5. Compare equivalent before/after samples. State observed latency, compute and failure trade-offs. If only local measurements exist, name the pending CI observation. Do not claim a speedup from syntax or a theoretical path alone.

## Optional offline analysis

Run [profile-runs.mjs](../../scripts/profile-runs.mjs) from this skill's directory with Node.js. Supply normalized JSON, **not** raw provider output. Resolve actual job dependencies from the expanded workflow. Use unique IDs for matrix instances, explicit seconds, and one attempt per sample.

```sh
node scripts/profile-runs.mjs <<'JSON'
[{"wallSeconds":20,"gate":"gate","jobs":[
  {"id":"build","seconds":10,"queueSeconds":2},
  {"id":"lint","seconds":4},
  {"id":"gate","seconds":1,"needs":["build","lint"]},
  {"id":"cleanup","seconds":30,"needs":["gate"]}
]}]
JSON
```

Here `wallSeconds` is the measured 20 seconds to the gate. The execution-only critical path is `build → gate` (11 seconds), not the 45 job-seconds across all jobs. Only one job reports queue time. Omit unknown queue fields; partial sums are not wall time. Without `gate`, the tool follows the longest terminal execution path.

Pass one file instead of stdin, or `node scripts/profile-runs.mjs before.json after.json` for comparable cohorts. Wall P50/P95 use nearest rank. Deltas are after minus before; a zero baseline yields a null percentage. Small samples describe those runs, not a reliable tail forecast. Job-seconds are not billed cost.
