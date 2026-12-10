import { createRoot } from "react-dom/client";
import type { invoke } from "@tauri-apps/api/core";
import App from "../App";
import type { MiningReadiness, MiningSessionStatus } from "../components/MiningSetup";
import type { EmberEvent } from "../emberStream.mjs";
import manifest from "../livingCoreManifest.json";
import workshopScene from "../workshopScene.json";

/** In-memory IPC only. Tests cannot reach a native miner. */
export async function checkD04I(host: HTMLElement, resize?: (element: HTMLElement) => void) {
  const root = createRoot(host);
  const originalUrl = window.location.href;
  const originalPreferences = localStorage.getItem("ember.preferences");
  localStorage.removeItem("ember.preferences");
  const originalSidebar = localStorage.getItem("ember.sidebarCollapsed");
  localStorage.removeItem("ember.sidebarCollapsed");
  const wait = (ms = 60) => new Promise((resolve) => window.setTimeout(resolve, ms));
  const waitFor = async (condition: () => boolean) => { const deadline = Date.now() + 1500; while (!condition() && Date.now() < deadline) await wait(20); };
  let checks = 0, starts = 0, stops = 0, reads = 0, eventReads = 0;
  let unavailable = false;
  let cleanupRetryFails = false;
  let releaseStart: (() => void) | undefined;
  let releaseReadiness: (() => void) | undefined;
  let pendingReadiness = true;
  const check = (condition: unknown, label: string) => { if (!condition) throw new Error(`D04I: ${label}`); checks++; };
  const setup: MiningReadiness = {
    engine: "ready", engineIssue: null, engineVersion: "fixture", walletMasked: "48…fixture", developerWallet: "fixture", pool: { host: "pool.example", port: 3333, tls: true, worker: null },
    profile: "quiet", logicalProcessors: 16, threads: 4, profileOptions: [], revision: 1, acknowledged: true, ready: true, startAllowed: true, startReason: "ready", storageError: null,
    checks: ["engine", "wallet", "pool", "profile", "runtime", "consent", "process", "platform", "storage"].map((id) => ({ id, label: id, passed: true })),
  };
  let session: MiningSessionStatus = {
    state: "notConfigured", processId: null, sessionDurationSeconds: null, telemetry: null, telemetryFreshness: "unavailable", error: null,
    startupStage: null, startupElapsedMs: null, startupTimings: [], diagnostics: [], captureHealth: null,
    contribution: { active: false, developerSlot: false, secondsToSwitch: null, userActiveSeconds: 0, developerActiveSeconds: 0, developerWallet: "fixture" },
  };
  const events: EmberEvent[] = [
    { id: "failed-start", occurredAtUnixMs: 1000, sessionId: "attempt-1", category: "system", severity: "error", source: "emberLifecycle", kind: { type: "miningFailed", data: { failure: "startup" } } },
    ...Array.from({ length: 5 }, (_, index): EmberEvent => ({ id: `accepted-${index}`, occurredAtUnixMs: 2000 + index, sessionId: "attempt-2", category: "result", severity: "success", source: "xmrigSummary", kind: { type: "resultsAccepted", data: { count: index + 1 } } })),
  ];
  const mock = (async (command: string) => {
    if (command === "mining_readiness") { if (pendingReadiness) await new Promise<void>((resolve) => { releaseReadiness = resolve; }); return setup; }
    if (command === "mining_status") { reads++; if (unavailable) throw new Error("fixture unavailable"); return session; }
    if (command === "mining_events") { eventReads++; return events; }
    if (command === "system_snapshot") return null;
    if (command === "start_mining") { starts++; await new Promise<void>((resolve) => { releaseStart = resolve; }); return setup; }
    if (command === "stop_mining") { stops++; if (cleanupRetryFails) throw "Private runtime files remain locked. Retry cleanup."; session = { ...session, state: "stopped", processId: null, startupStage: null, telemetry: null, cleanupError: null }; return setup; }
    if (command === "copy_diagnostics") return "Sanitized fixture report";
    throw new Error(`Unexpected fixture command ${command}`);
  }) as typeof invoke;
  const toolbar = () => host.querySelector<HTMLElement>(".mining-toolbar")!;
  const action = (label: string) => Array.from(toolbar().querySelectorAll<HTMLButtonElement>("button")).find((button) => button.textContent?.includes(label))!;
  const nav = (label: string) => Array.from(host.querySelectorAll<HTMLButtonElement>(".primary-nav button")).find((button) => button.textContent === label)!;
  try {
    window.history.replaceState(null, "", "#/home");
    root.render(<App invokeCommand={mock} reducedMotion />); await wait(140);
    await waitFor(() => host.querySelector(".toolbar-lifecycle")?.textContent === "Checking configuration");
    check(toolbar().textContent?.includes("Checking configuration") && !action("Start mining"), "initial configuration loading is distinct from unconfigured");
    nav("Settings").click(); await wait();
    check(host.querySelector(".setting-status")?.textContent === "Checking configuration", "Settings shares configuration loading state");
    pendingReadiness = false; releaseReadiness!(); await wait(); nav("Home").click(); await wait();
    check(toolbar().querySelector(".toolbar-lifecycle")?.textContent === "Ready" && host.querySelector(".device-status-state")?.textContent === "Ready" && host.textContent?.includes("Ready to begin"), "saved readiness reconciles the supervisor's initial NotConfigured consistently");
    host.querySelector<HTMLButtonElement>('[aria-label="Collapse sidebar"]')!.click(); await wait();
    check(host.querySelector(".app-shell")?.classList.contains("is-sidebar-collapsed") && JSON.parse(localStorage.getItem("ember.preferences")!).sidebar === "compact", "compact sidebar preference persists");
    check(Array.from(host.querySelectorAll(".primary-nav button")).every((button) => button.getAttribute("aria-label") && button.getAttribute("title")) && host.querySelectorAll(".primary-nav button").length === 5, "all five compact destinations retain accessible names and contextual titles");
    check(host.querySelector('[aria-label="Home"]')?.getAttribute("aria-current") === "page" && host.querySelector('[aria-label="Expand sidebar"]')?.getAttribute("aria-expanded") === "false", "compact navigation exposes active destination and restore toggle");
    check(toolbar().parentElement?.parentElement?.className === "workspace-shell" && !toolbar().closest(".workspace"), "toolbar is outside the page scroller");
    check(host.querySelectorAll(".start-mining-button").length === 0 && !action("Start mining").disabled, "one shell Start uses native readiness");
    action("Start mining").click(); await wait();
    check(starts === 1 && !!action("Stop mining") && !action("Stop mining").disabled, "Stop is available while start IPC is pending");
    nav("Settings").click(); await wait();
    check(!!action("Stop mining"), "pending startup retains Stop across destinations");
    session = { ...session, state: "mining", processId: 42, sessionDurationSeconds: 65, telemetryFreshness: "fresh", telemetry: {
      engineVersion: "fixture", uptimeSeconds: 65, paused: false, supportedAlgorithms: ["rx/0"], shortHashrate: 873, mediumHashrate: null, longHashrate: null,
      sampleTimeUnixMs: Date.now(), results: { accepted: 3, rejected: 0, total: 3, currentJobDifficulty: null, acceptedDifficultyTotal: null },
      poolConnection: { state: "connected", endpoint: "pool.example:3333", uptimeSeconds: 60, failures: 0, pingMs: 20, tlsVersion: null, algorithm: "rx/0", currentJobDifficulty: null }, cpuHugePages: null,
    } };
    // This matches native readiness: the process gate fails during active mining.
    setup.ready = false; setup.startAllowed = false; setup.checks.find((item) => item.id === "process")!.passed = false;
    releaseStart!(); await wait();
    check(host.querySelector(".setting-status")?.textContent === "In use" && !host.textContent?.includes("Setup needed"), "active configuration is not presented as missing setup");
    const readsBefore = reads, eventsBefore = eventReads;
    for (const destination of ["Home", "Statistics", "Activity", "Mining setup", "Settings"]) {
      nav(destination).click(); await wait();
      check(host.querySelectorAll(".mining-toolbar").length === 1 && !!action("Stop mining") && !host.querySelector(".page-status"), `${destination} shares one control surface`);
      if (destination !== "Home") check(!host.querySelector(".workspace-status"), `${destination} omits the redundant mining banner`);
      if (destination === "Mining setup") check(!!host.querySelector(".setup-locked"), "active setup stays protected");
    }
    check(reads - readsBefore <= 1 && eventReads - eventsBefore <= 1, "navigation adds no status or event subscriptions");
    nav("Home").click(); await wait();
    const scene = host.querySelector<HTMLElement>(".living-core-scene")!;
    check(scene.style.visibility === "hidden" && host.querySelector(".living-core-static"), "remounted scene hides effects and layers behind a complete fallback");
    let finishDecode: (() => void) | undefined;
    for (const image of scene.querySelectorAll<HTMLImageElement>("img")) {
      const asset = Object.values({ ...manifest.assets, ...workshopScene.baseAssets }).find((asset) => image.getAttribute("src")?.endsWith(asset.file));
      const detail = workshopScene.layers.find((asset) => image.getAttribute("src")?.endsWith(asset.file));
      const sprite = Object.values(workshopScene.character.clips).find((asset) => image.getAttribute("src")?.endsWith(asset.file));
      Object.defineProperty(image, "naturalWidth", { value: asset ? asset.cellWidth * asset.frames : (detail ?? sprite)!.width * (detail ?? sprite)!.frames, configurable: true });
      Object.defineProperty(image, "naturalHeight", { value: asset ? asset.cellHeight : (detail ?? sprite)!.height, configurable: true });
      image.decode = image.closest(".living-core-layer--workshop") ? () => new Promise<void>((resolve) => { finishDecode = resolve; }) : () => Promise.resolve();
      image.dispatchEvent(new Event("load"));
    }
    await wait();
    check(scene.style.visibility === "hidden", "scene waits for background decoding after the other layers load");
    finishDecode!(); await wait();
    check(scene.style.visibility === "visible" && !host.querySelector(".living-core-static"), "decoded scene appears atomically");
    check(toolbar().querySelector(".toolbar-rate")?.textContent?.includes("873 H/s"), "fresh hashrate in toolbar");
    check(!!host.querySelector(".pool-route--connected") && !!host.querySelector(".thread-lanes") && !!host.querySelector(".operation-work"), "cockpit retains connection, allocation and counters");
    check(host.querySelectorAll("[data-event-id]").length === 6 && !!host.querySelector('[data-event-id="failed-start"]'), "Home retains earlier failure events after successful retry");
    const modes = () => Array.from(host.querySelectorAll<HTMLButtonElement>(".stream-modes button"));
    modes().find((button) => button.textContent === "Verbose")!.click(); await wait();
    check(host.querySelectorAll(".stream-event-detail").length === 6, "Home Verbose retains technical disclosures and copy controls");
    const viewport = host.querySelector<HTMLElement>(".stream-viewport")!;
    viewport.style.height = "284px";
    host.querySelector<HTMLButtonElement>(".journal-toggle")!.click(); await wait();
    check(viewport.hidden && host.querySelector(".journal-toggle")?.getAttribute("aria-expanded") === "false", "journal collapses accessibly without unmounting its resizable viewport");
    nav("Activity").click(); await wait();
    check(!viewport.hidden && host.querySelectorAll(".stream-event-detail").length === 6, "full Activity journal stays available while Home is collapsed");
    nav("Home").click(); await wait();
    check(viewport.hidden, "Home retains its collapsed journal across navigation");
    host.querySelector<HTMLButtonElement>(".journal-toggle")!.click(); await wait();
    check(!viewport.hidden && viewport.style.height === "284px" && !!host.querySelector(".ember-stream--verbose"), "restore preserves journal size, mode and events");
    nav("Activity").click(); await wait(); nav("Home").click(); await wait();
    check(!!host.querySelector(".ember-stream--verbose"), "journal mode survives destination changes");
    const range = Array.from(host.querySelectorAll<HTMLButtonElement>(".performance-ranges button")).find((button) => button.textContent === "5 min")!;
    range.click(); await wait(); check(range.getAttribute("aria-pressed") === "true", "Home graph range controls respond");
    const plot = host.querySelector<HTMLElement>(".performance-plot")!;
    Object.defineProperty(plot, "clientWidth", { value: 720, configurable: true });
    Object.defineProperty(plot, "clientHeight", { value: 300, configurable: true });
    resize?.(plot); await wait();
    check(plot.querySelector("svg")?.getAttribute("viewBox") === "0 0 720 300", "graph adapts both coordinates to its available space without stretching labels");
    plot.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true })); await wait();
    check(plot.querySelector(".performance-cursor")?.getAttribute("y2") === "262", "resized graph keeps keyboard observation inspection aligned");
    action("Diagnostics").click(); await wait();
    check(host.querySelector<HTMLDialogElement>(".diagnostics-drawer")?.open, "shell opens contained diagnostics");
    host.querySelector<HTMLButtonElement>('[aria-label="Close diagnostics"]')!.click(); await wait();
    check(document.activeElement?.classList.contains("diagnostics-open"), "diagnostics restores focus");
    unavailable = true; await wait(1100);
    check(toolbar().textContent?.includes("Status unavailable") && !toolbar().querySelector(".toolbar-rate")?.textContent?.includes("873") && !action("Stop mining").disabled, "unavailable status suppresses live rate and keeps Stop");
    action("Stop mining").click(); await wait();
    check(stops === 1 && starts === 1, "global Stop uses the original controller once");
    root.render(<App key="preference-remount" invokeCommand={mock} reducedMotion />); await wait();
    check(host.querySelector(".app-shell")?.classList.contains("is-sidebar-collapsed"), "sidebar preference is restored on application remount");
    host.querySelector<HTMLButtonElement>('[aria-label="Expand sidebar"]')!.click(); await wait();
    check(!host.querySelector(".app-shell")?.classList.contains("is-sidebar-collapsed") && JSON.parse(localStorage.getItem("ember.preferences")!).sidebar === "expanded", "sidebar expands and persists its restored width");
    unavailable = false;
    session = { ...session, state: "notConfigured" };
    setup.ready = true; setup.startAllowed = true; setup.checks.find((item) => item.id === "process")!.passed = true;
    let failReadiness = true;
    const failedMock = (async (command: string, args?: Record<string, unknown>) => {
      if (command === "mining_readiness" && failReadiness) throw new Error("fixture readiness unavailable");
      return mock(command, args);
    }) as typeof invoke;
    root.render(<App key="readiness-failure" invokeCommand={failedMock} reducedMotion />); await wait();
    check(toolbar().textContent?.includes("Configuration unavailable") && !action("Start mining"), "failed readiness remains unavailable and cannot enable Start");
    nav("Settings").click(); await wait();
    check(host.querySelector(".setting-status")?.textContent === "Unavailable", "Settings distinguishes failed readiness from loading");
    nav("Home").click(); await wait(); failReadiness = false;
    Array.from(host.querySelectorAll<HTMLButtonElement>(".workspace-notices button")).find((button) => button.textContent === "Check setup again")!.click(); await wait();
    check(toolbar().querySelector(".toolbar-lifecycle")?.textContent === "Ready" && !action("Start mining").disabled, "explicit readiness retry restores the verified idle presentation");
    session = { ...session, state: "stopped", processId: null, cleanupError: "Mining is stopped; private runtime files still need cleanup." };
    await waitFor(() => !!host.querySelector(".mining-toolbar-host [role=alert]"));
    check(host.querySelector(".mining-toolbar-host [role=alert]")?.textContent?.includes("Mining is stopped"), "cleanup warning distinguishes stopped mining from retained private files");
    check(action("Start again").disabled, "cleanup failure blocks Start even if cached setup is ready");
    nav("Settings").click(); await wait();
    check(!!host.querySelector(".mining-toolbar-host [role=alert]"), "cleanup warning survives navigation");
    const beforeCleanup = stops;
    const originalCleanup = session.cleanupError!;
    cleanupRetryFails = true;
    Array.from(host.querySelectorAll<HTMLButtonElement>(".mining-toolbar-host button")).find(button => button.textContent === "Retry cleanup")!.click();
    await wait();
    check(!!host.querySelector(".mining-toolbar-host [role=alert]") && action("Start again").disabled, "failed cleanup retry retains warning and disabled Start");
    cleanupRetryFails = false;
    // Existing Stop IPC is also the explicit cleanup retry; no mining starts.
    Array.from(host.querySelectorAll<HTMLButtonElement>(".mining-toolbar-host button")).find(button => button.textContent === "Retry cleanup")!.click();
    await wait();
    check(stops === beforeCleanup + 2 && !host.textContent?.includes(originalCleanup), "cleanup retry uses Stop and clears only after refreshed status");
    return `PASS · ${checks} D04I/J operational interaction checks`;
  } finally { root.unmount(); if (originalPreferences === null) localStorage.removeItem("ember.preferences"); else localStorage.setItem("ember.preferences", originalPreferences); window.history.replaceState(null, "", originalUrl); if (originalSidebar === null) localStorage.removeItem("ember.sidebarCollapsed"); else localStorage.setItem("ember.sidebarCollapsed", originalSidebar); }
}
