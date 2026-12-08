import assert from "node:assert/strict";
import { test } from "node:test";
import { HISTORY_MAX_SAMPLES, HISTORY_WINDOW_MS, HISTORY_RANGES, initialHistory, observeHashrate, historySegments, windowHistory, observationStats, acceptanceRatio } from "./hashrateHistory.mjs";

const base = 1_000_000;
const snapshot = (time, rate = 100, overrides = {}) => ({ state: "mining", processId: 42, startupStage: null, telemetryFreshness: "fresh", telemetry: { sampleTimeUnixMs: time, shortHashrate: rate }, ...overrides });
const step = (history, time, rate = 100, overrides = {}, options = {}) => observeHashrate(history, snapshot(time, rate, overrides), { now: time, ...options });

test("orders authoritative timestamps and suppresses repeated/changed cached snapshots", () => {
  let h = step(initialHistory(), base);
  h = step(h, base, 999);
  h = step(h, base - 1);
  h = step(h, base + 1500, 110);
  assert.deepEqual(h.samples.map((s) => [s.time, s.rate]), [[base, 100], [base + 1500, 110]]);
  assert.equal(historySegments(h.samples).length, 2, "backwards clock evidence breaks continuity");
});

test("retains genuine equal-rate observations and irregular intervals without filling points", () => {
  let h = step(initialHistory(), base);
  for (const delta of [950, 2700, 6500]) h = step(h, base + delta);
  assert.equal(h.samples.length, 4);
  assert.equal(historySegments(h.samples).length, 1);
});

test("bounded recent window and count limits are independent and explicit", () => {
  let h = initialHistory();
  assert.equal(HISTORY_WINDOW_MS, 900000);
  assert.equal(HISTORY_MAX_SAMPLES, 1024);
  for (let i = 0; i < 1200; i++) h = step(h, base + i * 100);
  assert.equal(h.samples.length, HISTORY_MAX_SAMPLES);
  h = step(h, base + 2_000_000);
  assert.equal(h.samples.length, 1);
  h = step(h, base + 2_000_000 + HISTORY_WINDOW_MS);
  assert.equal(h.samples.length, 2, "window includes its boundary");
  h = step(h, base + 2_000_001 + HISTORY_WINDOW_MS);
  assert.equal(h.samples.length, 2);
});

test("missing data and unavailable polls break paths without substituting zero", () => {
  let h = step(initialHistory(), base, 0);
  h = step(h, base + 1000, null);
  h = step(h, base + 2000, 120);
  h = step(h, base + 3000, 999, {}, { unavailable: true });
  h = step(h, base + 4000, 130);
  assert.deepEqual(h.samples.map((s) => s.rate), [0, 120, 130]);
  assert.equal(historySegments(h.samples).length, 3);
});

test("stale, expired, future, missing and invalid evidence cannot enter the graph", () => {
  for (const [time, rate, overrides, now] of [
    [base, 100, { telemetryFreshness: "stale" }, base],
    [base, 100, { telemetryFreshness: "unavailable" }, base],
    [base, 100, {}, base + 5001], [base + 1, 100, {}, base],
    [null, 100, {}, base], [NaN, 100, {}, base], [0, 100, {}, base],
    [base, -1, {}, base], [base, Infinity, {}, base], [base, null, {}, base],
  ]) {
    const h = observeHashrate(initialHistory(), snapshot(time, rate, overrides), { now });
    assert.equal(h.samples.length, 0);
    assert.equal(h.breakPending, true);
  }
});

test("stalled snapshot expiry and long polling gaps cannot bridge the line", () => {
  let h = step(initialHistory(), base);
  h = observeHashrate(h, snapshot(base), { now: base + 5001 });
  assert.equal(h.breakPending, true);
  h = step(h, base + 6000);
  assert.equal(historySegments(h.samples).length, 2);
  const irregular = step(step(initialHistory(), base), base + 5001);
  assert.equal(historySegments(irregular.samples).length, 2);
});

test("stop retains historical observations; next Starting clears them and rejects cached data", () => {
  let h = step(initialHistory(), base);
  h = step(h, base + 1000, 999, { state: "stopping" });
  h = step(h, base + 2000, 999, { state: "stopped", processId: null });
  assert.equal(h.samples.length, 1);
  h = step(h, base + 3000, 999, { state: "starting", processId: null });
  assert.equal(h.samples.length, 0);
  h = observeHashrate(h, snapshot(base), { now: base + 4000 });
  assert.equal(h.samples.length, 0);
  h = step(h, base + 4000, 140);
  assert.deepEqual(h.samples.map((s) => s.rate), [140]);
});

test("changed process, terminal re-entry and rapid transitions never combine sessions", () => {
  let h = step(initialHistory(), base);
  h = step(h, base + 1000, 200, { processId: 43 });
  assert.deepEqual(h.samples.map((s) => s.rate), [200]);
  for (const state of ["error", "ready", "starting", "stopping", "stopped", "starting"]) h = step(h, base + 2000, 999, { state });
  assert.equal(h.samples.length, 0);
  h = step(h, base + 3000, 50);
  assert.deepEqual(h.samples.map((s) => s.rate), [50]);
});

test("pause, unavailable and missing process identity interrupt conservatively", () => {
  let h = step(initialHistory(), base);
  h = step(h, base + 1000, 999, { state: "paused" });
  h = step(h, base + 2000, 100, { processId: null });
  assert.equal(h.samples.length, 2);
  assert.equal(historySegments(h.samples).length, 2);
  h = step(h, base + 3000, 999, { state: "futureState" });
  h = step(h, base + 4000);
  assert.equal(historySegments(h.samples).length, 3);
});

test("historical window stays anchored after stopping and reducer does not mutate input", () => {
  const h = step(initialHistory(), base);
  const stopped = step(h, base + 1000, 0, { state: "stopped", processId: null });
  const later = step(stopped, base + 900_000, 0, { state: "stopped", processId: null });
  assert.deepEqual(later.samples, stopped.samples);
  assert.equal(later.endTime, stopped.endTime);
  assert.equal(h.lifecycle, "mining");
  assert.equal(h.samples.length, 1);
});

test("wall-clock regression cannot move retained samples beyond the chart's time axis", () => {
  const h = step(initialHistory(), base);
  const backwards = step(h, base - 2000);
  assert.equal(backwards.endTime, base);
  assert.equal(backwards.samples.length, 1);
  assert.equal(backwards.breakPending, true);
});

test("2, 5 and 15 minute views select genuine observations without changing retention", () => {
  let h = initialHistory();
  for (let seconds = 0; seconds <= 900; seconds += 2) h = step(h, base + seconds * 1000, seconds);
  assert.deepEqual(HISTORY_RANGES, [120000, 300000, 900000]);
  assert.deepEqual(HISTORY_RANGES.map((range) => windowHistory(h, range).length), [61, 151, 451]);
  assert.equal(h.samples.length, 451);
  assert.equal(windowHistory(h, 120000)[0].time, base + 780000);
  assert.deepEqual(windowHistory(h, 4), windowHistory(h, 120000));
});

test("mean is per observation, zero remains numeric and gaps reduce coverage", () => {
  const samples = [{ time: base, rate: 0, segment: 1 }, { time: base + 1000, rate: 100, segment: 1 }, { time: base + 5000, rate: 200, segment: 1 }, { time: base + 20000, rate: 500, segment: 2 }];
  const stats = observationStats(samples, 120000);
  assert.equal(stats.mean, 200, "arithmetic mean, not time weighted");
  assert.equal(stats.peak, 500);
  assert.equal(stats.minimum, 0);
  assert.equal(stats.count, 4);
  assert.equal(stats.spanMs, 20000);
  assert.equal(stats.connectedMs, 5000);
  assert.equal(stats.coverage, 5000 / 120000);
  assert.equal(stats.stretches, 2);
  assert.equal(observationStats(samples.slice(-1), 120000).connectedMs, 0);
  const empty = observationStats([], 900000);
  assert.equal(empty.mean, null);
  assert.equal(empty.peak, null);
  assert.equal(empty.minimum, null);
  assert.equal(empty.coverage, 0);
});

test("partial coverage never fills the selected range or changes stats on stop", () => {
  let h = step(initialHistory(), base, 0);
  for (let i = 1; i <= 15; i++) h = step(h, base + i * 2000, 100);
  const selected = windowHistory(h, 900000);
  assert.equal(selected.length, 16);
  assert.equal(observationStats(selected, 900000).spanMs, 30000);
  const stopped = step(h, base + 40000, 999, { state: "stopped", telemetry: null, processId: null });
  assert.deepEqual(windowHistory(stopped, 900000), selected);
  assert.deepEqual(stopped.report, h.report);
});

test("acceptance uses both counters, preserves zero and rejects absent denominators", () => {
  assert.equal(acceptanceRatio(3, 1), .75);
  assert.equal(acceptanceRatio(0, 2), 0);
  assert.equal(acceptanceRatio(2, 0), 1);
  for (const counts of [[0, 0], [null, 0], [0, null], [undefined, 5], [-1, 2], [2.5, 2], [NaN, 1], [Infinity, 0], [Number.MAX_SAFE_INTEGER, 1]]) assert.equal(acceptanceRatio(...counts), null);
});

test("retained snapshot belongs only to confirmed process evidence and survives cleared Stop telemetry", () => {
  const fresh = snapshot(base, 0, { sessionDurationSeconds: 0, telemetryScope: { processRunId: "run-1", miningSessionId: "session-1", destination: "developerContribution" }, contribution: { active: true, developerSlot: true }, telemetry: { sampleTimeUnixMs: base, shortHashrate: 0, results: { accepted: 0, rejected: 0 } } });
  const h = observeHashrate(initialHistory(), fresh, { now: base });
  assert.equal(h.report.duration, 0);
  assert.equal(h.report.developerSlot, true);
  assert.equal(h.report.telemetry.results.accepted, 0);
  fresh.telemetry.results.accepted = 99;
  assert.equal(h.report.telemetry.results.accepted, 0, "snapshot is detached");
  const duplicate = observeHashrate(h, fresh, { now: base });
  assert.equal(duplicate.report.telemetry.results.accepted, 0);
  const stopped = step(h, base + 1000, null, { state: "stopped", telemetry: null, processId: null });
  assert.deepEqual(stopped.report, h.report);
  const next = observeHashrate(stopped, { ...fresh, processId: 43 }, { now: base + 1000 });
  assert.equal(next.report, null);
  assert.equal(next.samples.length, 0);
  for (const options of [{ unavailable: true, now: base }, { now: base + 6000 }]) assert.equal(observeHashrate(initialHistory(), fresh, options).report, null);
});

test("missing rate may retain result evidence but cannot reattribute it across a process boundary", () => {
  const h = step(initialHistory(), base, null);
  assert.equal(h.samples.length, 0);
  assert.equal(h.report.time, base);
  const changed = step(h, base, null, { processId: 43 });
  assert.equal(changed.report, null);
});
