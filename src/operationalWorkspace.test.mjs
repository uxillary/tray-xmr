import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { createServer as createHttpServer } from "node:http";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { configurationPresentation, liveToolbarRate, readSidebarCollapsed, saveSidebarCollapsed } from "./operationalWorkspace.mjs";
import { livingCoreState } from "./livingCoreState.mjs";

test("configuration distinguishes process occupancy, missing checks and unavailable setup", () => {
  const setup = { ready: false, checks: [{ id: "wallet", passed: true }, { id: "process", passed: false }] };
  assert.equal(configurationPresentation(setup, true).label, "In use");
  assert.equal(configurationPresentation(setup, false).label, "Ready");
  assert.equal(configurationPresentation({ ...setup, checks: [...setup.checks, { id: "storage", passed: false }] }, true).label, "Needs attention");
  assert.equal(configurationPresentation(null, true).label, "Unavailable");
  assert.equal(configurationPresentation({ ready: false, checks: [] }, true).label, "Needs attention");
  assert.equal(configurationPresentation(null, false, "loading").state, "loading");
  assert.equal(configurationPresentation(null, false, "unavailable").state, "unavailable");
  assert.equal(configurationPresentation({ ...setup, storageError: "unreadable" }, false).state, "unavailable");
  assert.equal(configurationPresentation({ ready: false, checks: [{ id: "consent", passed: false }] }, false).state, "unconfigured");
});

test("idle presentation reconciles saved readiness without changing lifecycle evidence or start gates", () => {
  const readiness = { ready: true, startAllowed: true, checks: [{ id: "consent", passed: true }] };
  const session = { state: "notConfigured", processId: null, error: null, startupStage: null };
  assert.equal(livingCoreState({ session, readiness }).lifecycle, "ready");
  assert.equal(session.state, "notConfigured");
  assert.equal(livingCoreState({ session, readiness: null, readinessStatus: "loading" }).label, "Checking configuration");
  assert.equal(livingCoreState({ session, readiness: null, readinessStatus: "unavailable" }).label, "Configuration unavailable");
  assert.equal(livingCoreState({ session: { ...session, state: "ready" }, readiness: { ready: false, checks: [{ id: "consent", passed: false }] } }).lifecycle, "notConfigured");
  assert.equal(livingCoreState({ session, readiness, statusUnavailable: true }).lifecycle, "unavailable");
  assert.equal(livingCoreState({ session: { ...session, startupStage: "checkingEngine" }, readiness }).lifecycle, "starting");
  for (const state of ["starting", "mining", "paused", "stopping", "stopped", "error", "unavailable"]) {
    assert.equal(livingCoreState({ session: { ...session, state }, readiness }).lifecycle, state);
  }
  assert.equal(livingCoreState({ session: { ...session, processId: 42 }, readiness }).lifecycle, "notConfigured");
  assert.equal(readiness.startAllowed, true);
});

test("sidebar storage tolerates denied access and malformed preferences", () => {
  const denied = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
  assert.equal(readSidebarCollapsed(denied), false);
  assert.doesNotThrow(() => saveSidebarCollapsed(true, denied));
  assert.equal(readSidebarCollapsed({ getItem: () => "unexpected" }), false);
  assert.equal(readSidebarCollapsed({ getItem: () => "true" }), true);
});

test("toolbar rate requires fresh timestamped mining evidence, including genuine zero", () => {
  const session = { state: "mining", startupStage: null, telemetryFreshness: "fresh", telemetry: { sampleTimeUnixMs: 10000, shortHashrate: 0 } };
  assert.equal(liveToolbarRate(session, false, 12000), 0);
  assert.equal(liveToolbarRate(session, true, 12000), null);
  assert.equal(liveToolbarRate(session, false, 15001), null);
  assert.equal(liveToolbarRate(session, false, 9999), null);
  for (const state of ["starting", "paused", "stopping", "stopped", "error", "ready"]) assert.equal(liveToolbarRate({ ...session, state }, false, 12000), null);
  assert.equal(liveToolbarRate({ ...session, startupStage: "waitingForMiner" }, false, 12000), null);
  assert.equal(liveToolbarRate({ ...session, telemetryFreshness: "stale" }, false, 12000), null);
});

test("D04I/J actual adaptive controls, journal, state and scene readiness with mock IPC", async () => {
  const dom = new JSDOM('<!doctype html><div id="test-host"></div>', { url: "http://localhost:1420", pretendToBeVisual: true });
  for (const name of ["window", "document", "localStorage", "HTMLElement", "HTMLInputElement", "HTMLTextAreaElement", "HTMLDialogElement", "Event", "KeyboardEvent", "navigator"]) {
    Object.defineProperty(globalThis, name, { value: dom.window[name], configurable: true });
  }
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  Object.defineProperty(window.HTMLElement.prototype, "clientWidth", { configurable: true, get() { return this.classList.contains("living-core") ? 320 : 720; } });
  window.HTMLElement.prototype.scrollTo = function (left, top) { this.scrollLeft = left; this.scrollTop = top; };
  window.HTMLElement.prototype.scrollIntoView = function () {};
  window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  window.HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); this.dispatchEvent(new Event("close")); };
  const resizeCallbacks = new Map();
  globalThis.ResizeObserver = class {
    constructor(callback) { this.callback = callback; this.elements = []; }
    observe(element) { resizeCallbacks.set(element, this.callback); this.elements.push(element); }
    disconnect() { for (const element of this.elements) resizeCallbacks.delete(element); }
  };
  const vite = await createServer({ cacheDir: "node_modules/.vite-operational-tests", configFile: false, root: fileURLToPath(new URL("../", import.meta.url)), plugins: [react(), {
    name: "operational-test-styles", enforce: "pre",
    resolveId(id) { if (id.endsWith(".css")) return "\0operational-style:" + id; },
    load(id) { if (id.startsWith("\0operational-style:")) return "export default {}"; },
  }], server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null }, optimizeDeps: { noDiscovery: true }, appType: "custom" });
  try {
    const { checkD04I } = await vite.ssrLoadModule("/src/dev/checkD04I.tsx");
    const result = await checkD04I(document.getElementById("test-host"), (element) => resizeCallbacks.get(element)?.());
    assert.match(result, /^PASS/); console.log(result);
  } finally { await vite.close(); dom.window.close(); }
});
