#!/usr/bin/env node

import fs from "node:fs";
import process from "node:process";

function isJobId(id) {
  return (typeof id === "string" && id.length > 0) || Number.isSafeInteger(id);
}

function duration(value, field) {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${field} must be a finite non-negative number`);
  }
  return value;
}

function profileSample(sample) {
  const { wallSeconds, jobs: inputJobs, gate } = sample ?? {};
  duration(wallSeconds, "wallSeconds");
  if (!Array.isArray(inputJobs) || inputJobs.length === 0) {
    throw new Error("jobs must be a non-empty array");
  }

  const jobs = new Map();
  let executionJobSeconds = 0;
  let observedQueueSeconds = 0;
  let measuredJobs = 0;
  for (const [index, input] of inputJobs.entries()) {
    const { id, seconds, needs, queueSeconds } = input ?? {};
    if (!isJobId(id)) throw new Error(`job ${index + 1} has an invalid id`);
    const label = `job ${JSON.stringify(id)}`;
    if (jobs.has(id)) throw new Error(`duplicate ${label}`);
    if (needs !== undefined && !Array.isArray(needs)) {
      throw new Error(`${label} needs must be an array`);
    }
    executionJobSeconds += duration(seconds, `${label} seconds`);
    if (queueSeconds !== undefined) {
      observedQueueSeconds += duration(queueSeconds, `${label} queueSeconds`);
      measuredJobs += 1;
    }
    jobs.set(id, {
      id,
      needs,
      remaining: needs?.length ?? 0,
      dependents: [],
      longest: seconds,
      predecessor: null,
    });
  }
  duration(executionJobSeconds, "total execution job-seconds");

  const gateJob = jobs.get(gate);
  if (gate !== undefined && !gateJob) throw new Error("unknown gate");

  const ready = [];
  const seen = new Set();
  for (const job of jobs.values()) {
    if (job.remaining === 0) {
      ready.push(job);
      continue;
    }
    seen.clear();
    for (const id of job.needs) {
      const dependency = jobs.get(id);
      if (!dependency || seen.has(id)) {
        const kind = dependency ? "duplicate" : "unknown";
        throw new Error(`job ${JSON.stringify(job.id)} has ${kind} dependency ${JSON.stringify(id)}`);
      }
      seen.add(id);
      dependency.dependents.push(job);
    }
  }

  // Process the entire DAG to reject cycles outside the gate's ancestry too.
  let terminal;
  for (let index = 0; index < ready.length; index += 1) {
    const job = ready[index];
    if (job.predecessor) job.longest += job.predecessor.longest;
    if (!gateJob && job.dependents.length === 0 && (!terminal || job.longest > terminal.longest)) {
      terminal = job;
    }
    for (const dependent of job.dependents) {
      if (!dependent.predecessor || job.longest > dependent.predecessor.longest) {
        dependent.predecessor = job;
      }
      dependent.remaining -= 1;
      if (dependent.remaining === 0) ready.push(dependent);
    }
  }
  if (ready.length !== jobs.size) throw new Error("cyclic dependencies");

  const end = gateJob ?? terminal;
  const jobIds = [];
  for (let job = end; job; job = job.predecessor) jobIds.push(job.id);
  const result = {
    wallSeconds,
    executionJobSeconds,
    criticalPath: {
      jobIds: jobIds.reverse(),
      executionSeconds: duration(end.longest, "critical path execution seconds"),
    },
  };
  if (measuredJobs > 0) {
    result.queue = {
      observedSeconds: duration(observedQueueSeconds, "total observed queue seconds"),
      measuredJobs,
      totalJobs: jobs.size,
    };
  }
  return result;
}

function readProfile(path) {
  const source = path ?? "stdin";
  const text = fs.readFileSync(path ?? 0, "utf8");
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`${source}: invalid JSON`);
  }
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(`${source}: expected a non-empty array of samples`);
  }

  const samples = [];
  const walls = [];
  let executionJobSeconds = 0;
  for (const [index, sample] of data.entries()) {
    let result;
    try {
      result = profileSample(sample);
    } catch (error) {
      throw new Error(`${source}: sample ${index + 1}: ${error.message}`);
    }
    samples.push(result);
    walls.push(result.wallSeconds);
    executionJobSeconds += result.executionJobSeconds;
  }
  duration(executionJobSeconds, `${source}: total execution job-seconds`);
  walls.sort((a, b) => a - b);
  const percentile = (rank) => walls[Math.ceil(rank * walls.length) - 1];
  return {
    sampleSize: samples.length,
    wallSeconds: { p50: percentile(0.5), p95: percentile(0.95) },
    executionJobSeconds,
    samples,
  };
}

function compare(before, after) {
  const wallDeltaSeconds = {};
  const wallDeltaPercent = {};
  for (const metric of ["p50", "p95"]) {
    const baseline = before.wallSeconds[metric];
    const delta = after.wallSeconds[metric] - baseline;
    const percent = baseline === 0 ? null : (delta / baseline) * 100;
    if (percent !== null && !Number.isFinite(percent)) {
      throw new Error(`${metric} relative wall delta exceeds numeric range`);
    }
    wallDeltaSeconds[metric] = delta;
    wallDeltaPercent[metric] = percent;
  }
  return { before, after, wallDeltaSeconds, wallDeltaPercent };
}

try {
  const [, , beforePath, afterPath] = process.argv;
  if (process.argv.length > 4) {
    throw new Error("usage: node profile-runs.mjs [before.json [after.json]]");
  }
  const before = readProfile(beforePath);
  const result = afterPath === undefined ? before : compare(before, readProfile(afterPath));
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(`profile-runs: ${error.message}`);
  process.exitCode = 1;
}
