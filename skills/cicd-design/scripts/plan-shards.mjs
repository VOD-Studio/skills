#!/usr/bin/env node

import { readFileSync } from "node:fs";

function plan({ limit, tests, seconds = {} }) {
  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new Error("limit must be a positive integer");
  }
  if (
    !Array.isArray(tests) ||
    tests.some((id) => typeof id !== "string" || !id.trim()) ||
    new Set(tests).size !== tests.length
  ) {
    throw new Error("tests must be an array of unique nonempty strings");
  }
  if (!seconds || typeof seconds !== "object" || Array.isArray(seconds)) {
    throw new Error("seconds must be a map of test IDs to durations");
  }

  const known = [];
  for (const id of tests) {
    if (!Object.hasOwn(seconds, id)) continue;
    const value = seconds[id];
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`Invalid duration for ${JSON.stringify(id)}`);
    }
    known.push(value);
  }
  known.sort((a, b) => a - b);
  const mid = Math.floor(known.length / 2);
  let fallback = 1;
  if (known.length) {
    fallback = known.length % 2 ? known[mid] : (known[mid - 1] + known[mid]) / 2;
  }
  const weight = (id) => Object.hasOwn(seconds, id) ? seconds[id] : fallback;
  tests.sort((a, b) => weight(b) - weight(a));

  const count = Math.min(limit, tests.length);
  const include = Array.from({ length: count }, (_, shard) => ({ shard, tests: [] }));
  const loads = new Float64Array(count);
  for (const id of tests) {
    let target = 0;
    for (let i = 1; i < count; i++) {
      if (
        loads[i] < loads[target] ||
        (loads[i] === loads[target] && include[i].tests.length < include[target].tests.length)
      ) {
        target = i;
      }
    }
    include[target].tests.push(id);
    loads[target] += weight(id);
  }
  return { hasTests: count > 0, include };
}

try {
  console.log(JSON.stringify(plan(JSON.parse(readFileSync(0, "utf8")))));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
