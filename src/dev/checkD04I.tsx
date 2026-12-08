import { createRoot } from "react-dom/client";
import type { invoke } from "@tauri-apps/api/core";
import App from "../App";
import type { MiningReadiness, MiningSessionStatus } from "../components/MiningSetup";
import type { EmberEvent } from "../emberStream.mjs";

/** In-memory IPC only. Tests cannot reach a native miner. */
export async function checkD04I(host: HTMLElement) {
  const root = createRoot(host);
  const originalUrl = window.location.href;
  const wait = (ms = 60) => new Promise((resolve) => window.setTimeout(resolve, ms));
  let checks = 0, starts = 0, stops = 0, reads = 0, eventReads = 0;
  let unavailable = false;
  let releaseStart: (() => void) | undefined;
  const check = (condition: unknown, label: string) => { if (!condition) throw new Error(`D04I: ${label}`); checks++; };
  const setup: MiningReadiness = {
    engine: "ready", engineIssue: null, engineVersion: "fixture", walletMasked: "48…fixture", developerWallet: "fixture", pool: { host: "pool.example", port: 3333, tls: true, worker: null },
    profile: "quiet", logicalProcessors: 16, threads: 4, profileOptions: [], revision: 1, acknowledged: true, ready: true, startAllowed: true, startReason: "ready", storageError: null,
    checks: ["engine", "wallet", "pool", "profile", "runtime", "consent", "process", "platform", "storage"].map((id) => ({ id, label: id, passed: true })),
  };
  let session: MiningSessionStatus = {
    state: "ready", processId: null, sessionDurationSeconds: null, telemetry: null, telemetryFreshness: "unavailable", error: null,
    startupStage: null, startupElapsedMs: null, startupTimings: [], diagnostics: [], captureHealth: null,
    contribution: { active: false, developerSlot: false, secondsToSwitch: null, userActiveSeconds: 0, developerActiveSeconds: 0, developerWallet: "fixture" },
  };
  const events: EmberEvent[] = [
    { id: "failed-start", occurredAtUnixMs: 1000, sessionId: "attempt-1", category: "system", severity: "error", source: "emberLifecycle", kind: { type: "miningFailed", data: { failure: "startup" } } },
    ...Array.from({ length: 5 }, (_, index): EmberEvent => ({ id: `accepted-${index}`, occurredAtUnixMs: 2000 + index, sessionId: "attempt-2", category: "result", severity: "success", source: "xmrigSummary", kind: { type: "resultsAccepted", data: { count: index + 1 } } })),
  ];
  const mock = (async (command: string) => {
    if (command === "mining_readiness") return setup;
    if (command === "mining_status") { reads++; if (unavailable) throw new Error("fixture unavailable"); return session; }
    if (command === "mining_events") { eventReads++; return events; }
    if (command === "system_snapshot") return null;
    if (command === "start_mining") { starts++; await new Promise<void>((resolve) => { releaseStart = resolve; }); return setup; }
    if (command === "stop_mining") { stops++; session = { ...session, state: "stopped", processId: null, startupStage: null, telemetry: null }; return setup; }
    if (command === "copy_diagnostics") return "Sanitized fixture report";
    throw new Error(`Unexpected fixture command ${command}`);
  }) as typeof invoke;
  const toolbar = () => host.querySelector<HTMLElement>(".mining-toolbar")!;
  const action = (label: string) => Array.from(toolbar().querySelectorAll<HTMLButtonElement>("button")).find((button) => button.textContent?.includes(label))!;
  const nav = (label: string) => Array.from(host.querySelectorAll<HTMLButtonElement>(".primary-nav button")).find((button) => button.textContent === label)!;
  try {
    window.history.replaceState(null, "", "#/home");
    root.render(<App invokeCommand={mock} reducedMotion />); await wait(140);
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
    check(toolbar().querySelector(".toolbar-rate")?.textContent?.includes("873 H/s"), "fresh hashrate in toolbar");
    check(!!host.querySelector(".pool-route--connected") && !!host.querySelector(".thread-lanes") && !!host.querySelector(".operation-work"), "cockpit retains connection, allocation and counters");
    check(host.querySelectorAll("[data-event-id]").length === 6 && !!host.querySelector('[data-event-id="failed-start"]'), "Home retains earlier failure events after successful retry");
    const modes = () => Array.from(host.querySelectorAll<HTMLButtonElement>(".stream-modes button"));
    modes().find((button) => button.textContent === "Verbose")!.click(); await wait();
    check(host.querySelectorAll(".stream-event-detail").length === 6, "Home Verbose retains technical disclosures and copy controls");
    nav("Activity").click(); await wait(); nav("Home").click(); await wait();
    check(!!host.querySelector(".ember-stream--verbose"), "journal mode survives destination changes");
    const range = Array.from(host.querySelectorAll<HTMLButtonElement>(".performance-ranges button")).find((button) => button.textContent === "5 min")!;
    range.click(); await wait(); check(range.getAttribute("aria-pressed") === "true", "Home graph range controls respond");
    action("Diagnostics").click(); await wait();
    check(host.querySelector<HTMLDialogElement>(".diagnostics-drawer")?.open, "shell opens contained diagnostics");
    host.querySelector<HTMLButtonElement>('[aria-label="Close diagnostics"]')!.click(); await wait();
    check(document.activeElement?.classList.contains("diagnostics-open"), "diagnostics restores focus");
    unavailable = true; await wait(1100);
    check(toolbar().textContent?.includes("Status unavailable") && !toolbar().querySelector(".toolbar-rate")?.textContent?.includes("873") && !action("Stop mining").disabled, "unavailable status suppresses live rate and keeps Stop");
    action("Stop mining").click(); await wait();
    check(stops === 1 && starts === 1, "global Stop uses the original controller once");
    return `PASS · ${checks} D04I operational interaction checks`;
  } finally { root.unmount(); window.history.replaceState(null, "", originalUrl); }
}
