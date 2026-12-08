import type { MiningSessionStatus } from "./components/MiningSetup";
import type { HashrateHistory } from "./hashrateHistory.mjs";
import type { SystemSnapshot } from "./types/system";
export type InstrumentSnapshot = { telemetry: MiningSessionStatus["telemetry"]; scope: MiningSessionStatus["telemetryScope"]; freshness: "fresh" | "stale" | "historical" | "unavailable"; time: number | null; label: string };
export const DEVICE_FRESH_MS: number;
export function instrumentSnapshot(session: MiningSessionStatus | null, history?: HashrateHistory, options?: { now?: number; unavailable?: boolean }): InstrumentSnapshot;
export function submissionReading(snapshot: InstrumentSnapshot, mode?: "process" | "session"): { accepted: number | null; rejected: number | null; ratio: number | null; successful: boolean; destinationLabel: string; scopeLabel: string; reliable: boolean };
export function hardwareReading(snapshot: SystemSnapshot | null, now?: number): { freshness: string; cpu: number | null; memory: number | null; usedBytes: number | null; totalBytes: number | null };
