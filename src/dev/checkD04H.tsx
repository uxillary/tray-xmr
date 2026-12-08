import { createRoot } from "react-dom/client";
import { EmberStream } from "../components/EmberStream";
import { SystemOverview } from "../components/SystemOverview";
import type { EmberEvent } from "../emberStream.mjs";
import type { SystemSnapshot } from "../types/system";

/** Presentation checks only: no native commands, polling or mining. */
export async function checkD04H(host: HTMLElement) {
  const root = createRoot(host);
  let checks = 0;
  const check = (condition: unknown, label: string) => { if (!condition) throw new Error(`D04H: ${label}`); checks++; };
  const wait = () => new Promise((resolve) => window.setTimeout(resolve, 35));
  const events: EmberEvent[] = Array.from({ length: 6 }, (_, index) => ({ id: `event-${index}`, occurredAtUnixMs: Date.now() + index, sessionId: "fixture", category: "result", severity: "success", source: "xmrigSummary", kind: { type: "resultsAccepted", data: { count: index + 1 } } }));
  const snapshot: SystemSnapshot = {
    deviceName: "Local workstation", os: "Windows fixture", cpu: { model: "Fixture CPU", logicalProcessors: 16, usagePercent: 0 },
    memory: { usedBytes: 4 * 1024 ** 3, totalBytes: 16 * 1024 ** 3, usagePercent: 25 },
    power: { source: "notApplicable", batteryPercent: null }, activity: { state: "active", idleSeconds: 0 }, uptimeSeconds: 3600, sampledAtUnixMs: Date.now(),
  };
  try {
    root.render(<EmberStream events={events} compact />); await wait();
    const ids = () => Array.from(host.querySelectorAll<HTMLElement>("[data-event-id]")).map((element) => element.dataset.eventId);
    check(ids().join(",") === "event-3,event-4,event-5", "Home previews the latest three genuine events in chronological order");
    check(host.querySelector<HTMLAnchorElement>(".journal-link")?.getAttribute("href") === "#/activity" && !host.querySelector(".stream-modes"), "Home offers full journal navigation");
    root.render(<EmberStream events={events} />); await wait();
    check(ids().length === 6 && ids()[0] === "event-0", "full Activity retains events omitted from the preview");
    Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find((button) => button.textContent === "Verbose")!.click(); await wait();
    check(host.querySelectorAll(".stream-event-detail").length === 6, "full journal retains technical disclosure");
    root.render(<EmberStream events={events} compact />); await wait();
    check(ids().length === 3 && !host.querySelector(".stream-event-detail"), "compact preview stays concise after using Verbose");
    root.render(<EmberStream events={events} />); await wait();
    check(!!host.querySelector(".ember-stream--verbose"), "full journal remembers its Verbose preference");
    root.render(<SystemOverview snapshot={snapshot} />); await wait();
    const reading = (name: string) => host.querySelector(`[role="meter"][aria-label="${name} utilisation"]`);
    check(reading("Processor")?.getAttribute("aria-valuenow") === "0" && reading("Memory")?.getAttribute("aria-valuenow") === "25", "zero usage and reported percentages remain authoritative");
    check(!Array.from(host.querySelectorAll(".system-grid h3")).some((heading) => heading.textContent === "Power") && host.querySelector(".device-technical")?.textContent?.includes("No system battery"), "desktop battery details stay in disclosure");
    root.render(<SystemOverview snapshot={{ ...snapshot, power: { source: "battery", batteryPercent: 43 } }} />); await wait();
    check(host.querySelector(".system-grid")?.textContent?.includes("On battery") && host.querySelector(".system-grid")?.textContent?.includes("43% charge"), "battery-powered devices retain relevant power information");
    root.render(<SystemOverview snapshot={null} />); await wait();
    check(!host.querySelector('[role="meter"]') && host.querySelectorAll('.segmented-meter.is-unavailable').length === 2 && !host.textContent?.includes("0%"), "missing observations never become zero readings");
    return `PASS · ${checks} D04H presentation behaviour checks`;
  } finally { root.unmount(); }
}
