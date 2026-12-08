import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import type { invoke } from "@tauri-apps/api/core";
import App from "../App";
import { initialHistory, observeHashrate } from "../hashrateHistory.mjs";
import type { MiningReadiness, MiningSessionStatus } from "../components/MiningSetup";

/** Real React navigation/control checks using only injected commands, never native mining. */
export async function checkInsights(host: HTMLElement, fixture: MiningSessionStatus, setup: MiningReadiness) {
  const root = createRoot(host);
  const originalUrl = window.location.href;
  const wait = () => new Promise((resolve) => window.setTimeout(resolve, 90));
  let count = 0;
  const check = (condition: boolean, message: string) => { if (!condition) throw new Error(`Insights: ${message}`); count++; };
  let history = initialHistory();
  const end = Date.now() - 1000;
  for (let seconds = 0; seconds <= 840; seconds += 2) {
    const time = end - (840 - seconds) * 1000;
    history = observeHashrate(history, { ...fixture, telemetry: { ...fixture.telemetry!, sampleTimeUnixMs: time, shortHashrate: seconds, results: { ...fixture.telemetry!.results!, accepted: 0, rejected: 0 } } }, { now: time });
  }
  let session: MiningSessionStatus = { ...fixture, telemetry: { ...fixture.telemetry!, shortHashrate: 840, sampleTimeUnixMs: end, results: { ...fixture.telemetry!.results!, accepted: 0, rejected: 0 } } };
  let starts = 0, stops = 0;
  const mockInvoke = (async (command: string) => {
    if (command === "mining_status") return session;
    if (command === "mining_readiness") return setup;
    if (command === "mining_events") return [];
    if (command === "system_snapshot") return null;
    if (command === "stop_mining") { stops++; session = { ...session, state: "stopped", processId: null, telemetry: null, telemetryFreshness: "unavailable" }; return setup; }
    if (command === "start_mining") { starts++; session = { ...session, state: "starting", processId: 43, startupStage: "waitingForMiner" }; return setup; }
    throw new Error("No native commands in Insights checks");
  }) as typeof invoke;
  const button = (label: string) => Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find((item) => item.textContent === label)!;
  const points = () => host.querySelectorAll(".performance-point").length;
  try {
    window.history.replaceState(null, "", "#/home");
    root.render(<StrictMode><App invokeCommand={mockInvoke} initialPerformanceHistory={history} reducedMotion /></StrictMode>);
    await wait();
    const shortCount = points();
    check(shortCount > 0 && shortCount < 70, "initial 2m window is partial evidence");
    button("Statistics").click(); await wait();
    button("15 min").click(); await wait();
    check(points() === 421 && button("15 min").getAttribute("aria-pressed") === "true", "15m window exposes retained genuine samples");
    const instruments = host.querySelector("section.session-insights");
    check(!!instruments && !!host.querySelector(".telemetry-health-grid") && host.textContent!.includes("Observation coverage"), "essential instruments are visible without a disclosure");
    check(host.querySelector(".results-proportion")?.getAttribute("aria-label") === "Acceptance ratio unavailable", "zero denominator has no fabricated ratio");
    const checkbox = host.querySelector<HTMLInputElement>(".performance-statline input")!;
    checkbox.click(); await wait();
    check(host.querySelector(".performance-mean") !== null, "optional observed mean reference");
    button("Settings").click(); await wait();
    check(button("Stop mining") !== undefined && !host.querySelector(".live-performance"), "Settings retains owned Stop");
    button("Statistics").click(); await wait();
    button("15 min").click(); await wait();
    check(points() === 421, "ordinary navigation retains the App-owned series");
    button("Home").click(); await wait();
    button("Stop mining").click(); await wait();
    check(stops === 1 && host.textContent!.includes("Session stopped") && host.textContent!.includes("Last reported: 840 H/s"), "Stop retains historical rate even when telemetry clears");
    check(points() > 0 && host.textContent!.includes("Recent session · historical"), "stopped graph retains evidence");
    check(button("Start again") !== undefined, "Start remains available after stopping");
    button("Start again").click(); await wait();
    check(starts === 1 && points() === 0, "new Starting boundary clears retained process evidence");
    return `PASS · ${count} Insights interaction checks (ranges, disclosure, mean, zero denominator, navigation retention, Start/Stop, historical/reset)`;
  } finally { root.unmount(); window.history.replaceState(null, "", originalUrl); }
}
