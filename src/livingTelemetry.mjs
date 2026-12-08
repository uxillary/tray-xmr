import { observeResultFeedback, telemetryFoundation } from "./telemetryFoundation.mjs";

export const FEEDBACK_MS = 1800;
export const initialVisualFeedback = () => ({ cursor: null, seen: [], scope: null, surface: null, pulse: null });
const identity = scope => scope ? `${scope.miningSessionId}/${scope.processRunId}/${scope.destination}` : null;

/** One App-owned consumer. Hidden, ambiguous and boundary batches are consumed silently. */
export function observeVisualFeedback(previous, events, session, { now = Date.now(), unavailable = false, visible = true, surface = "home" } = {}) {
  const view = telemetryFoundation(session, null, { now, unavailable });
  const scope = identity(view.scope);
  const next = observeResultFeedback(previous.cursor, events, session, { now, unavailable });
  const stable = previous.scope === scope && previous.surface === surface;
  const eligible = visible && view.freshness === "fresh" && view.scope?.resultCountersReliable;
  const fresh = stable && eligible ? [...new Map(next.feedback.map(event => [event.id, event])).values()].filter(event => !previous.seen.includes(event.id)) : [];
  const pulse = fresh.length ? {
    id: fresh.at(-1).id, scope, surface, startedAt: now, expiresAt: now + FEEDBACK_MS,
    destination: view.scope.destination, events: fresh.map(event => event.id),
    accepted: fresh.filter(e => e.kind.type === "resultsAccepted").reduce((sum, e) => sum + e.kind.data.count, 0),
    rejected: fresh.filter(e => e.kind.type === "resultsRejected").reduce((sum, e) => sum + e.kind.data.count, 0),
  } : stable && eligible && previous.pulse?.expiresAt > now ? previous.pulse : null;
  return { cursor: next.cursor, seen: [...new Set([...previous.seen, ...events.map(e => e.id)])].slice(-512), scope, surface, pulse };
}

/** Check again at render time: an old reaction never crosses a lifecycle/destination boundary. */
export function visibleFeedback(state, session, { now = Date.now(), unavailable = false, visible = true, surface = "home" } = {}) {
  const view = telemetryFoundation(session, null, { now, unavailable });
  return visible && view.freshness === "fresh" && view.scope?.resultCountersReliable
    && state.pulse?.scope === identity(view.scope) && state.pulse.surface === surface
    && state.pulse.expiresAt > now ? state.pulse : null;
}
