import { telemetryFoundation } from "./telemetryFoundation.mjs";
import { acceptanceRatio } from "./hashrateHistory.mjs";

export const DEVICE_FRESH_MS = 15000;

// v6.26.0 NetworkState::latency returns zero for an empty accepted-response sample set.
// Keep the raw zero in telemetry; it cannot prove a measured zero-latency link.
export function pingReading(value) {
  const valid = Number.isSafeInteger(value) && value >= 0;
  return { label: !valid ? "Ping unavailable" : value === 0 ? "Ping unmeasured · 0 reported" : `${value.toLocaleString()} ms`,
    help: "Ping is the median accepted-submission response latency. XMRig reports 0 when no latency samples are available; a reported zero does not confirm a measured zero-latency connection." };
}

export function hugePagesReading(pages) {
  const valid = pages && Number.isSafeInteger(pages.allocated) && Number.isSafeInteger(pages.total) && pages.allocated >= 0 && pages.total >= pages.allocated;
  return { label: valid ? `${pages.allocated.toLocaleString()} / ${pages.total.toLocaleString()}` : "Unavailable",
    status: !valid ? "No reading" : pages.allocated === 0 ? "No allocation" : "Engine allocation",
    help: "Ember currently requests Huge Pages off. This allocation reading does not diagnose missing Windows privileges. Optimisation controls are planned separately." };
}
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
const percent = value => Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;

/** Present a genuine snapshot without attaching an old process's data to a new one. */
export function instrumentSnapshot(session, history, { now = Date.now(), unavailable = false } = {}) {
  const foundation = telemetryFoundation(session, history, { now, unavailable });
  const resting = ["stopped", "ready", "notConfigured", "error"].includes(session?.state);
  const report = !session?.telemetry && resting ? history?.report : null;
  const telemetry = session?.telemetry ?? report?.telemetry ?? null;
  const scope = session?.telemetry ? session.telemetryScope ?? null : report?.scope ?? null;
  const mismatchedHistory = !!scope?.processRunId && !!history?.processRunId && history.processRunId !== scope.processRunId;
  const freshness = !telemetry ? "unavailable" : resting ? "historical" : foundation.freshness === "fresh" && !mismatchedHistory ? "fresh" : "stale";
  return { telemetry, scope, freshness, time: telemetry?.sampleTimeUnixMs ?? null,
    label: freshness === "fresh" ? "Live" : freshness === "historical" ? "Historical" : freshness === "stale" ? "Last reported · unconfirmed" : "Unavailable" };
}

export function submissionReading(snapshot, mode = "process") {
  const destination = snapshot.scope?.destination ?? null;
  const observed = mode === "session";
  const values = observed ? snapshot.scope?.sessionObserved?.[destination] : snapshot.telemetry?.results;
  const accepted = count(values?.accepted), rejected = count(values?.rejected);
  const reliable = observed ? !!snapshot.scope?.miningSessionId && !!destination : snapshot.scope?.resultCountersReliable !== false;
  return { accepted, rejected, ratio: reliable ? acceptanceRatio(accepted, rejected) : null,
    successful: snapshot.freshness === "fresh" && reliable && accepted !== null && accepted > 0,
    destinationLabel: destination === "userWallet" ? "your wallet" : destination === "developerContribution" ? "developer contribution" : "destination unavailable",
    scopeLabel: observed ? "Observed session" : "Engine process", reliable };
}

/** Separate device sampling clock; configured allocation is never used as utilisation. */
export function hardwareReading(snapshot, now = Date.now()) {
  const stamp = snapshot?.sampledAtUnixMs;
  const validTime = Number.isSafeInteger(stamp) && stamp > 0 && stamp <= now;
  return { freshness: !snapshot ? "unavailable" : validTime && now - stamp <= DEVICE_FRESH_MS ? "fresh" : "stale",
    cpu: percent(snapshot?.cpu?.usagePercent), memory: percent(snapshot?.memory?.usagePercent),
    usedBytes: count(snapshot?.memory?.usedBytes), totalBytes: count(snapshot?.memory?.totalBytes),
  };
}
