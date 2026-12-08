import test from "node:test";
import assert from "node:assert/strict";
import { instrumentSnapshot, submissionReading, hardwareReading, DEVICE_FRESH_MS } from "./telemetryInstruments.mjs";
import { initialHistory, observeHashrate } from "./hashrateHistory.mjs";

const now = 100000;
const scope = { processRunId: "process-a", miningSessionId: "session-a", destination: "userWallet", resultCountersReliable: true,
  sessionObserved: { userWallet: { accepted: 8, rejected: 2 }, developerContribution: { accepted: 2, rejected: 1 } } };
const session = { state: "mining", processId: 42, telemetryFreshness: "fresh", telemetryScope: scope,
  telemetry: { sampleTimeUnixMs: now, shortHashrate: 0, results: { accepted: 0, rejected: 0 }, poolConnection: { state: "connected", pingMs: 0 } } };

test("submission process zeros never borrow observed session results or a denominator", () => {
  const snapshot = instrumentSnapshot(session, null, { now });
  assert.equal(snapshot.freshness, "fresh");
  const process = submissionReading(snapshot);
  assert.equal(process.accepted, 0); assert.equal(process.ratio, null); assert.equal(process.successful, false);
  const observed = submissionReading(snapshot, "session");
  assert.equal(observed.accepted, 8); assert.equal(observed.ratio, .8);
  assert.equal(observed.scopeLabel, "Observed session"); assert.equal(observed.destinationLabel, "your wallet");
  const developer = submissionReading({ ...snapshot, scope: { ...scope, destination: "developerContribution" } }, "session");
  assert.equal(developer.accepted, 2); assert.equal(developer.rejected, 1);
});

test("expired, unavailable, stopped and regressed work never lights success indicators", () => {
  const accepted = { ...session, telemetry: { ...session.telemetry, results: { accepted: 3, rejected: 1 } } };
  const snapshot = instrumentSnapshot(accepted, null, { now });
  assert.equal(submissionReading(snapshot).successful, true);
  for (const state of [instrumentSnapshot(accepted, null, { now: now + 5001 }), instrumentSnapshot(accepted, null, { now, unavailable: true }), instrumentSnapshot({ ...accepted, state: "stopped" }, null, { now })]) {
    assert.equal(submissionReading(state).successful, false);
    assert.equal(submissionReading(state).ratio, .75, "last known ratio is still a labelled historical reading");
  }
  const regressed = { ...snapshot, scope: { ...scope, resultCountersReliable: false } };
  assert.equal(submissionReading(regressed).ratio, null); assert.equal(submissionReading(regressed).successful, false);
  for (const results of [{ accepted: null, rejected: 0 }, { accepted: -1, rejected: 2 }, { accepted: NaN, rejected: 1 }]) {
    assert.equal(submissionReading({ ...snapshot, telemetry: { results } }).ratio, null);
  }
});

test("Stop retains a detached historical process; Starting never reattributes it", () => {
  const history = observeHashrate(initialHistory(), session, { now });
  const stopped = instrumentSnapshot({ ...session, state: "stopped", telemetry: null }, history, { now });
  assert.equal(stopped.freshness, "historical"); assert.equal(stopped.scope.processRunId, "process-a");
  const starting = instrumentSnapshot({ ...session, state: "starting", telemetry: null, telemetryScope: { ...scope, processRunId: "process-b" } }, history, { now });
  assert.equal(starting.telemetry, null); assert.equal(starting.freshness, "unavailable");
  const changed = instrumentSnapshot({ ...session, telemetryScope: { ...scope, processRunId: "process-b" } }, history, { now });
  assert.equal(changed.freshness, "stale");
});

test("device sampling has an independent clock and preserves real zero and missing values", () => {
  const device = { sampledAtUnixMs: now, cpu: { usagePercent: 0 }, memory: { usagePercent: null, usedBytes: 0, totalBytes: 0 } };
  const reading = hardwareReading(device, now);
  assert.equal(reading.cpu, 0); assert.equal(reading.memory, null); assert.equal(reading.usedBytes, 0);
  assert.equal(reading.freshness, "fresh");
  assert.equal(hardwareReading(device, now + DEVICE_FRESH_MS + 1).freshness, "stale");
  assert.equal(hardwareReading(null, now).freshness, "unavailable");
  assert.equal(hardwareReading({ ...device, sampledAtUnixMs: now + 1 }, now).freshness, "stale");
  assert.equal(hardwareReading({ ...device, cpu: { usagePercent: 101 } }, now).cpu, null);
});
