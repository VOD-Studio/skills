import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const planner = fileURLToPath(new URL("../../skills/cicd-design/scripts/plan-shards.mjs", import.meta.url));

function run(input) {
  return spawnSync(process.execPath, [planner], { input: JSON.stringify(input), encoding: "utf8" });
}

function plan(input) {
  const result = run(input);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test("longest-first assignment uses the median for new tests and drops stale history", () => {
  const result = plan({
    limit: 2,
    tests: ["new", "api", "web", "cli"],
    seconds: { api: 9, web: 5, cli: 4, removed: 100 },
  });
  assert.deepEqual(result, { hasTests: true, include: [
    { shard: 0, tests: ["api", "cli"] },
    { shard: 1, tests: ["new", "web"] },
  ] });
});

test("no history preserves every ID exactly once, including object keys and spaces", () => {
  const tests = ["constructor", "a b", "__proto__", "other"];
  const { include } = plan({ limit: 2, tests });
  assert.deepEqual(include.map(group => group.tests), [["constructor", "__proto__"], ["a b", "other"]]);
});

test("zero timings and excess capacity never produce empty shards", () => {
  const { include } = plan({ limit: 8, tests: ["a", "b"], seconds: { a: 0, b: 0 } });
  assert.deepEqual(include.map(group => group.tests), [["a"], ["b"]]);
});

test("only a valid empty list permits skipping", () => {
  assert.deepEqual(plan({ limit: 3, tests: [] }), { hasTests: false, include: [] });
  for (const input of [
    { limit: 2 }, { limit: 0, tests: [] }, { limit: 2, tests: ["x", "x"] },
    { limit: 2, tests: ["x"], seconds: { x: -1 } },
  ]) {
    const result = run(input);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
  }
});
