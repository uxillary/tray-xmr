import type { MiningReadiness, MiningSessionStatus } from "./components/MiningSetup";
export type ConfigurationStatus = "loading" | "loaded" | "unavailable";
export function configurationPresentation(setup: (Pick<MiningReadiness, "ready"> & Partial<Pick<MiningReadiness, "checks" | "storageError">>) | null, miningBusy: boolean, status?: ConfigurationStatus): { state: "loading" | "configured" | "unconfigured" | "unavailable"; label: string; description: string };
export function liveToolbarRate(session: MiningSessionStatus | null, unavailable: boolean, now?: number): number | null;
