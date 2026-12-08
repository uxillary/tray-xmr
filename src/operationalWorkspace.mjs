/** Readiness includes the no-process gate. Configuration is a separate presentation. */
export function configurationPresentation(setup, miningBusy) {
  if (!setup) return { label: "Unavailable", description: "Saved configuration could not be confirmed." };
  const configurationChecks = setup.checks.filter((check) => check.id !== "process");
  const configured = setup.ready || configurationChecks.length > 0 && configurationChecks.every((check) => check.passed);
  if (configured) return { label: miningBusy ? "In use" : "Ready", description: "Your wallet, pool and power profile are saved on this device." };
  return { label: "Needs attention", description: "Review the configuration checks in Mining setup." };
}

/** A toolbar never presents cached, expired or terminal readings as live. */
export function liveToolbarRate(session, unavailable, now = Date.now()) {
  const stamp = session?.telemetry?.sampleTimeUnixMs;
  return !unavailable && session?.state === "mining" && !session.startupStage && session.telemetryFreshness === "fresh"
    && Number.isFinite(stamp) && stamp > 0 && stamp <= now && now - stamp <= 5000
    ? session.telemetry.shortHashrate : null;
}
