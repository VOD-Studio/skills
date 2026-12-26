import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../../skills/cicd-design/scripts/profile-runs.mjs", import.meta.url));

function run({ args = [], input } = {}) {
  const result = spawnSync(process.execPath, [cli, ...args], { input, encoding: "utf8", timeout: 5000 });
  if (result.error) throw result.error;
  return result;
}

function profile(options) {
  const result = run(options);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test("uses measured wall time and follows the longer branch to a non-terminal gate", () => {
  const input = JSON.stringify([{
    wallSeconds: 42,
    gate: "gate",
    jobs: [
      { id: "cleanup", seconds: 100, needs: ["gate"] },
      { id: "gate", seconds: 2, needs: ["quick", "test"], queueSeconds: 0 },
      { id: "quick", seconds: 4, needs: ["setup"] },
      { id: "test", seconds: 10, needs: ["setup"], queueSeconds: 3 },
      { id: "setup", seconds: 3, queueSeconds: 2 },
      { id: "independent", seconds: 70 },
    ],
  }]);

  assert.deepEqual(profile({ input }), {
    sampleSize: 1,
    wallSeconds: { p50: 42, p95: 42 },
    executionJobSeconds: 189,
    samples: [{
      wallSeconds: 42,
      executionJobSeconds: 189,
      criticalPath: { jobIds: ["setup", "test", "gate"], executionSeconds: 15 },
      queue: { observedSeconds: 5, measuredJobs: 3, totalJobs: 6 },
    }],
  });
});

test("uses a terminal path without a gate and distinguishes unknown queue time from zero", () => {
  const input = JSON.stringify([
    {
      wallSeconds: 13,
      jobs: [
        { id: "end", seconds: 0, needs: ["work"] },
        { id: "independent", seconds: 4 },
        { id: "work", seconds: 7, needs: [100] },
        { id: 100, seconds: 0 },
      ],
    },
    { wallSeconds: 0, jobs: [{ id: "gate", seconds: 0, queueSeconds: 0 }] },
  ]);

  assert.deepEqual(profile({ input }), {
    sampleSize: 2,
    wallSeconds: { p50: 0, p95: 13 },
    executionJobSeconds: 11,
    samples: [
      {
        wallSeconds: 13,
        executionJobSeconds: 11,
        criticalPath: { jobIds: [100, "work", "end"], executionSeconds: 7 },
      },
      {
        wallSeconds: 0,
        executionJobSeconds: 0,
        criticalPath: { jobIds: ["gate"], executionSeconds: 0 },
        queue: { observedSeconds: 0, measuredJobs: 1, totalJobs: 1 },
      },
    ],
  });
});

test("compares nearest-rank wall percentiles without dividing by a zero baseline", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "profile-runs-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const writeRuns = (name, walls) => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, JSON.stringify(walls.map((wallSeconds) => ({
      wallSeconds,
      jobs: [{ id: "build", seconds: wallSeconds }],
    }))));
    return file;
  };
  const before = writeRuns("before.json", [15, 13, 12, 11, 10, 9, 8, 7, 6, 100, ...Array(10).fill(0)]);
  const after = writeRuns("after.json", [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 500, ...Array(9).fill(0)]);
  const result = profile({ args: [before, after] });

  assert.deepEqual(result.before.wallSeconds, { p50: 0, p95: 15 });
  assert.deepEqual(result.after.wallSeconds, { p50: 2, p95: 12 });
  assert.deepEqual(result.wallDeltaSeconds, { p50: 2, p95: -3 });
  assert.deepEqual(result.wallDeltaPercent, { p50: null, p95: -20 });
});

test("rejects malformed dependencies even outside the selected gate", () => {
  const cases = [
    [{ jobs: [{ id: "gate", seconds: 2, needs: ["missing"] }] }, /unknown dependency "missing"/],
    [{ jobs: [{ id: "gate", seconds: 2 }, { id: "gate", seconds: 0 }] }, /duplicate job "gate"/],
    [{ jobs: [
      { id: "build", seconds: 3 },
      { id: "gate", seconds: 2, needs: ["build", "build"] },
    ] }, /duplicate dependency "build"/],
    [{
      gate: "gate",
      jobs: [
        { id: "gate", seconds: 2 },
        { id: "a", seconds: 5, needs: ["b"] },
        { id: "b", seconds: 4, needs: ["a"] },
      ],
    }, /cyclic dependencies/],
    [{ gate: "missing", jobs: [{ id: "gate", seconds: 2 }] }, /unknown gate/],
  ];
  for (const [sample, message] of cases) {
    const result = run({ input: JSON.stringify([{ wallSeconds: 42, ...sample }]) });
    assert.equal(result.status, 1, result.stderr);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /^profile-runs: stdin: sample 1: /);
    assert.match(result.stderr, message);
  }
});

test("rejects empty data and invalid durations without emitting a profile", () => {
  const cases = [
    ["[", /invalid JSON/],
    ["[]", /non-empty array of samples/],
    ['[{"wallSeconds":1,"jobs":[]}]', /jobs must be a non-empty array/],
    ['[{"wallSeconds":-1,"jobs":[{"id":"gate","seconds":0}]}]', /wallSeconds must be a finite non-negative number/],
    ['[{"wallSeconds":1,"jobs":[{"id":"gate","seconds":1e400}]}]', /job "gate" seconds must be a finite non-negative number/],
    ['[{"wallSeconds":1,"jobs":[{"id":"gate","seconds":0,"queueSeconds":-1}]}]', /queueSeconds must be a finite non-negative number/],
  ];
  for (const [input, message] of cases) {
    const result = run({ input });
    assert.equal(result.status, 1, result.stderr);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, message);
  }
});
