import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { createServer as createHttpServer } from "node:http";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

test("D04C real React setup, consent, navigation, history, journal and control flow", async () => {
  const dom = new JSDOM('<!doctype html><div id="test-host"></div>', { url: "http://localhost:1420/__living-core", pretendToBeVisual: true });
  for (const name of ["window", "document", "localStorage", "HTMLElement", "HTMLInputElement", "HTMLTextAreaElement", "HTMLDialogElement", "Event", "KeyboardEvent", "navigator"]) {
    Object.defineProperty(globalThis, name, { value: dom.window[name], configurable: true });
  }
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  window.HTMLElement.prototype.scrollTo = function (left, top) { this.scrollLeft = left; this.scrollTop = top; };
  window.HTMLElement.prototype.scrollIntoView = function () {};
  window.HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  const vite = await createServer({ cacheDir: "node_modules/.vite-flow-tests", configFile: false, root: fileURLToPath(new URL("../", import.meta.url)), plugins: [react(), {
    name: "flow-test-styles", enforce: "pre",
    resolveId(id) { if (id.endsWith(".css")) return "\0flow-style:" + id; },
    load(id) { if (id.startsWith("\0flow-style:")) return "export default {}"; },
  }], server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null }, optimizeDeps: { noDiscovery: true }, appType: "custom" });
  try {
    const { checkD04C } = await vite.ssrLoadModule("/src/dev/checkD04C.tsx");
    const setup = {
      engine: "ready", engineIssue: null, engineVersion: "6.26.0", developerWallet: "test disclosure", walletMasked: "48…test", pool: { host: "pool.example", port: 3333, tls: true, worker: null },
      profile: "quiet", logicalProcessors: 16, threads: 4, profileOptions: [{ profile: "quiet", threads: 4 }, { profile: "balanced", threads: 8 }, { profile: "performance", threads: 16 }],
      revision: 1, acknowledged: true, ready: true, startAllowed: true, startReason: "ready", checks: [], storageError: null,
    };
    const session = {
      state: "mining", processId: 42, sessionDurationSeconds: 65, telemetryFreshness: "fresh", error: null,
      telemetry: { sampleTimeUnixMs: Date.now(), shortHashrate: 873, mediumHashrate: 860, longHashrate: 820, engineVersion: "6.26.0", results: { accepted: 3, rejected: 0, total: 3 }, poolConnection: { state: "connected" }, cpuHugePages: null },
      startupStage: null, startupElapsedMs: null, startupTimings: [], diagnostics: [], captureHealth: null,
      contribution: { active: false, developerSlot: false, secondsToSwitch: null, userActiveSeconds: 0, developerActiveSeconds: 0, developerWallet: "test disclosure" },
    };
    const result = await checkD04C(document.getElementById("test-host"), session, setup);
    assert.match(result, /^PASS/);
    console.log(result);
    const { checkD04D } = await vite.ssrLoadModule("/src/dev/checkD04D.tsx");
    const guided = await checkD04D(document.getElementById("test-host"), session, setup);
    assert.match(guided, /^PASS/);
    console.log(guided);
    const { checkInsights } = await vite.ssrLoadModule("/src/dev/checkInsights.tsx");
    const insights = await checkInsights(document.getElementById("test-host"), session, setup);
    assert.match(insights, /^PASS/);
    console.log(insights);
    const { checkD04H } = await vite.ssrLoadModule("/src/dev/checkD04H.tsx");
    const signature = await checkD04H(document.getElementById("test-host"));
    assert.match(signature, /^PASS/);
    console.log(signature);
  } finally {
    await vite.close(); dom.window.close();
  }
});
