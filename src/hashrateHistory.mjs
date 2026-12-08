/** Observed XMRig 10-second averages. Memory only; never resample or interpolate. */
export const HISTORY_WINDOW_MS = 900_000;
export const HISTORY_MAX_SAMPLES = 1024;
export const HISTORY_RANGES = [120_000, 300_000, 900_000];
export const HISTORY_GAP_MS = 5_000;
const active = new Set(["starting", "mining", "paused"]);
const known = new Set(["notConfigured", "ready", "starting", "mining", "paused", "stopping", "stopped", "error"]);

export function initialHistory() {
  return { samples: [], processId: null, processRunId: null, lifecycle: null, lastTime: null, segment: 0, breakPending: true, endTime: null, report: null };
}

export function observeHashrate(previous, session, { unavailable = false, now = Date.now() } = {}) {
  let state = previous;
  const lifecycle = session?.state;
  const confirmed = !unavailable && known.has(lifecycle);
  if (confirmed) {
    const starting = lifecycle === "starting" && previous.lifecycle !== "starting";
    const resumed = active.has(lifecycle) && previous.lifecycle !== null && !active.has(previous.lifecycle);
    const changedProcess = session.processId != null && previous.processId != null && session.processId !== previous.processId;
    const runId = session.telemetryScope?.processRunId ?? null;
    const changedRun = runId !== null && previous.processRunId != null && runId !== previous.processRunId;
    if (starting || resumed || changedProcess || changedRun) {
      // Keep the timestamp watermark: a new lifecycle must not reattribute a cached old sample.
      state = { ...initialHistory(), lastTime: Math.max(previous.lastTime ?? 0, previous.report?.time ?? 0) || null, segment: previous.segment + 1 };
    }
    state = { ...state, lifecycle, processRunId: runId ?? state.processRunId, processId: session.processId ?? (active.has(lifecycle) ? state.processId : null) };
  }
  const live = confirmed && lifecycle === "mining" && !session.startupStage;
  const endTime = active.has(lifecycle) ? Math.max(state.endTime ?? now, now) : state.endTime ?? now;
  const samples = state.samples.filter((sample) => endTime - sample.time <= HISTORY_WINDOW_MS).slice(-HISTORY_MAX_SAMPLES);
  state = { ...state, samples, endTime };
  const time = session?.telemetry?.sampleTimeUnixMs;
  const rate = session?.telemetry?.shortHashrate;
  const fresh = live && session.telemetryFreshness === "fresh" && Number.isSafeInteger(time) && time > 0 && time <= now && now - time <= HISTORY_GAP_MS;
  // One normalized snapshot from this process segment, retained even if Stop clears backend telemetry.
  // Never attach a cached snapshot from before a boundary or replace it on a duplicate timestamp.
  if (fresh && time > (state.report?.time ?? state.lastTime ?? 0)) {
    state = { ...state, report: { time, telemetry: structuredClone(session.telemetry), scope: structuredClone(session.telemetryScope ?? null), duration: session.sessionDurationSeconds ?? null, developerSlot: session.telemetryScope ? session.telemetryScope.destination === "developerContribution" : null } };
  }
  const valid = fresh && Number.isFinite(rate) && rate >= 0;
  if (!valid) return { ...state, breakPending: true };
  if (state.lastTime !== null && time <= state.lastTime) {
    return time < state.lastTime ? { ...state, breakPending: true } : state;
  }
  const split = state.breakPending || state.lastTime !== null && time - state.lastTime > HISTORY_GAP_MS;
  const segment = state.segment + (split ? 1 : 0);
  return { ...state, segment, lastTime: time, breakPending: false, samples: [...samples, { time, rate, segment }].slice(-HISTORY_MAX_SAMPLES) };
}

/** Straight segments between actual observations; gaps are separate paths. */
export function historySegments(samples) {
  const groups = [];
  for (const sample of samples) {
    if (!groups.length || groups[groups.length - 1][0].segment !== sample.segment) groups.push([]);
    groups[groups.length - 1].push(sample);
  }
  return groups;
}

/** Viewing windows never resample or promise a full window of evidence. */
export function windowHistory(history, windowMs = HISTORY_RANGES[0]) {
  const duration = HISTORY_RANGES.includes(windowMs) ? windowMs : HISTORY_RANGES[0];
  const end = history.endTime ?? history.samples.at(-1)?.time ?? 0;
  return history.samples.filter((sample) => sample.time >= end - duration && sample.time <= end);
}

/** Arithmetic mean of valid observations, deliberately NOT time-weighted.
 * Connected duration sums only intervals between consecutive points in each uninterrupted stretch.
 * It describes observed support, not inferred measurements inside those intervals.
 */
export function observationStats(samples, windowMs) {
  const count = samples.length;
  const rates = samples.map((sample) => sample.rate);
  const connectedMs = historySegments(samples).reduce((sum, group) => sum + group.at(-1).time - group[0].time, 0);
  return {
    count, mean: count ? rates.reduce((sum, rate) => sum + rate, 0) / count : null,
    peak: count ? Math.max(...rates) : null, minimum: count ? Math.min(...rates) : null,
    spanMs: count ? samples.at(-1).time - samples[0].time : 0,
    connectedMs, coverage: windowMs > 0 ? Math.min(1, connectedMs / windowMs) : null,
    stretches: historySegments(samples).length,
  };
}

export function acceptanceRatio(accepted, rejected) {
  if (![accepted, rejected].every((value) => Number.isSafeInteger(value) && value >= 0)) return null;
  const total = accepted + rejected;
  return Number.isSafeInteger(total) && total > 0 ? accepted / total : null;
}
