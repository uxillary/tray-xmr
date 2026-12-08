import test from "node:test";
import assert from "node:assert/strict";
import { initialVisualFeedback, observeVisualFeedback, visibleFeedback, FEEDBACK_MS } from "./livingTelemetry.mjs";
import { pingReading, hugePagesReading } from "./telemetryInstruments.mjs";

const now = 100000;
const scope = { processRunId: "process-a", miningSessionId: "session-a", destination: "userWallet", resultCountersReliable: true };
const session = { state: "mining", startupStage: null, telemetryFreshness: "fresh", telemetryScope: scope,
  telemetry: { sampleTimeUnixMs: now, shortHashrate: 500 } };
const event = (id, count = 1, type = "resultsAccepted", overrides = {}) => ({ id, occurredAtUnixMs: now, sessionId: scope.processRunId,
  miningSessionId: scope.miningSessionId, destination: scope.destination, source: "xmrigSummary", kind: { type, data: { count } }, ...overrides });
const baseline = () => observeVisualFeedback(initialVisualFeedback(), [event("a")], session, { now });

test("one bounded coordinated pulse carries actual accepted and rejected increases, without poll replay", () => {
  const events = [event("a"), event("b", 4), event("c", 2, "resultsRejected"), event("d", 3)];
  const state = observeVisualFeedback(baseline(), events, session, { now });
  assert.equal(state.pulse.accepted, 7);
  assert.equal(state.pulse.rejected, 2);
  assert.deepEqual(state.pulse.events, ["b", "c", "d"]);
  const poll = observeVisualFeedback(state, events, session, { now: now + 1000 });
  assert.equal(poll.pulse, state.pulse, "polling never extends or restarts the cue");
  assert.equal(visibleFeedback(poll, session, { now: now + FEEDBACK_MS }), null);
  assert.equal(observeVisualFeedback(poll, events, session, { now: now + FEEDBACK_MS }).pulse, null);
  assert.equal(observeVisualFeedback(initialVisualFeedback(), events, session, { now }).pulse, null, "App remount establishes a silent baseline");
});

test("navigation consumes its batch, masks old feedback immediately and never replays on return", () => {
  const events = [event("a"), event("b", 5)];
  const active = observeVisualFeedback(baseline(), events, session, { now });
  assert.equal(visibleFeedback(active, session, { now, surface: "statistics" }), null);
  const away = observeVisualFeedback(active, [...events, event("c")], session, { now, surface: "statistics" });
  assert.equal(away.pulse, null);
  const back = observeVisualFeedback(away, [...events, event("c")], session, { now, surface: "home" });
  assert.equal(back.pulse, null);
});

test("process/session/destination transitions and every non-live state mask an in-flight cue", () => {
  const active = observeVisualFeedback(baseline(), [event("a"), event("b")], session, { now });
  for (const state of ["ready", "starting", "stopping", "stopped", "error", "paused"]) {
    const changed = { ...session, state };
    assert.equal(visibleFeedback(active, changed, { now }), null);
    assert.equal(observeVisualFeedback(active, [event("a"), event("b"), event("c")], changed, { now }).pulse, null);
  }
  for (const change of [{ processRunId: "process-b" }, { miningSessionId: "session-b" }, { destination: "developerContribution" }, { resultCountersReliable: false }]) {
    const changed = { ...session, telemetryScope: { ...scope, ...change } };
    assert.equal(visibleFeedback(active, changed, { now }), null);
  }
  assert.equal(visibleFeedback(active, session, { now: now + 5001 }), null);
  assert.equal(visibleFeedback(active, session, { now, unavailable: true }), null);
});

test("hidden, unavailable, stale, wrong-association and historical batches cannot catch up later", () => {
  for (const options of [{ visible: false }, { unavailable: true }, { now: now + 5001 }]) {
    const events = [event("a"), event("b", 4)];
    const suppressed = observeVisualFeedback(baseline(), events, session, { now, ...options });
    assert.equal(suppressed.pulse, null);
    assert.equal(observeVisualFeedback(suppressed, events, session, { now }).pulse, null);
  }
  for (const change of [{ sessionId: "old" }, { miningSessionId: "old" }, { destination: "developerContribution" }, { destination: undefined }, { occurredAtUnixMs: now - 5001 }]) {
    assert.equal(observeVisualFeedback(baseline(), [event("a"), event("b", 4, "resultsAccepted", change)], session, { now }).pulse, null);
  }
});

test("developer work is separately identified and replayed seen IDs remain silent", () => {
  const developer = { ...session, telemetryScope: { ...scope, processRunId: "dev", destination: "developerContribution" } };
  const devEvent = id => event(id, 6, "resultsAccepted", { sessionId: "dev", destination: "developerContribution" });
  const switched = observeVisualFeedback(baseline(), [event("a"), devEvent("b")], developer, { now });
  assert.equal(switched.pulse, null, "switch batch establishes the new scope");
  const next = observeVisualFeedback(switched, [event("a"), devEvent("b"), devEvent("c")], developer, { now });
  assert.equal(next.pulse.destination, "developerContribution");
  assert.equal(next.pulse.accepted, 6);
  const expired = { ...next, pulse: null };
  assert.equal(observeVisualFeedback(expired, [devEvent("c"), devEvent("b")], developer, { now }).pulse, null);
});

test("ping sentinel and deliberately disabled Huge Pages get qualified without rewriting evidence", () => {
  assert.match(pingReading(0).label, /unmeasured.*0 reported/);
  assert.equal(pingReading(43).label, "43 ms");
  for (const missing of [null, undefined, -1, NaN]) assert.equal(pingReading(missing).label, "Ping unavailable");
  const pages = { allocated: 0, total: 1172 };
  const reading = hugePagesReading(pages);
  assert.equal(reading.label, `0 / ${(1172).toLocaleString()}`);
  assert.match(reading.help, /requests Huge Pages off/);
  assert.match(reading.help, /does not diagnose/);
  assert.deepEqual(pages, { allocated: 0, total: 1172 });
  assert.equal(hugePagesReading({ allocated: 2, total: 1 }).label, "Unavailable");
});
