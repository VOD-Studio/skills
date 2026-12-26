# Split tests without losing coverage

Use only when a splittable suite limits the critical path after runner startup and setup costs. Prefer existing test-runner sharding or stable groups if they suffice.

1. Discover the current test list with the project's runner. Select by the actual dependency graph, not filename prefixes alone. Include shared inputs and downstream consumers. On ambiguous diffs or unavailable history, run the safe full set. A failed listing is **not** an empty suite.
2. Bound parallelism by eligible workers, provider limits and measured setup cost. Keep stateful suites together. Treat timing history as weights only: stale records cannot add a test and new tests cannot disappear.
3. Run the [offline planner](../../scripts/plan-shards.mjs) from this skill's directory. Pass unique test IDs as data and a positive integer `limit`. Optional `seconds` maps IDs to nonnegative historical durations.

```sh
node scripts/plan-shards.mjs <<'JSON'
{"limit":2,"tests":["api","web","cli","new"],"seconds":{"api":9,"web":5,"cli":4}}
JSON
```

The planner assigns the longest tests first to the lightest shard. Missing timings use the median known weight, or one unit without history. Weights are estimates, not observed performance. The JSON result contains `hasTests` and `include` entries with `shard` and `tests`. It creates no empty shards.

4. Validate planner success and `hasTests` before expanding a matrix. An explicitly empty list returns `false` and `[]`; skip only the corresponding test job. A failed planner, absent output or malformed plan must fail the [gate](../VERIFICATION.md). For GitLab, do not trigger an empty child configuration.
5. Pass the test list through structured data to the runner, never interpolate IDs into shell source. Check each selected test runs exactly once, including new tests. Upload per-shard results, merge complete timing records on trusted runs, and keep history refresh off the gate path.
