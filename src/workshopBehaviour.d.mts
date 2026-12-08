import type { LivingCoreView } from "./livingCoreState.mjs";
export type WorkshopFrame = { x: number; tick: number; behaviourTick: number; frame: number; phase: string; facing: number; characterMs: number; machineMs: number; lightMs: number; dustMs: number; machineFrame: number; lightFrame: number; dustFrame: number; energy: number };
export const WORKSHOP: Readonly<{ restX: number; workX: number; minX: number; maxX: number; groundY: number; fps: number }>;
export function staticWorkshopPose(view: LivingCoreView): WorkshopFrame;
export function stepWorkshop(previous: WorkshopFrame, view: LivingCoreView, elapsedMs?: number, workSeconds?: number, targetEnergy?: number): WorkshopFrame;
export function createWorkshopPlayer(options: { view: LivingCoreView; onFrame: (frame: WorkshopFrame) => void; schedule?: typeof setTimeout; cancel?: typeof clearTimeout }): { setIntensity(fps: number, seconds?: number): void; setView(view: LivingCoreView): void; setRunning(next: boolean): void; dispose(): void };
