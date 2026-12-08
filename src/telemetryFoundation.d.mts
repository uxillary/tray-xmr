import type { MiningSessionStatus } from "./components/MiningSetup";
import type { HashrateHistory, HashrateSample } from "./hashrateHistory.mjs";
import type { EmberEvent } from "./emberStream.mjs";
export type WorkDestination = "userWallet" | "developerContribution";
export type ObservedResults = { accepted: number; rejected: number };
export type DestinationResults = { userWallet: ObservedResults; developerContribution: ObservedResults };
export type TelemetryScope = { processRunId: string; miningSessionId: string; destination: WorkDestination; resultCountersReliable: boolean; sessionObserved: DestinationResults; appRunObserved: DestinationResults };
type Options = { now?: number; unavailable?: boolean; windowMs?: number };
export function telemetryFoundation(session: MiningSessionStatus | null, history: HashrateHistory | null, options?: Options): {
  freshness: "fresh" | "stale" | "unavailable"; sampleTimeUnixMs: number | null; scope: TelemetryScope | null;
  process: { runId: string | null; uptimeSeconds: number | null; accepted: number | null; rejected: number | null; acceptanceRatio: number | null };
  session: { id: string | null; observedResults: DestinationResults | null; activeDurationSeconds: null };
  appRun: { observedResults: DestinationResults | null; accountedActiveSeconds: number | null };
  performance: { liveRate: number | null; samples: HashrateSample[]; count: number; mean: number | null; peak: number | null; minimum: number | null; spanMs: number; connectedMs: number; coverage: number | null; stretches: number; scope: string };
  connection: { state: string; pingMs: number | null; freshness: string };
  device: { hugePages: { allocated: number; total: number } | null; freshness: string };
};
export function observeResultFeedback(cursor: string | null, events: EmberEvent[], session: MiningSessionStatus | null, options?: Options): { cursor: string | null; feedback: EmberEvent[] };
