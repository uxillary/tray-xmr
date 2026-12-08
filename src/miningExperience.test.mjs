import assert from "node:assert/strict";
import { after, test } from "node:test";
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import { renderToStaticMarkup } from "react-dom/server";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { createServer as createHttpServer } from "node:http";
import { createServer } from "vite";
import { initialHistory, observeHashrate } from "./hashrateHistory.mjs";

const vite = await createServer({ cacheDir: "node_modules/.vite-ssr-tests", configFile: false, root: fileURLToPath(new URL("../", import.meta.url)), plugins: [react(), {
  name: "static-markup-styles", enforce: "pre",
  resolveId(id) { if (id.endsWith(".css")) return "\0static-markup-style:" + id; },
  load(id) { if (id.startsWith("\0static-markup-style:")) return "export default {}"; },
}], server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null }, optimizeDeps: { noDiscovery: true }, appType: "custom" });
const { LivePerformance } = await vite.ssrLoadModule("/src/components/LivePerformance.tsx");
const { MiningSessionTelemetry } = await vite.ssrLoadModule("/src/components/MiningTelemetry.tsx");
const { EmberStream } = await vite.ssrLoadModule("/src/components/EmberStream.tsx");
const { workspaceDestination } = await vite.ssrLoadModule("/src/App.tsx");
const { MiningSetup } = await vite.ssrLoadModule("/src/components/MiningSetup.tsx");
const { EngineSetup, provisioningFailure } = await vite.ssrLoadModule("/src/components/EngineSetup.tsx");
const { SessionDiagnostics } = await vite.ssrLoadModule("/src/components/SessionDiagnostics.tsx");
const { SessionInsights } = await vite.ssrLoadModule("/src/components/SessionInsights.tsx");
const { SystemOverview } = await vite.ssrLoadModule("/src/components/SystemOverview.tsx");
const { SubmissionInstrument, HardwareInstrument, ConnectionInstrument } = await vite.ssrLoadModule("/src/components/TelemetryInstruments.tsx");
const { instrumentSnapshot } = await vite.ssrLoadModule("/src/telemetryInstruments.mjs");
const { ResultFeedbackContext, useResultFeedback } = await vite.ssrLoadModule("/src/hooks/useResultFeedback.ts");
const { WorkFeedback, WorkshopCaption } = await vite.ssrLoadModule("/src/components/WorkFeedback.tsx");
after(() => vite.close());

test("T03 React controller coordinates counters, link, journal and Home without navigation or hidden replay", async () => {
  const dom = new JSDOM('<div id="feedback"></div>', { pretendToBeVisual: true });
  const globals = ["window", "document", "HTMLElement", "IS_REACT_ACT_ENVIRONMENT"];
  const previous = globals.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true });
  const host = document.getElementById("feedback");
  const root = createRoot(host);
  const now = Date.now();
  const scope = { processRunId: "p1", miningSessionId: "s1", destination: "userWallet", resultCountersReliable: true };
  const session = { state: "mining", startupStage: null, telemetryFreshness: "fresh", telemetryScope: scope,
    telemetry: { sampleTimeUnixMs: now, shortHashrate: 500, results: { accepted: 5, rejected: 2 }, poolConnection: { state: "connected", pingMs: 40 } } };
  const event = (id, count = 1, type = "resultsAccepted") => ({ id, occurredAtUnixMs: now, source: "xmrigSummary", category: "result", severity: type === "resultsAccepted" ? "success" : "warning",
    sessionId: "p1", miningSessionId: "s1", destination: "userWallet", kind: { type, data: { count } } });
  function Harness({ events, surface = "home", snapshot = session, mounted = true }) {
    const feedback = useResultFeedback(events, snapshot, false, surface);
    const reading = instrumentSnapshot(snapshot);
    return createElement(ResultFeedbackContext.Provider, { value: feedback.pulse }, mounted && createElement("div", null,
      createElement(SubmissionInstrument, { snapshot: reading, compact: true }), createElement(ConnectionInstrument, { snapshot: reading }),
      createElement(EmberStream, { events }), createElement(WorkFeedback), createElement(WorkshopCaption, { activeWork: true, lifecycle: "mining" })));
  }
  const render = async props => { await act(() => root.render(createElement(StrictMode, null, createElement(Harness, props)))); };
  try {
    await render({ events: [event("a")] });
    assert.equal(host.querySelector(".observed-increase"), null, "StrictMode initial history is silent");
    const events = [event("a"), event("b", 4), event("c", 2, "resultsRejected")];
    await render({ events });
    assert.deepEqual([...host.querySelectorAll(".observed-increase")].map(e => e.textContent), ["+4", "+2"]);
    assert.equal(host.querySelectorAll(".connection-feedback").length, 1);
    assert.equal(host.querySelectorAll(".journal-feedback").length, 2);
    assert.match(host.querySelector(".work-feedback").textContent, /\+4 accepted\+2 rejectedYour wallet/);
    assert.match(host.querySelector(".core-caption").textContent, /\+4 ACCEPTED · YOUR WALLET/);
    const marker = host.querySelector(".observed-increase");
    const delay = marker.style.getPropertyValue("--feedback-delay");
    await render({ events: [...events] });
    assert.equal(host.querySelector(".observed-increase"), marker, "unchanged poll preserves the playing element");
    assert.equal(marker.style.getPropertyValue("--feedback-delay"), delay, "poll cannot advance the animation delay");
    await render({ events, surface: "statistics" });
    assert.equal(host.querySelector(".observed-increase"), null);
    await render({ events });
    assert.equal(host.querySelector(".journal-feedback"), null, "return navigation never replays");
    const next = [...events, event("d", 3)];
    await render({ events: next });
    assert.equal(host.querySelector(".observed-increase").textContent, "+3");
    await render({ events: next, mounted: false });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 30)); });
    await render({ events: next });
    assert.ok(parseInt(host.querySelector(".observed-increase").style.getPropertyValue("--feedback-delay")) <= -30, "remounted consumer resumes remaining lifetime");
    await render({ events: next, snapshot: { ...session, state: "stopping" } });
    assert.equal(host.querySelector(".connection-feedback"), null, "Stop immediately removes operational reactions");
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    await act(() => document.dispatchEvent(new window.Event("visibilitychange")));
    const hiddenEvents = [...next, event("e", 5)];
    await render({ events: hiddenEvents });
    assert.equal(host.querySelector(".observed-increase"), null);
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    await act(() => document.dispatchEvent(new window.Event("visibilitychange")));
    assert.equal(host.querySelector(".observed-increase"), null, "hidden work does not replay on return");
    const latest = [...hiddenEvents, event("f", 7)];
    await render({ events: latest });
    assert.equal(host.querySelector(".observed-increase").textContent, "+7");
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 1850)); });
    assert.equal(host.querySelector(".observed-increase"), null, "cue expires even without another poll");
    assert.equal(host.querySelector(".journal-feedback"), null);
  } finally {
    await act(() => root.unmount()); dom.window.close();
    globals.forEach((name, i) => { if (previous[i]) Object.defineProperty(globalThis, name, previous[i]); else delete globalThis[name]; });
  }
});

test("device indicators preserve genuine zero readings and omit unavailable measurements", () => {
  const snapshot = { cpu: { usagePercent: 0, logicalProcessors: 16, model: "Fixture CPU" }, memory: { usagePercent: 37.5, usedBytes: 3 * 1024 ** 3, totalBytes: 8 * 1024 ** 3 }, activity: { state: "unknown" }, power: { source: "unknown" } };
  const html = renderToStaticMarkup(createElement(SystemOverview, { snapshot }));
  assert.match(html, /role="meter" aria-label="Processor utilisation"[^>]*aria-valuenow="0"/);
  assert.match(html, /role="meter" aria-label="Memory utilisation"[^>]*aria-valuenow="37.5"/);
  const unavailable = renderToStaticMarkup(createElement(SystemOverview, { snapshot: null }));
  assert.doesNotMatch(unavailable, /role="meter"/);
  assert.equal(new JSDOM(unavailable).window.document.querySelectorAll(".segmented-meter.is-unavailable").length, 2);
});

test("provisioning failures expose one actionable category, safe copying and explicit retry", () => {
  for (const category of ["network", "releaseUnavailable", "signature", "integrity", "extraction", "filesystem", "securitySoftware", "installationMetadata", "internal"]) {
    const failure = { category, message: `Actionable ${category} recovery`, technical: `Sanitized ${category} boundary`, retryable: true };
    assert.deepEqual(provisioningFailure(failure), failure);
    const html = renderToStaticMarkup(createElement(EngineSetup, { setup: { engine: "notInstalled", engineVersion: "6.26.0" }, blocked: false, provisioning: { running: false, progress: { state: "error", detail: failure }, install() {}, recheck() {} } }));
    assert.match(html, new RegExp(`Actionable ${category} recovery`));
    assert.equal((html.match(/role="alert"/g) ?? []).length, 1);
    assert.match(html, /Retry engine setup/);
    assert.match(html, /Copy engine diagnostics/);
    assert.doesNotMatch(html, /save that change/);
  }
  assert.equal(provisioningFailure("private exception containing credentials").category, "internal");
  assert.doesNotMatch(JSON.stringify(provisioningFailure({ category: "unknown", message: "private", technical: "secret", retryable: true })), /private|secret/);
  const unsupported = renderToStaticMarkup(createElement(EngineSetup, { setup: { engine: "unsupported", engineVersion: "6.26.0" }, blocked: false, provisioning: { running: false, progress: null } }));
  assert.match(unsupported, /Unavailable on this device/);
  assert.doesNotMatch(unsupported, /Retry engine setup|Set up engine|Repair engine/);
});

const setup = {
  engine: "ready", engineIssue: null, engineVersion: "6.26.0", walletMasked: "48…ABC", pool: { host: "pool.example", port: 3333, tls: true, worker: null },
  profile: "quiet", logicalProcessors: 16, threads: 4,
  profileOptions: [{ profile: "quiet", threads: 4 }, { profile: "balanced", threads: 8 }, { profile: "performance", threads: 16 }],
  revision: 1, acknowledged: true, ready: true, startAllowed: true, startReason: "ready", checks: [], storageError: null,
};

function renderSession(overrides = {}, props = {}) {
  const session = {
    state: "mining", processId: 42, sessionDurationSeconds: 65, telemetryFreshness: "fresh", error: null,
    telemetry: {
      sampleTimeUnixMs: Date.now(),
      shortHashrate: 873, mediumHashrate: 860, longHashrate: 820,
      results: { accepted: 3, rejected: 0, total: 3, currentJobDifficulty: 10000, acceptedDifficultyTotal: 30000 },
      poolConnection: { state: "connected", algorithm: "rx/0", currentJobDifficulty: 10000 }, cpuHugePages: { allocated: 0, total: 16 },
    },
    startupStage: null, startupElapsedMs: null, startupTimings: [], diagnostics: [], captureHealth: null,
    contribution: { active: false, developerSlot: false, secondsToSwitch: null, userActiveSeconds: 0, developerActiveSeconds: 0, developerWallet: "" },
    ...overrides,
  };
  return renderToStaticMarkup(createElement(MiningSessionTelemetry, { session, setup, onStop() {}, stopping: false, ...props }));
}

test("mining composition keeps status, pool, configured threads, work and details accessible", () => {
  const html = renderSession();
  assert.equal(new JSDOM(html).window.document.querySelector(".workspace-status h2").textContent, "Mining");
  assert.match(html, /Current hashrate<\/span><strong><span>873<\/span><small>H\/s<\/small>/);
  assert.match(html, /This PC to pool\. Pool status: Connected/);
  assert.match(html, /Quiet, 4 of 16 CPU threads configured/);
  assert.match(html, /1m 5s/);
  assert.match(html, /Accepted<\/span><strong>3/);
  assert.match(html, /Rejected<\/span><strong>0/);
  assert.match(html, /<summary>Details<\/summary>/);
  assert.match(html, /Stop mining/);
  assert.match(html, /data-pose="mining"/);
  assert.match(html, /data-active-work="true"/);
  assert.match(html, /living-core\/v3\/character\.png/);
  assert.doesNotMatch(html, /class="ember-core /);
  assert.doesNotMatch(html, /class="operation-rate[^"]*" aria-live/);
});

test("starting reserves metrics, while stale and disconnected values remain truthful", () => {
  const starting = renderSession({ state: "starting", processId: 42, sessionDurationSeconds: null, telemetryFreshness: "unavailable", telemetry: null, startupStage: "waitingForMiner" });
  assert.equal(new JSDOM(starting).window.document.querySelector(".workspace-status h2").textContent, "Starting");
  assert.match(starting, /Last reported hashrate<\/span><strong>—/);
  assert.match(starting, /Pool status: Unavailable/);
  assert.match(starting, /Accepted<\/span><strong>—/);
  assert.match(starting, /Stop mining/);

  const stale = renderSession({ telemetryFreshness: "stale", telemetry: { sampleTimeUnixMs: Date.now(), shortHashrate: 0, results: { accepted: 0, rejected: 2 }, poolConnection: { state: "disconnected" } } });
  assert.match(stale, /Updates delayed/);
  assert.match(stale, /<strong><span>0<\/span><small>H\/s<\/small><\/strong>/);
  assert.match(stale, /Pool status: Last reported · Disconnected/);
  assert.match(stale, /Last rejected<\/span><strong>2/);
  assert.match(stale, /data-pose="miningQuiet"/);
  assert.doesNotMatch(stale, /crystal-lit\.png|data-active-work="true"/);
});

test("failed polling overrides cached Mining while preserving Stop and last-known measurements", () => {
  const html = renderSession({}, { statusUnavailable: true });
  assert.equal(new JSDOM(html).window.document.querySelector(".workspace-status h2").textContent, "Status unavailable");
  assert.match(html, /data-pose="unavailable"/);
  assert.match(html, /Status unavailable · last reported readings/);
  assert.match(html, /Last reported · 10-second average/);
  assert.match(html, /Stop mining/);
  assert.match(html, /<span>873<\/span><small>H\/s<\/small>/);
  assert.doesNotMatch(html, /data-active-work="true"|crystal-lit\.png|Ember is tending/);
});

test("Mining uses shared lifecycle poses, reduced motion and a persistent disabled stopping control", () => {
  for (const state of ["starting", "mining", "stopping", "stopped", "paused", "error", "unavailable"]) {
    const html = renderSession({ state }, { reducedMotion: true });
    assert.match(html, new RegExp(`data-pose="${state}"`));
    assert.match(html, /living-core--still/);
    assert.match(html, /data-frame="0"/);
    assert.match(html, /aria-hidden="true"/);
    if (state !== "mining") assert.doesNotMatch(html, /data-active-work="true"/);
    if (state === "stopping") assert.match(html, /disabled="">Stopping…<\/button>/);
  }
  assert.match(renderSession({}, { stopping: true }), /disabled="">Stopping…<\/button>/);
});

test("unavailable and missing-rate telemetry suppress tending without inventing zero", () => {
  for (const overrides of [{ telemetryFreshness: "unavailable" }, { telemetry: null }, { telemetry: { shortHashrate: null } }]) {
    const html = renderSession(overrides);
    assert.match(html, /data-pose="miningQuiet"/);
    assert.doesNotMatch(html, /data-active-work="true"|crystal-lit\.png/);
    if (!overrides.telemetryFreshness) assert.match(html, /<strong>Unavailable<\/strong>/);
    if (overrides.telemetry === null) assert.doesNotMatch(html, />Live telemetry</);
  }
  const unknown = renderSession({ state: "futureState" });
  assert.equal(new JSDOM(unknown).window.document.querySelector(".workspace-status h2").textContent, "Status unavailable");
  assert.match(unknown, /Status unavailable · last reported readings/);
  assert.doesNotMatch(unknown, /No active session|data-active-work="true"/);
});

test("ready setup places Start before editable setup details; active session exposes Stop", () => {
  const callbacks = { onChange() {}, refresh: async () => {}, refreshSession: async () => {}, events: [], eventsUnavailable: false };
  const ready = renderToStaticMarkup(createElement(MiningSetup, { ...callbacks, setup, session: { state: "ready", startupStage: null, processId: null }, sessionStatusUnavailable: false, diagnosticsMode: false, diagnosticRunning: false, copyDiagnostics() {} }));
  assert.match(ready, /Start mining/);
  assert.doesNotMatch(ready, /aria-labelledby="step-wallet"/);
  assert.match(ready, /Operational journal/);

  const active = renderToStaticMarkup(createElement(MiningSetup, { ...callbacks, setup, session: { state: "mining", startupStage: null, processId: 42, sessionDurationSeconds: 1, telemetryFreshness: "fresh", telemetry: null, error: null, contribution: { active: false } }, sessionStatusUnavailable: false, diagnosticsMode: false, diagnosticRunning: false, copyDiagnostics() {} }));
  assert.match(active, /Stop mining/);
});

test("missing, expired and future sample timestamps never light the workshop", () => {
  for (const sampleTimeUnixMs of [null, NaN, 0, Date.now() - 6000, Date.now() + 60000]) {
    const html = renderSession({ telemetry: { shortHashrate: 873, sampleTimeUnixMs } });
    assert.doesNotMatch(html, /data-active-work="true"|crystal-lit\.png/);
    assert.match(html, /Updates delayed|Telemetry unavailable/);
    assert.match(html, /Last reported · 10-second average/);
    const unavailable = renderSession({ telemetryFreshness: "unavailable", telemetry: { shortHashrate: 873, sampleTimeUnixMs } });
    assert.match(unavailable, /Telemetry unavailable/);
    assert.doesNotMatch(unavailable, /Updates delayed/);
  }
});

test("terminal scenes preserve setup recovery and unavailable status retains its retry action", () => {
  const props = { setup, onChange() {}, refresh: async () => {}, refreshSession: async () => {}, events: [], eventsUnavailable: false, diagnosticsMode: false, diagnosticRunning: false, copyDiagnostics() {} };
  const stopped = { state: "stopped", startupStage: null, processId: null, telemetryFreshness: "unavailable", telemetry: null, error: null, diagnostics: [], startupTimings: [], contribution: { active: false } };
  const html = renderToStaticMarkup(createElement(MiningSetup, { ...props, session: stopped, sessionStatusUnavailable: false }));
  assert.match(html, /data-pose="stopped"/);
  assert.match(html, /Start again/);
  assert.match(html, /Operational journal/);
  assert.doesNotMatch(html, /aria-labelledby="step-wallet"/);
  assert.doesNotMatch(html, /Stop mining/);
  const failed = renderToStaticMarkup(createElement(MiningSetup, { ...props, session: null, sessionStatusUnavailable: true }));
  assert.match(failed, /data-pose="unavailable"/);
  assert.match(failed, /Check session status/);
  assert.doesNotMatch(failed, /Start mining|Stop mining/);
});

test("intentional rest is calm, retained readings are historical and failures remain visible", () => {
  for (const state of ["stopped", "ready", "notConfigured"]) {
    const html = renderSession({ state, telemetryFreshness: "unavailable", telemetry: null, sessionDurationSeconds: null });
    assert.match(html, /operation-resting/);
    assert.match(html, state === "stopped" ? /Session stopped/ : state === "ready" ? /Ready to begin/ : /Your workshop starts here/);
    assert.match(html, /Pool status: Unavailable/);
    assert.match(html, /Not running/);
    assert.doesNotMatch(html, /Live telemetry|data-active-work="true"/);
  }
  const stopped = renderSession({ state: "stopped" });
  assert.match(stopped, /Last reported: 873 H\/s · no live hashrate/);
  assert.match(stopped, /App mining time/);
  assert.match(stopped, /Last accepted/);
  assert.match(stopped, /Last rejected/);
  assert.doesNotMatch(stopped, /Pool status: Connected|Live telemetry/);
  const failed = renderSession({ state: "stopped" }, { statusUnavailable: true });
  assert.doesNotMatch(failed, /Session stopped|operation-resting/);
  assert.match(failed, /Status unavailable/);
  const error = renderSession({ state: "stopped", error: { kind: "stopFailed", message: "Engine still running" } });
  assert.doesNotMatch(error, /operation-resting/);
});

test("Home handles all legacy destinations and Settings remains separate", () => {
  for (const path of ["/", "/home", "/overview", "/mining"]) {
    assert.equal(workspaceDestination(path), "home");
    assert.equal(workspaceDestination("/", "#" + path), "home");
  }
  for (const section of ["statistics", "activity", "setup", "settings"]) {
    assert.equal(workspaceDestination("/" + section), section);
    assert.equal(workspaceDestination("/", "#/" + section), section);
  }
  assert.equal(workspaceDestination("/mining-setup"), "setup");
  assert.equal(workspaceDestination("/settings"), "settings");
  assert.equal(workspaceDestination("/", "#/settings"), "settings");
});

test("First-run Home leads with setup and a workshop, with no forms or empty analytics", () => {
  const props = { setup: { ...setup, ready: false, walletMasked: null }, onChange() {}, refresh: async () => {}, refreshSession: async () => {}, events: [], eventsUnavailable: false, diagnosticsMode: false, diagnosticRunning: false, copyDiagnostics() {} };
  for (const state of ["notConfigured", "ready", "stopped", "error"]) {
    const html = renderToStaticMarkup(createElement(MiningSetup, { ...props, session: { state, processId: null, startupStage: null, diagnostics: [], startupTimings: [], telemetry: null, contribution: { active: false } }, sessionStatusUnavailable: false }));
    assert.equal((html.match(/class="living-core /g) ?? []).length, 1);
    assert.match(html, /Set up Ember/);
    assert.doesNotMatch(html, /aria-label="Setup steps"|wallet-address/);
    if (state !== "error") assert.doesNotMatch(html, /performance-ranges|performance-plot/);
    assert.match(html, /class="home-journal"/);
    assert.match(html, /Operational journal/);
    assert.doesNotMatch(html, /class="ember-stream-row /);
  }
});

test("unknown status blocks Start while cached active ownership retains Stop even without readiness", () => {
  const props = { onChange() {}, refresh: async () => {}, refreshSession: async () => {}, events: [], eventsUnavailable: false, diagnosticsMode: false, diagnosticRunning: false, copyDiagnostics() {} };
  for (const session of [null, { state: "unavailable", startupStage: null, processId: null }, { state: "unknown", startupStage: null, processId: null }]) {
    const html = renderToStaticMarkup(createElement(MiningSetup, { ...props, setup, session, sessionStatusUnavailable: false }));
    assert.doesNotMatch(html, /Start mining/);
    assert.match(html, /Check session status/);
  }
  const html = renderToStaticMarkup(createElement(MiningSetup, { ...props, setup: null, session: { state: "mining", processId: 42, telemetry: null, startupStage: null, contribution: { active: false } }, sessionStatusUnavailable: true }));
  assert.match(html, /Stop mining/);
});

test("Activity renders supplied bounded events in backend order with severity and no technical clutter", () => {
  const events = Array.from({ length: 300 }, (_, i) => ({ id: `event-${i}`, occurredAtUnixMs: 1000+i, category: "system", severity: i % 2 ? "error" : "informational", source: "emberLifecycle", sessionId: "fixture", kind: { type: "miningStarted", data: { profile: "quiet", configuredThreads: 4 } } }));
  const html = renderToStaticMarkup(createElement(EmberStream, { events }));
  assert.equal((html.match(/class="ember-stream-row /g) ?? []).length, 256);
  assert.ok(html.indexOf('data-event-id="event-44"') < html.indexOf('data-event-id="event-299"'));
  assert.doesNotMatch(html, /data-event-id="event-43"/);
  assert.match(html, /ember-stream-row--error/);
  assert.match(html, /this app run only/);
  const activityDom = new JSDOM(html).window.document;
  assert.equal(activityDom.querySelectorAll("details.stream-event-detail:not([open])").length, 256, "technical content stays inside closed disclosures");
  assert.ok(activityDom.querySelector(".stream-event-detail summary").textContent === "Details");
  const quiet = renderToStaticMarkup(createElement(EmberStream, { events: [] }));
  assert.equal(new JSDOM(quiet).window.document.querySelectorAll("li").length, 0);
  const failed = renderToStaticMarkup(createElement(EmberStream, { events: events.slice(-2), unavailable: true }));
  assert.match(failed, /Last received events retained/);
  assert.equal((failed.match(/class="ember-stream-row /g) ?? []).length, 2);
});

test("Settings retains the same owned Stop control while hiding the scene and everyday feed", () => {
  const props = { controlsOnly: true, setup, onChange() {}, refresh: async () => {}, refreshSession: async () => {}, events: [], eventsUnavailable: false, diagnosticsMode: false, diagnosticRunning: false, copyDiagnostics() {} };
  for (const state of ["starting", "mining", "stopping"]) {
    const html = renderToStaticMarkup(createElement(MiningSetup, { ...props, session: { state, processId: 42, startupStage: null, telemetry: null }, sessionStatusUnavailable: true }));
    assert.match(html, state === "stopping" ? /Stopping…/ : /Stop mining/);
    assert.doesNotMatch(html, /class="living-core|Live activity|Start mining/);
  }
  assert.equal(renderToStaticMarkup(createElement(MiningSetup, { ...props, session: { state: "ready", processId: null, startupStage: null }, sessionStatusUnavailable: false })), "");
});

test("Diagnostics keeps all stage/capture errors in a named modal with separately focusable raw output", () => {
  const session = { processId: 42, state: "error", error: { kind: "stopFailed", message: "Engine may still be running" }, startupStage: null, startupTimings: [{ stage: "startingXmrig", elapsedMs: 0 }], diagnostics: [{ source: "supervisor", message: "Sanitized test note" }], captureHealth: { stdoutReaderStarted: true, stderrReaderStarted: true, sanitizedLinesObserved: 0, stdoutEofObserved: false, stderrEofObserved: true, stdoutReadError: "readFailure", stderrReadError: "pipeClosed" } };
  const html = renderToStaticMarkup(createElement(SessionDiagnostics, { session, diagnosticsMode: true, copyDiagnostics() {} }));
  assert.match(html, /<dialog[^>]*aria-labelledby="diagnostics-title"/);
  assert.match(html, /aria-label="Close diagnostics"/);
  assert.match(html, /Engine may still be running/);
  assert.match(html, /readFailure/); assert.match(html, /pipeClosed/);
  assert.match(html, /<dd>0 ms<\/dd>/); assert.match(html, /Sanitized test note/);
  assert.match(html, /role="region" aria-label="Sanitized engine output" tabindex="0"/);
  assert.match(html, /Copy sanitized report/);
  assert.doesNotMatch(html, /<dialog[^>]* open/);
});


test("performance chart labels actual averages, range, units and separated observations", () => {
  const history = { samples: [{ time: 1000000, rate: 0, segment: 1 }, { time: 1001000, rate: 1250, segment: 1 }, { time: 1010000, rate: 1400, segment: 2 }], endTime: 1010000 };
  const html = renderToStaticMarkup(createElement(LivePerformance, { history, live: true }));
  assert.match(html, /10-second average/);
  assert.match(html, /Observed range 0 H\/s to 1.4 kH\/s/);
  assert.equal((html.match(/class="performance-line"/g) ?? []).length, 2);
  assert.equal(new JSDOM(html).window.document.querySelectorAll(".performance-point").length, 3);
  assert.equal(new JSDOM(html).window.document.querySelectorAll(".performance-point.is-isolated").length, 1);
  assert.doesNotMatch(html, /class="performance-live-contact"/, "expired observations have no live endpoint");
  assert.match(html, /tabindex="0"/);
  assert.match(html, /Left and right arrows inspect actual observations/);
  assert.doesNotMatch(html, /<animate|instantaneous|earnings/i);
  const stopped = renderToStaticMarkup(createElement(LivePerformance, { history, live: false }));
  assert.match(stopped, /Recent session · historical/);
  const stale = renderToStaticMarkup(createElement(LivePerformance, { history, live: true, delayed: true }));
  assert.match(stale, /Signal interrupted · gaps preserved/);
  const empty = renderToStaticMarkup(createElement(LivePerformance, { history: { samples: [], endTime: null }, live: false }));
  assert.match(empty, /No confirmed observations yet/);
  assert.doesNotMatch(empty, /class="performance-point"|tabindex="0"/);
});

test("session failures appear before the performance plot with cached errors labelled", () => {
  const html = renderSession({ state: "error", error: { message: "Engine may still be running" } });
  assert.ok(html.indexOf("Engine may still be running") < html.indexOf('class="live-performance"'));
  assert.match(html, /workspace-session-error" role="alert"/);
  assert.match(html, /Stop mining/);
  const cached = renderSession({ error: { message: "Lost contact" } }, { statusUnavailable: true });
  assert.match(cached, /Last reported error: Lost contact/);
});

test("graph ranges and selected-window statistics are accessible without fabricated data", () => {
  const history = { ...initialHistory(), samples: [{ time: 1000000, rate: 0, segment: 1 }, { time: 1001000, rate: 200, segment: 1 }], endTime: 1001000 };
  const html = renderToStaticMarkup(createElement(LivePerformance, { history, live: true }));
  assert.match(html, /aria-label="Performance time range"/);
  assert.match(html, /aria-pressed="true">2 min/);
  assert.match(html, /aria-pressed="false">5 min/);
  assert.match(html, /aria-pressed="false">15 min/);
  assert.match(html, /Observed mean <strong>100 H\/s/);
  assert.match(html, /Observed peak <strong>200 H\/s/);
  assert.match(html, /Mean line/);
  assert.match(html, /1s observed span \/ 2m selected/);
  assert.match(html, /not time-weighted/);
});

test("Insights keeps configured allocation separate from utilisation and missing result denominators", () => {
  const render = (accepted, rejected) => {
    const session = { state: "mining", processId: 42, telemetryFreshness: "fresh", telemetry: { sampleTimeUnixMs: 1000000, shortHashrate: 0, results: { accepted, rejected } } };
    const history = observeHashrate(initialHistory(), session, { now: 1000000 });
    return renderToStaticMarkup(createElement(SessionInsights, { history, session, setup, windowMs: 900000, live: true, delayed: false }));
  };
  const empty = render(0, 0);
  assert.match(empty, /No submissions reported yet/);
  assert.match(empty, /Acceptance ratio unavailable/);
  assert.doesNotMatch(empty, /100.0%/);
  assert.match(empty, /4 of 16 CPU threads configured/);
  assert.match(empty, /not CPU utilisation/);
  assert.match(empty, /Active thread count is not reported/);
  assert.match(empty, /0s<\/b> connected intervals/);
  assert.match(render(0, 2), /0.0%/);
  assert.match(render(3, 1), /75.0%/);
  assert.match(render(null, 0), /Both response counts are required/);
});

test("stopped Home retains rate, statistics and process results when backend clears telemetry", () => {
  const snapshot = { state: "mining", processId: 42, sessionDurationSeconds: 65, telemetryFreshness: "fresh", telemetry: { sampleTimeUnixMs: 1000000, shortHashrate: 0, results: { accepted: 3, rejected: 1 } } };
  let history = observeHashrate(initialHistory(), snapshot, { now: 1000000 });
  const stopped = { ...snapshot, state: "stopped", processId: null, telemetry: null };
  history = observeHashrate(history, stopped, { now: 1005000 });
  const html = renderToStaticMarkup(createElement(MiningSessionTelemetry, { session: stopped, setup, history, onStart() {} }));
  assert.match(html, /Session stopped/);
  assert.match(html, /Last reported: 0 H\/s · no live hashrate/);
  assert.match(html, /Observed mean <strong>0 H\/s/);
  assert.match(html, /Observed peak <strong>0 H\/s/);
  assert.match(html, /Recent session · historical/);
  assert.match(html, /Historical · no live readings/);
  assert.match(html, /75.0%/);
  assert.match(html, /3 accepted · 1 rejected/);
  assert.match(html, /Last accepted<\/span><strong>3/);
  assert.match(html, /Last rejected<\/span><strong>1/);
  assert.match(html, /Start mining/);
  assert.doesNotMatch(html, />Live telemetry</);
});

test("fresh result and connection evidence remains distinct from missing rate and failed polling", () => {
  const snapshot = { state: "mining", processId: 42, telemetryFreshness: "fresh", telemetry: { sampleTimeUnixMs: Date.now(), shortHashrate: null, results: { accepted: 0, rejected: 1 }, poolConnection: { state: "connected" } } };
  const history = observeHashrate(initialHistory(), snapshot, { now: snapshot.telemetry.sampleTimeUnixMs });
  const props = { session: snapshot, setup, history, windowMs: 120000, live: true, delayed: true };
  const html = renderToStaticMarkup(createElement(SessionInsights, props));
  assert.match(html, /Rate missing · snapshot received/);
  assert.match(html, /<strong>Connected<\/strong>/);
  assert.match(html, /0.0%/);
  const failed = renderToStaticMarkup(createElement(SessionInsights, { ...props, statusUnavailable: true }));
  assert.match(failed, /Interrupted · readings unconfirmed/);
  assert.match(failed, /Last reported · Connected/);
  assert.doesNotMatch(failed, /Fresh engine snapshot|Rate missing · snapshot received/);
});


test("Mining setup directly selects the earliest incomplete stage and retains every disclosure", () => {
  const base = { setup, section: "setup", onChange() {}, refresh: async () => {}, refreshSession: async () => {}, events: [], eventsUnavailable: false, diagnosticsMode: false, diagnosticRunning: false, copyDiagnostics() {}, session: { state: "ready", processId: null, startupStage: null, telemetry: null }, sessionStatusUnavailable: false };
  for (const [stage, changes] of [
    ["wallet", { walletMasked: null, pool: null, profile: null, acknowledged: false }],
    ["pool", { pool: null, profile: null, acknowledged: false }],
    ["power", { profile: null, threads: null, acknowledged: false }],
    ["review", { acknowledged: false }],
  ]) {
    const html = renderToStaticMarkup(createElement(MiningSetup, { ...base, setup: { ...setup, ready: false, ...changes } }));
    assert.match(html, new RegExp(`aria-labelledby="step-${stage}">`));
    assert.equal((html.match(/aria-labelledby="step-(?:engine|wallet|pool|power|review)" hidden=""/g) ?? []).length, 4);
    assert.match(html, /Step [1-5] of 5/);
    assert.match(html, /Previous/);
    if (stage === "wallet") {
      assert.match(html, /Public Monero address/);
      assert.match(html, /recovery phrase, private key or wallet password/);
    }
    assert.match(html, /5% developer fee/);
    assert.match(html, /1% upstream donation/);
    assert.doesNotMatch(html, /Coming in a future update|Pool suggestions/);
  }
});

test("Statistics retains its dashboard composition before, during and after observations", () => {
  const empty = renderSession({ state: "ready", processId: null, telemetry: null }, { statisticsOnly: true, history: initialHistory(), onStop: undefined });
  assert.match(empty, /performance-plot/);
  assert.match(empty, /Pool link/);
  assert.match(empty, /CPU allocation/);
  assert.match(empty, /No confirmed observations yet/);
  assert.equal(new JSDOM(empty).window.document.querySelector(".living-core"), null);
  let history = initialHistory();
  const now = Date.now();
  history = observeHashrate(history, { state: "mining", processId: 42, startupStage: null, telemetryFreshness: "fresh", telemetry: { sampleTimeUnixMs: now, shortHashrate: 873 } }, { now });
  const populated = renderSession({}, { statisticsOnly: true, history });
  assert.match(populated, /Current rate/);
  assert.match(populated, /Observed mean/);
  assert.match(populated, /Observation coverage/);
  assert.match(populated, /<section class="session-insights telemetry-dashboard-detail is-expanded"/);
  assert.match(populated, /Technical context &amp; contribution/);
  assert.match(populated, /not a complete session report/);
  assert.doesNotMatch(populated, /class="living-core|statistics-empty/);
  const historical = renderSession({ state: "stopped", telemetry: null }, { statisticsOnly: true, history, onStop: undefined });
  assert.match(historical, /performance-plot/);
  assert.match(historical, /Recent session · historical/);
});

test("T01 distinguishes zero process counters from earlier observed session and app work", () => {
  const now = Date.now();
  const observed = { userWallet: { accepted: 7, rejected: 1 }, developerContribution: { accepted: 2, rejected: 0 } };
  const snapshot = { state: "mining", processId: 42, telemetryFreshness: "fresh", sessionDurationSeconds: 65,
    telemetryScope: { processRunId: "new-process", miningSessionId: "owner-start", destination: "userWallet", resultCountersReliable: true, sessionObserved: observed, appRunObserved: observed },
    telemetry: { sampleTimeUnixMs: now, shortHashrate: 2100, results: { accepted: 0, rejected: 0 } } };
  const history = observeHashrate(initialHistory(), snapshot, { now });
  const home = renderToStaticMarkup(createElement(MiningSessionTelemetry, { session: snapshot, setup, history, homeOnly: true, onStop() {} }));
  assert.match(home, /Engine process · your wallet/);
  assert.match(home, /App mining time/);
  assert.match(home, /Accepted<\/span><strong>0/);
  const insights = renderToStaticMarkup(createElement(SessionInsights, { session: snapshot, setup, history, live: true, delayed: false, windowMs: 120000 }));
  assert.match(insights, /0 accepted · 0 rejected/);
  assert.match(insights, /No submissions reported yet/);
  assert.match(insights, /Session observed increases/);
  assert.match(insights, /7 \/ 2 accepted · 1 \/ 0 rejected/);
  assert.doesNotMatch(insights, /100\.0%/);
  const old = { ...snapshot, telemetryScope: { ...snapshot.telemetryScope, processRunId: "different-process" } };
  const mismatched = renderToStaticMarkup(createElement(SessionInsights, { session: old, setup, history, live: true, delayed: true, windowMs: 120000 }));
  assert.doesNotMatch(mismatched, /Fresh engine snapshot/);
});

test("Home keeps consent-gated Start disabled and routes incomplete setup without duplicating controls", () => {
  const props = { onChange() {}, refresh: async () => {}, refreshSession: async () => {}, events: [], eventsUnavailable: false, diagnosticsMode: false, diagnosticRunning: false, copyDiagnostics() {}, session: { state: "ready", processId: null, startupStage: null }, sessionStatusUnavailable: false };
  const blocked = renderToStaticMarkup(createElement(MiningSetup, { ...props, setup: { ...setup, startAllowed: false, startReason: "Review is required" } }));
  assert.match(blocked, /disabled="">Start mining/);
  assert.match(blocked, /Review is required/);
  const incomplete = renderToStaticMarkup(createElement(MiningSetup, { ...props, setup: { ...setup, ready: false, startAllowed: false, acknowledged: false } }));
  assert.match(incomplete, /Set up Ember/);
  assert.doesNotMatch(incomplete, /Start mining|wallet-address|performance-ranges/);
});

test("T02 instruments switch real scopes, inspect gaps by keyboard and expire device evidence", async () => {
  const dom = new JSDOM('<div id="instruments"></div>', { pretendToBeVisual: true });
  const globals = ["window", "document", "HTMLElement", "ResizeObserver", "IS_REACT_ACT_ENVIRONMENT"];
  const previous = globals.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement,
    ResizeObserver: class { observe() {} disconnect() {} }, IS_REACT_ACT_ENVIRONMENT: true });
  const host = document.getElementById("instruments");
  const root = createRoot(host);
  const now = Date.now();
  const observed = { userWallet: { accepted: 8, rejected: 2 }, developerContribution: { accepted: 2, rejected: 1 } };
  const session = { state: "mining", processId: 42, telemetryFreshness: "fresh", telemetryScope: { processRunId: "process-1", miningSessionId: "session-1", destination: "userWallet", resultCountersReliable: true, sessionObserved: observed, appRunObserved: observed },
    telemetry: { sampleTimeUnixMs: now, shortHashrate: 50, results: { accepted: 3, rejected: 1 }, poolConnection: { state: "connected", pingMs: 0, endpoint: "pool.example:3333" }, cpuHugePages: { allocated: 16, total: 16 } } };
  let history = initialHistory();
  for (const [offset, rate] of [[-13000, 100], [-12000, 120], [-1000, 0], [0, 50]]) {
    history = observeHashrate(history, { ...session, telemetry: { ...session.telemetry, sampleTimeUnixMs: now + offset, shortHashrate: rate } }, { now: now + offset });
  }
  const device = { sampledAtUnixMs: now - 14500, cpu: { usagePercent: 0 }, memory: { usagePercent: null, usedBytes: null, totalBytes: null } };
  const render = (snapshot, live = true, unavailable = false) => createElement("div", null,
    createElement(SubmissionInstrument, { snapshot }), createElement(ConnectionInstrument, { snapshot }),
    createElement(HardwareInstrument, { setup, snapshot, device }), createElement(LivePerformance, { history, live, unavailable }));
  const snapshot = instrumentSnapshot(session, history);
  const click = async element => { await act(() => element.click()); };
  const key = async value => { await act(() => host.querySelector(".performance-plot").dispatchEvent(new window.KeyboardEvent("keydown", { key: value, bubbles: true }))); };
  try {
    await act(() => root.render(render(snapshot)));
    assert.equal(host.querySelector(".submission-counts strong").textContent, "3");
    assert.equal(host.querySelectorAll(".performance-line").length, 2, "missing intervals stay separate paths");
    assert.equal(host.querySelectorAll(".performance-point").length, 4);
    assert.match(host.querySelector(".connection-reading").textContent, /ConnectedPing unmeasured · 0 reported/);
    assert.equal(host.querySelector(".hardware-measurements").dataset.deviceState, "fresh");
    assert.equal(host.querySelector(".hardware-measurements strong").textContent, "0%");
    assert.equal(host.querySelectorAll(".hardware-measurements strong")[1].textContent, "—");
    assert.equal(host.querySelector(".hardware-pages").dataset.complete, "true");
    await click(host.querySelectorAll(".submission-scope button")[1]);
    assert.equal(host.querySelector(".submission-counts strong").textContent, "8");
    assert.equal(host.querySelector(".submission-quality strong").getAttribute("aria-label"), "80.0% acceptance");
    assert.match(host.querySelector(".submission-instrument").textContent, /partial set of responses/);
    await click(host.querySelector(".performance-statline input"));
    assert.ok(host.querySelector(".performance-mean"));
    await click(host.querySelectorAll(".performance-ranges button")[2]);
    assert.equal(host.querySelectorAll(".performance-point").length, 4);
    await key("Home"); assert.match(host.querySelector("output").textContent, /100 H\/s/);
    await key("ArrowRight"); assert.match(host.querySelector("output").textContent, /120 H\/s/);
    await key("End"); assert.match(host.querySelector(".performance-inspection").textContent, /50 H\/s.*historical point/);
    await act(() => host.querySelector(".performance-plot").dispatchEvent(new window.Event("pointerleave", { bubbles: true })));
    assert.ok(host.querySelector(".performance-selection"), "pointer exit preserves keyboard inspection");
    await key("Escape"); assert.equal(host.querySelector(".performance-selection"), null);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 600)); });
    assert.equal(host.querySelector(".hardware-measurements").dataset.deviceState, "stale");
    assert.match(host.querySelector(".hardware-measurements").textContent, /Last reported/);
    const fee = { ...snapshot, scope: { ...snapshot.scope, destination: "developerContribution" } };
    await act(() => root.render(render(fee)));
    assert.equal(host.querySelector(".submission-counts strong").textContent, "2");
    assert.match(host.querySelector(".submission-instrument").getAttribute("aria-label"), /developer contribution/);
    await act(() => root.render(render({ ...fee, freshness: "historical", label: "Historical" }, false)));
    assert.equal(host.querySelector(".submission-instrument").hasAttribute("data-success"), false);
    assert.equal(host.querySelector(".performance-live-contact"), null);
    assert.ok(host.querySelector(".pool-route--unconfirmed"));
    await act(() => root.render(render({ ...fee, freshness: "stale", label: "Last reported · unconfirmed" }, true, true)));
    assert.equal(host.querySelector(".live-performance").dataset.historyState, "unavailable");
    assert.equal(host.querySelector(".performance-live-contact"), null);
  } finally {
    await act(() => root.unmount()); dom.window.close();
    globals.forEach((name, i) => { if (previous[i]) Object.defineProperty(globalThis, name, previous[i]); else delete globalThis[name]; });
  }
});
