export type EmberEventKind =
  | { type: "sessionStarting" | "miningStarted"; data: { profile: "quiet" | "balanced" | "performance"; configuredThreads: number | null } }
  | { type: "miningStopped"; data: { reason: "owner" | "applicationQuit" | "startupCancelled" | "contributionSwitch"; wasMining: boolean } }
  | { type: "miningFailed"; data: { failure: "startup" | "unexpectedEngineExit" | "stopFailed" } }
  | { type: "poolConnectionChanged"; data: { from: "connected" | "disconnected" | "unknown"; to: "connected" | "disconnected" | "unknown" } }
  | { type: "resultsAccepted" | "resultsRejected"; data: { count: number } };

export type EmberEvent = {
  id: string;
  occurredAtUnixMs: number;
  sessionId: string;
  miningSessionId?: string;
  destination?: import("./telemetryFoundation.mjs").WorkDestination;
  category: "system" | "pool" | "result";
  severity: "informational" | "success" | "notice" | "warning" | "error";
  source: "emberLifecycle" | "xmrigSummary";
  kind: EmberEventKind;
};

export function presentEmberEvent(event: EmberEvent): { marker: string; message: string; icon: "engine" | "stop" | "warning" | "pool" | "accepted" };
export function formatEmberEventTime(timestamp: number): string;

export function streamUpdate(events: EmberEvent[], previousId: string | null, following: boolean): { added: number; follow: boolean };
export function eventContext(event: EmberEvent): Record<string, string | number | boolean | null>;
export function eventExplanation(event: EmberEvent): string | null;
