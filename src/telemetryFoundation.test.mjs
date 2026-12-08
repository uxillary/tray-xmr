import test from "node:test";
import assert from "node:assert/strict";
import { telemetryFoundation, observeResultFeedback } from "./telemetryFoundation.mjs";
import { initialHistory, observeHashrate } from "./hashrateHistory.mjs";

const now = 100000;
const totals = { userWallet: { accepted: 8, rejected: 1 }, developerContribution: { accepted: 2, rejected: 0 } };
const scope = { processRunId: "process-1", miningSessionId: "explicit-1", destination: "userWallet", resultCountersReliable: true, sessionObserved: totals, appRunObserved: totals };
const session = { state: "mining", processId: 42, telemetryFreshness: "fresh", telemetryScope: scope, sessionDurationSeconds: 120,
  telemetry: { sampleTimeUnixMs: now, shortHashrate: 0, uptimeSeconds: 12, results: { accepted: 0, rejected: 0 }, poolConnection: { state: "connected", pingMs: 0 } } };
const event = (id, overrides = {}) => ({ id, sessionId: "process-1", miningSessionId: "explicit-1", destination: "userWallet", source: "xmrigSummary", occurredAtUnixMs: now, kind: { type: "resultsAccepted", data: { count: 2 } }, ...overrides });

test("process zeros, observed session totals, app time and no-submission quality stay distinct", () => {
  const history = observeHashrate(initialHistory(), session, { now });
  const view = telemetryFoundation(session, history, { now });
  assert.equal(view.freshness, "fresh");
  assert.equal(view.performance.liveRate, 0);
  assert.equal(view.performance.mean, 0);
  assert.equal(view.process.accepted, 0);
  assert.equal(view.process.acceptanceRatio, null);
  assert.equal(view.session.observedResults.userWallet.accepted, 8);
  assert.equal(view.session.activeDurationSeconds, null);
  assert.equal(view.appRun.accountedActiveSeconds, 120);
  assert.equal(view.process.uptimeSeconds, 12);
  assert.equal(view.connection.pingMs, 0);
});

test("freshness expiry and unavailable lifecycle never provide a live rate", () => {
  assert.equal(telemetryFoundation(session, null, { now: now + 5001 }).freshness, "stale");
  for (const state of ["starting", "stopping", "stopped", "error", "paused"]) {
    assert.equal(telemetryFoundation({ ...session, state }, null, { now }).performance.liveRate, null);
  }
  for (const time of [null, 0, NaN, now + 1]) {
    assert.equal(telemetryFoundation({ ...session, telemetry: { ...session.telemetry, sampleTimeUnixMs: time } }, null, { now }).freshness, "stale");
  }
  assert.equal(telemetryFoundation(session, null, { now, unavailable: true }).freshness, "unavailable");
  assert.equal(telemetryFoundation(null, null, { now }).process.accepted, null);
});

test("initial replay and remount baseline silently; repeated polls and navigation never repeat feedback", () => {
  const events = [event("a"), event("b")];
  let next = observeResultFeedback(null, events, session, { now });
  assert.deepEqual(next, { cursor: "b", feedback: [] });
  next = observeResultFeedback(next.cursor, [...events, event("c")], session, { now });
  assert.deepEqual(next.feedback.map(e => e.id), ["c"]);
  assert.equal(next.feedback[0].kind.data.count, 2);
  assert.deepEqual(observeResultFeedback(next.cursor, [...events, event("c")], session, { now }).feedback, []);
  assert.deepEqual(observeResultFeedback(null, [...events, event("c")], session, { now }).feedback, []);
  assert.deepEqual(observeResultFeedback("evicted", events, session, { now }).feedback, []);
});

test("old process, old session, contribution switch, absent attribution and historical events are consumed silently", () => {
  for (const override of [
    { sessionId: "old-process" }, { miningSessionId: "old-session" }, { destination: "developerContribution" },
    { miningSessionId: undefined }, { destination: undefined }, { source: "emberLifecycle" },
    { occurredAtUnixMs: now - 5001 }, { occurredAtUnixMs: now + 1 },
    { kind: { type: "resultsAccepted", data: { count: 0 } } },
  ]) {
    assert.deepEqual(observeResultFeedback("a", [event("a"), event("b", override)], session, { now }), { cursor: "b", feedback: [] });
  }
  const rejected = event("b", { kind: { type: "resultsRejected", data: { count: 1 } } });
  assert.deepEqual(observeResultFeedback("a", [event("a"), rejected], session, { now }).feedback, [rejected]);
});

test("unavailable polling consumes new events without delayed replay on recovery", () => {
  const events = [event("a"), event("b")];
  const next = observeResultFeedback("a", events, session, { now, unavailable: true });
  assert.deepEqual(next, { cursor: "b", feedback: [] });
  assert.deepEqual(observeResultFeedback(next.cursor, events, session, { now }).feedback, []);
  assert.deepEqual(observeResultFeedback("a", events, { ...session, telemetryScope: null }, { now }).feedback, []);
  assert.deepEqual(observeResultFeedback("a", events, { ...session, telemetryScope: { ...scope, resultCountersReliable: false } }, { now }).feedback, []);
});

test("opaque process run identity clears history even with a reused PID and uninterrupted Mining", () => {
  const first = observeHashrate(initialHistory(), session, { now });
  const switched = { ...session, telemetryScope: { ...scope, processRunId: "process-2", destination: "developerContribution" }, telemetry: { ...session.telemetry, sampleTimeUnixMs: now + 1000, shortHashrate: 400 } };
  const history = observeHashrate(first, switched, { now: now + 1000 });
  assert.deepEqual(history.samples.map(p => p.rate), [400]);
  assert.equal(history.report.scope.miningSessionId, "explicit-1");
  assert.equal(history.report.developerSlot, true);
  assert.equal(first.report.scope.destination, "userWallet");
  const cached = observeHashrate(first, { ...switched, telemetry: session.telemetry }, { now: now + 1000 });
  assert.equal(cached.report, null);
  assert.deepEqual(cached.samples, []);
});
