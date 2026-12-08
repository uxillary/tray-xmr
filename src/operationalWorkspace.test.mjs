import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { createServer as createHttpServer } from "node:http";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { configurationPresentation, liveToolbarRate } from "./operationalWorkspace.mjs";

test("configuration distinguishes process occupancy, missing checks and unavailable setup", () => {
  const setup = { ready: false, checks: [{ id: "wallet", passed: true }, { id: "process", passed: false }] };
  assert.equal(configurationPresentation(setup, true).label, "In use");
  assert.equal(configurationPresentation(setup, false).label, "Ready");
  assert.equal(configurationPresentation({ ...setup, checks: [...setup.checks, { id: "storage", passed: false }] }, true).label, "Needs attention");
  assert.equal(configurationPresentation(null, true).label, "Unavailable");
  assert.equal(configurationPresentation({ ready: false, checks: [] }, true).label, "Needs attention");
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

test("D04I actual shell controls, journal and protected setup with mock IPC", async () => {
  const dom = new JSDOM('<!doctype html><div id="test-host"></div>', { url: "http://localhost:1420", pretendToBeVisual: true });
  for (const name of ["window", "document", "localStorage", "HTMLElement", "HTMLInputElement", "HTMLTextAreaElement", "HTMLDialogElement", "Event", "KeyboardEvent", "navigator"]) {
    Object.defineProperty(globalThis, name, { value: dom.window[name], configurable: true });
  }
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  window.HTMLElement.prototype.scrollTo = function (left, top) { this.scrollLeft = left; this.scrollTop = top; };
  window.HTMLElement.prototype.scrollIntoView = function () {};
  window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  window.HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); this.dispatchEvent(new Event("close")); };
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  const vite = await createServer({ cacheDir: "node_modules/.vite-operational-tests", configFile: false, root: fileURLToPath(new URL("../", import.meta.url)), plugins: [react(), {
    name: "operational-test-styles", enforce: "pre",
    resolveId(id) { if (id.endsWith(".css")) return "\0operational-style:" + id; },
    load(id) { if (id.startsWith("\0operational-style:")) return "export default {}"; },
  }], server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null }, optimizeDeps: { noDiscovery: true }, appType: "custom" });
  try {
    const { checkD04I } = await vite.ssrLoadModule("/src/dev/checkD04I.tsx");
    const result = await checkD04I(document.getElementById("test-host"));
    assert.match(result, /^PASS/); console.log(result);
  } finally { await vite.close(); dom.window.close(); }
});
