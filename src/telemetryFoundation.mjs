import { acceptanceRatio, observationStats, windowHistory } from "./hashrateHistory.mjs";

/** One reusable source for T02–T05. No polling, interpolation or reward estimates. */
export function telemetryFoundation(session, history, { now = Date.now(), unavailable = false, windowMs = 120000 } = {}) {
  const telemetry = session?.telemetry;
  const time = telemetry?.sampleTimeUnixMs;
  const scope = session?.telemetryScope ?? null;
  const active = !unavailable && session?.state === "mining" && !session.startupStage;
  const validTime = Number.isSafeInteger(time) && time > 0 && time <= now;
  const freshness = !telemetry || unavailable || !active || session.telemetryFreshness === "unavailable" ? "unavailable"
    : session.telemetryFreshness === "fresh" && validTime && now - time <= 5000 ? "fresh" : "stale";
  const matchingHistory = !scope || !history?.processRunId || scope.processRunId === history.processRunId;
  const samples = history && matchingHistory ? windowHistory(history, windowMs) : [];
  const results = telemetry?.results;
  return {
    freshness, sampleTimeUnixMs: validTime ? time : null, scope,
    process: { runId: scope?.processRunId ?? null, uptimeSeconds: telemetry?.uptimeSeconds ?? null,
      accepted: results?.accepted ?? null, rejected: results?.rejected ?? null,
      acceptanceRatio: acceptanceRatio(results?.accepted, results?.rejected) },
    session: { id: scope?.miningSessionId ?? null, observedResults: scope?.sessionObserved ?? null,
      activeDurationSeconds: null }, // Full-session timing is not yet authoritative.
    appRun: { observedResults: scope?.appRunObserved ?? null, accountedActiveSeconds: session?.sessionDurationSeconds ?? null },
    performance: { liveRate: freshness === "fresh" ? telemetry?.shortHashrate ?? null : null,
      samples, ...observationStats(samples, windowMs), scope: "observedProcessWindow" },
    connection: { state: telemetry?.poolConnection?.state ?? "unknown", pingMs: telemetry?.poolConnection?.pingMs ?? null, freshness },
    device: { hugePages: telemetry?.cpuHugePages ?? null, freshness },
  };
}

/** Consume every batch once, including suppressed events. First batch and lost cursors
 * establish a baseline. Keep this cursor above navigation/component boundaries. */
export function observeResultFeedback(cursor, events, session, { now = Date.now(), unavailable = false } = {}) {
  const latest = events.at(-1)?.id ?? cursor;
  const previous = events.findIndex((event) => event.id === cursor);
  if (cursor === null || previous < 0) return { cursor: latest, feedback: [] };
  const view = telemetryFoundation(session, null, { now, unavailable });
  const scope = view.scope;
  const feedback = view.freshness !== "fresh" || !scope || !scope.resultCountersReliable ? [] : events.slice(previous + 1).filter((event) =>
    event.source === "xmrigSummary" && ["resultsAccepted", "resultsRejected"].includes(event.kind.type)
    && event.sessionId === scope.processRunId && event.miningSessionId === scope.miningSessionId
    && event.destination === scope.destination && ["userWallet", "developerContribution"].includes(event.destination)
    && Number.isSafeInteger(event.kind.data.count) && event.kind.data.count > 0
    && Number.isSafeInteger(event.occurredAtUnixMs) && event.occurredAtUnixMs <= now
    && now - event.occurredAtUnixMs <= 5000);
  return { cursor: latest, feedback };
}
