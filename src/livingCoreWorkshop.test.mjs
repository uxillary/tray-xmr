import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer as createHttpServer } from "node:http";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { createElement, act } from "react";
import { createRoot } from "react-dom/client";
import { livingCoreState } from "./livingCoreState.mjs";

const scene = JSON.parse(readFileSync(new URL("./workshopScene.json", import.meta.url), "utf8"));
const manifest = JSON.parse(readFileSync(new URL("./livingCoreManifest.json", import.meta.url), "utf8"));
const view = (state, freshness = "fresh", rate = 100) => livingCoreState({ session: { state, telemetryFreshness: freshness, telemetry: { shortHashrate: rate } } });

test("replaceable pixel plates have exact strip geometry and no animated or external SVG content", () => {
  for (const layer of scene.layers) {
    const source = readFileSync(new URL(`../public/living-core/v3/${layer.file}`, import.meta.url), "utf8");
    const svg = new JSDOM(source, { contentType: "image/svg+xml" });
    const root = svg.window.document.documentElement;
    assert.equal(root.getAttribute("width"), String(layer.width * layer.frames));
    assert.equal(root.getAttribute("height"), String(layer.height));
    assert.equal(root.children.length, layer.frames);
    assert.equal(root.getAttribute("shape-rendering"), "crispEdges");
    assert.equal(root.querySelector("script, image, foreignObject, animate, animateTransform, filter"), null);
    assert.doesNotMatch(source, /href=|url\(/);
    svg.window.close();
  }
});

test("workshop decodes atomically, gates all channels, cuts stale work, settles and cleans up", async () => {
  const dom = new JSDOM('<div id="host"></div>', { url: "http://localhost:1420", pretendToBeVisual: true });
  const original = new Map();
  for (const name of ["window", "document", "navigator", "HTMLElement", "IS_REACT_ACT_ENVIRONMENT", "IntersectionObserver", "ResizeObserver"]) original.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  for (const name of ["window", "document", "navigator", "HTMLElement"]) Object.defineProperty(globalThis, name, { value: dom.window[name], configurable: true });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const listeners = new Set();
  const media = { matches: false, addEventListener(_event, fn) { listeners.add(fn); }, removeEventListener(_event, fn) { listeners.delete(fn); } };
  window.matchMedia = () => media;
  document.hasFocus = () => true;
  Object.defineProperty(window.HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 320 });
  let visibility = "visible", intersect;
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
  globalThis.IntersectionObserver = class {
    constructor(fn) { intersect = fn; }
    observe() {}
    disconnect() { intersect = null; }
  };
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  const vite = await createServer({
    cacheDir: "node_modules/.vite-workshop-tests", configFile: false, root: fileURLToPath(new URL("../", import.meta.url)),
    plugins: [react(), { name: "workshop-test-css", enforce: "pre",
      resolveId(id) { if (id.endsWith(".css")) return "\0workshop-css:" + id; },
      load(id) { if (id.startsWith("\0workshop-css:")) return "export default {}"; },
    }], server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null }, optimizeDeps: { noDiscovery: true }, appType: "custom",
  });
  let root, unmounted = false;
  const schedule = globalThis.setTimeout, cancel = globalThis.clearTimeout;
  const pending = new Map(); let id = 0;
  try {
    const { LivingCore } = await vite.ssrLoadModule("/src/components/LivingCore.tsx");
    globalThis.setTimeout = (fn, delay, ...args) => {
      if (delay >= 1000 / 6 && delay <= 250) { const key = ++id; pending.set(key, { fn, delay }); return key; }
      return schedule(fn, delay, ...args);
    };
    globalThis.clearTimeout = (key) => { if (!pending.delete(key)) cancel(key); };
    const host = document.getElementById("host");
    root = createRoot(host);
    const render = async (state, freshness = "fresh", reducedMotion = false, rate = 100) => act(async () => { root.render(createElement(LivingCore, { view: view(state, freshness, rate), reducedMotion })); });
    const intersection = async (visible) => act(async () => { intersect([{ isIntersecting: visible, intersectionRatio: visible ? 1 : 0 }]); });
    const advance = async () => act(async () => {
      assert.equal(pending.size, 1);
      const [key, { fn }] = pending.entries().next().value;
      pending.delete(key); fn();
      assert.ok(pending.size <= 1);
    });
    const decode = async (hold = false) => {
      let release;
      await act(async () => {
        for (const image of host.querySelectorAll(".living-core-scene img")) {
          const base = Object.values(manifest.assets).find((asset) => image.src.endsWith(asset.file));
          const art = scene.layers.find((asset) => image.src.endsWith(asset.file));
          Object.defineProperty(image, "naturalWidth", { configurable: true, value: base ? base.cellWidth * base.frames : art.width * art.frames });
          Object.defineProperty(image, "naturalHeight", { configurable: true, value: base ? base.cellHeight : art.height });
          image.decode = hold && art?.id === "foreground" ? () => new Promise((resolve) => { release = resolve; }) : () => Promise.resolve();
          image.dispatchEvent(new window.Event("load"));
        }
      });
      return release;
    };
    const viewport = () => host.querySelector(".living-core-viewport");
    const light = () => host.querySelector('[data-channel="light"]');
    await render("ready"); await intersection(true);
    assert.equal(pending.size, 0, "no motion before decoding");
    const release = await decode(true);
    assert.equal(host.querySelector(".living-core-scene").style.visibility, "hidden");
    assert.equal(pending.size, 0);
    await act(async () => release());
    assert.equal(viewport().dataset.assetStatus, "ready");
    assert.equal(pending.size, 1);
    await render("starting");
    assert.equal(viewport().dataset.mode, "starting");
    for (let i = 0; i < 8; i++) await advance();
    assert.ok(Number(viewport().dataset.x) > 78);
    const x = viewport().dataset.x;
    await render("mining"); await decode();
    assert.equal(viewport().dataset.x, x, "lifecycle retarget keeps position");
    for (let i = 0; i < 12; i++) await advance();
    assert.ok(Number(light().style.opacity) > 0);
    assert.equal(viewport().dataset.mode, "working");
    await render("mining", "stale");
    assert.equal(pending.size, 0);
    assert.equal(light().style.opacity, "0");
    assert.equal(host.querySelector('[data-channel="machine"]').dataset.channelFrame, "0");
    assert.equal(viewport().dataset.mode, "stale");
    assert.equal(host.querySelector('[src$="crystal-lit.png"]'), null);
    for (const [state, freshness, rate, mode] of [["mining", "unavailable", 100, "waiting"], ["mining", "fresh", 0, "waiting"], ["error", "fresh", 100, "error"], ["unavailable", "fresh", 100, "unavailable"]]) {
      await render(state, freshness, false, rate);
      assert.equal(pending.size, 0); assert.equal(light().style.opacity, "0"); assert.equal(viewport().dataset.mode, mode);
    }
    await render("mining"); await decode();
    await intersection(false); assert.equal(pending.size, 0);
    await intersection(true); assert.equal(pending.size, 1);
    await act(async () => window.dispatchEvent(new window.Event("blur")));
    assert.equal(pending.size, 0, "window blur/minimise suspends even before page visibility changes");
    await act(async () => window.dispatchEvent(new window.Event("focus")));
    assert.equal(pending.size, 1);
    await act(async () => { visibility = "hidden"; document.dispatchEvent(new window.Event("visibilitychange")); });
    assert.equal(pending.size, 0);
    await act(async () => { visibility = "visible"; document.dispatchEvent(new window.Event("visibilitychange")); });
    assert.equal(pending.size, 1);
    await render("mining", "fresh", true); assert.equal(pending.size, 0);
    await render("mining"); await intersection(true); assert.equal(pending.size, 1);
    await act(async () => { media.matches = true; for (const fn of listeners) fn(); });
    assert.equal(pending.size, 0, "OS reduced-motion change gates the player");
    await act(async () => { media.matches = false; for (const fn of listeners) fn(); });
    assert.equal(pending.size, 1);
    await render("stopping"); await render("stopped");
    let steps = 0;
    while (pending.size) { await advance(); assert.ok(++steps < 35); }
    assert.equal(viewport().dataset.x, "78");
    assert.equal(viewport().dataset.playing, "false");
    // Broken replacement art restores the neutral existing composition.
    await act(async () => { host.querySelector('[src$="foreground.svg"]').dispatchEvent(new window.Event("error")); });
    assert.equal(viewport().dataset.assetStatus, "fallback");
    assert.ok(host.querySelector(".living-core-static")); assert.equal(pending.size, 0);
    await act(async () => root.unmount()); unmounted = true;
    assert.equal(pending.size, 0); assert.equal(listeners.size, 0); assert.equal(intersect, null);
  } finally {
    if (root && !unmounted) await act(async () => root.unmount());
    globalThis.setTimeout = schedule; globalThis.clearTimeout = cancel;
    await vite.close(); dom.window.close();
    for (const [name, descriptor] of original) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name]; }
  }
});
