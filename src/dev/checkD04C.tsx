import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import type { invoke } from "@tauri-apps/api/core";
import App from "../App";
import type { MiningReadiness, MiningSessionStatus } from "../components/MiningSetup";

/** Exercise the real application with an in-memory backend; never invoke Tauri. */
export async function checkD04C(host: HTMLElement, fixture: MiningSessionStatus, configured: MiningReadiness) {
  const root = createRoot(host);
  const originalUrl = window.location.href;
  const wait = (ms = 80) => new Promise((resolve) => window.setTimeout(resolve, ms));
  let count = 0, reads = 0, events = 0, starts = 0, stops = 0;
  const check = (condition: unknown, label: string) => { if (!condition) throw new Error(`D04C: ${label}`); count++; };
  let setup: MiningReadiness = { ...configured, walletMasked: null, pool: null, profile: null, threads: null, ready: false, startAllowed: false, acknowledged: false, checks: [{ id: "wallet", label: "Wallet", passed: false }] };
  let session: MiningSessionStatus = { ...fixture, state: "notConfigured", startupStage: null, processId: null, telemetry: null, error: null };
  const mock = (async (command: string, args: { change: { kind: string; value: unknown } }) => {
    if (command === "mining_readiness") return setup;
    if (command === "mining_status") { reads++; return session; }
    if (command === "mining_events") { events++; return []; }
    if (command === "system_snapshot") return null;
    if (command === "update_mining_setup") {
      const { kind, value } = args.change;
      if (kind === "wallet") setup = { ...setup, walletMasked: "48…test" };
      if (kind === "pool") setup = { ...setup, pool: value as MiningReadiness["pool"] };
      if (kind === "profile") setup = { ...setup, profile: value as MiningReadiness["profile"], threads: 4 };
      setup = { ...setup, acknowledged: kind === "acknowledge", revision: setup.revision + 1, checks: [
        { id: "wallet", label: "Wallet", passed: !!setup.walletMasked }, { id: "pool", label: "Pool", passed: !!setup.pool }, { id: "profile", label: "Power", passed: !!setup.profile },
      ] };
      setup.ready = setup.checks.every((item) => item.passed) && setup.acknowledged;
      setup.startAllowed = setup.ready;
      session = { ...session, state: setup.ready ? "ready" : "notConfigured" };
      return setup;
    }
    if (command === "start_mining") { starts++; session = { ...fixture, telemetry: { ...fixture.telemetry!, sampleTimeUnixMs: Date.now() } }; return setup; }
    if (command === "stop_mining") { stops++; session = { ...session, state: "stopped", processId: null, telemetry: null, telemetryFreshness: "unavailable" }; return setup; }
    throw new Error(`Unexpected fixture command: ${command}`);
  }) as typeof invoke;
  const nav = (label: string) => Array.from(host.querySelectorAll<HTMLButtonElement>(".primary-nav button")).find((b) => b.textContent === label)!;
  const button = (label: string) => Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent?.includes(label))!;
  const visibleStep = () => host.querySelector<HTMLElement>(".setup-step:not([hidden])")?.getAttribute("aria-labelledby");
  const fill = (selector: string, value: string) => {
    const input = host.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
    Object.getOwnPropertyDescriptor(input.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  try {
    window.history.replaceState(null, "", "#/home");
    root.render(<StrictMode><App invokeCommand={mock} reducedMotion /></StrictMode>);
    await wait(180);
    check(host.textContent!.includes("Welcome to Ember") && button("Set up Ember"), "first-run Home action");
    check(host.querySelectorAll(".workspace-status").length === 1 && !!host.querySelector(".operation-console .workspace-primary-action") && !host.querySelector(".welcome-next"), "resting Home groups one primary action with its introduction");
    check(!host.querySelector(".performance-plot") && !host.querySelector("#wallet-address"), "no empty analytics or forms on Home");
    button("Set up Ember").click(); await wait();
    check(visibleStep() === "step-wallet", "direct route to incomplete wallet");
    check(document.activeElement?.id === "page-title", "navigation moves keyboard focus to page heading");
    fill("#wallet-address", "unfinished-public-address"); await wait();
    nav("Settings").click(); await wait();
    const settingsView = (label: string) => Array.from(host.querySelectorAll<HTMLButtonElement>(".settings-nav button")).find((b) => b.textContent === label)!;
    const panel = (id: string) => host.querySelector<HTMLElement>(`#settings-view-${id}`)!;
    check(!panel("general").hidden && panel("device").hidden && panel("diagnostics").hidden && panel("about").hidden && panel("device").textContent?.includes("Unavailable"), "Settings opens General and preserves truthful unavailable device readings");
    settingsView("Diagnostics").click(); await wait();
    check(!panel("diagnostics").hidden && panel("device").hidden && !host.querySelector(".integration-test-panel"), "Diagnostics is a separate opt-in view");
    host.querySelector<HTMLInputElement>(".diagnostics-toggle input")!.click(); await wait();
    check(!!host.querySelector(".integration-test-panel") && JSON.parse(localStorage.getItem("ember.preferences")!).diagnosticsMode === true, "Diagnostics retains its functional toggle");
    settingsView("About").click(); await wait();
    check(!panel("about").hidden && panel("diagnostics").hidden && panel("about").textContent?.includes("Memory-only observations"), "About retains app and engine information");
    nav("Home").click(); await wait(); nav("Settings").click(); await wait();
    check(!panel("about").hidden && settingsView("About").getAttribute("aria-current") === "page", "Settings remembers its view across destinations");
    settingsView("Diagnostics").click(); await wait();
    check(host.querySelector<HTMLInputElement>(".diagnostics-toggle input")!.checked, "view navigation preserves diagnostics mode");
    host.querySelector<HTMLInputElement>(".diagnostics-toggle input")!.click(); await wait();
    nav("Mining setup").click(); await wait();
    check(host.querySelector<HTMLInputElement>("#wallet-address")?.value === "unfinished-public-address", "draft survives destination navigation");
    host.querySelector<HTMLFormElement>("#wallet-address")!.closest("form")!.requestSubmit(); await wait();
    check(visibleStep() === "step-pool", "wallet save advances to Pool");
    fill("#pool-address", "pool.example"); fill("#pool-port", "3333"); await wait();
    host.querySelector<HTMLFormElement>("#pool-address")!.closest("form")!.requestSubmit(); await wait();
    check(visibleStep() === "step-power" && setup.pool?.tls, "pool save preserves TLS and advances");
    button("Quiet").click(); await wait();
    check(visibleStep() === "step-review", "power save advances to Review");
    check(button("Confirm review").disabled && host.textContent!.includes("5% developer fee") && host.textContent!.includes("1% upstream donation"), "explicit consent and contributions preserved");
    button("Previous").click(); await wait(); check(visibleStep() === "step-power", "Previous stage");
    button("Continue").click(); await wait();
    host.querySelector<HTMLInputElement>(".review-checkbox input")!.click(); await wait();
    button("Confirm review").click(); await wait();
    check(setup.ready && button("Finish setup"), "review confirmation completes setup");
    button("Finish setup").click(); await wait();
    check(button("Start mining") && !button("Start mining").disabled && !host.querySelector("#wallet-address"), "Ready Home has Start and profile without forms");
    const readsBefore = reads, eventsBefore = events;
    for (const label of ["Statistics", "Activity", "Mining setup", "Settings", "Home"]) { nav(label).click(); await wait(); check(nav(label).getAttribute("aria-current") === "page", `${label} active navigation`); }
    check(reads - readsBefore <= 1 && events - eventsBefore <= 1 && starts === 0 && stops === 0, "navigation does not add pollers or invoke mining controls");
    nav("Statistics").click(); await wait(); check(!!host.querySelector(".performance-plot") && !!host.querySelector(".hardware-instrument") && !host.querySelector(".performance-point"), "Statistics keeps its instruments before the first observation");
    host.querySelector<HTMLAnchorElement>(".skip-link")!.click(); await wait();
    check(nav("Statistics").getAttribute("aria-current") === "page" && document.activeElement?.id === "page-title", "skip link focuses content without changing destination");
    nav("Home").click(); await wait(); button("Start mining").click(); await wait();
    check(starts === 1 && button("Stop mining") && !!host.querySelector(".operation-rate"), "Active Home has rate and Stop");
    nav("Mining setup").click(); await wait(); check(!!host.querySelector(".setup-locked") && !host.querySelector("#wallet-address"), "configuration protected while mining");
    nav("Statistics").click(); await wait(); check(!!host.querySelector(".performance-ranges") && !!host.querySelector(".insights-body") && !!button("Stop mining"), "populated Statistics and global Stop");
    nav("Activity").click(); await wait(); button("Verbose").click(); await wait();
    check(!!host.querySelector(".ember-stream--verbose"), "Verbose journal");
    nav("Settings").click(); await wait();
    for (const label of ["Device", "Diagnostics", "About"]) { settingsView(label).click(); await wait(); check(!!button("Stop mining"), `Stop available in Settings ${label}`); }
    nav("Activity").click(); await wait(); check(!!host.querySelector(".ember-stream--verbose"), "journal mode survives navigation");
    nav("Home").click(); await wait(); check(!!host.querySelector(".performance-point"), "shared history retained across destinations");
    button("Stop mining").click(); await wait(); check(stops === 1 && !!button("Start again") && host.textContent!.includes("Last reported:"), "Stopped Home retains historical rate and restart");
    session = { ...session, state: "error", error: { kind: "test", message: "Test engine failure: check setup before trying again." } };
    await wait(1100);
    check(host.querySelector("[role=alert]")?.textContent?.includes("Test engine failure") && !!button("Start mining"), "Error Home keeps actionable failure and permitted retry visible");
    root.unmount();
    const finalReads = reads, finalEvents = events; await wait(1300);
    check(reads === finalReads && events === finalEvents, "polling timers stop on unmount");
    return `PASS · ${count} D04C application interaction checks`;
  } finally { root.unmount(); window.history.replaceState(null, "", originalUrl); }
}
