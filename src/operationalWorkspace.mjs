/** Readiness includes the no-process gate. Configuration is a separate presentation. */
export function configurationPresentation(setup, miningBusy, status = "unavailable") {
  if (!setup) return status === "loading"
    ? { state: "loading", label: "Checking configuration", description: "Checking saved configuration on this device." }
    : { state: "unavailable", label: "Unavailable", description: "Saved configuration could not be confirmed." };
  if (setup.storageError) return { state: "unavailable", label: "Unavailable", description: "Saved configuration could not be read. Check Mining setup." };
  const configurationChecks = (setup.checks ?? []).filter((check) => check.id !== "process");
  const configured = setup.ready || configurationChecks.length > 0 && configurationChecks.every((check) => check.passed);
  if (configured) return { state: "configured", label: miningBusy ? "In use" : "Ready", description: "Your wallet, pool and power profile are saved on this device." };
  return { state: "unconfigured", label: "Needs attention", description: "Review the configuration checks in Mining setup." };
}

/** Optional preferences must never prevent the workspace from opening. */
export function readSidebarCollapsed(storage) {
  try { return (storage ?? globalThis.localStorage)?.getItem("ember.sidebarCollapsed") === "true"; } catch { return false; }
}
export function saveSidebarCollapsed(collapsed, storage) {
  try { (storage ?? globalThis.localStorage)?.setItem("ember.sidebarCollapsed", String(collapsed)); } catch { /* Keep the session preference. */ }
}

/** A toolbar never presents cached, expired or terminal readings as live. */
export function liveToolbarRate(session, unavailable, now = Date.now()) {
  const stamp = session?.telemetry?.sampleTimeUnixMs;
  return !unavailable && session?.state === "mining" && !session.startupStage && session.telemetryFreshness === "fresh"
    && Number.isFinite(stamp) && stamp > 0 && stamp <= now && now - stamp <= 5000
    ? session.telemetry.shortHashrate : null;
}
