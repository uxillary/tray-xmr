import type { MiningReadiness, MiningSessionStatus } from "./components/MiningSetup";
export function configurationPresentation(setup: MiningReadiness | null, miningBusy: boolean): { label: string; description: string };
export function liveToolbarRate(session: MiningSessionStatus | null, unavailable: boolean, now?: number): number | null;
