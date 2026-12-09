import type { LivingCoreView } from "./livingCoreState.mjs";
export type WorkshopFrame = { seed: number; recent: string[]; cooldowns: Record<string, number>; plan: { id: string; target: number; stage: string; remaining: number; dwell: number } | null; context: string; x: number; tick: number; behaviourTick: number; frame: number; phase: string; facing: number; characterMs: number; machineMs: number; lightMs: number; dustMs: number; machineFrame: number; lightFrame: number; dustFrame: number; energy: number };
export const WORKSHOP_ANCHORS: Readonly<Record<string, number>>;
export const ACTIVITIES: Readonly<Record<string, { anchor: string; phase: string; duration: number[]; cooldown: number }>>;
export function workshopNeedsAnimation(view: LivingCoreView, frame: WorkshopFrame): boolean;
export const WORKSHOP: Readonly<{ restX: number; workX: number; minX: number; maxX: number; groundY: number; fps: number }>;
export function staticWorkshopPose(view: LivingCoreView): WorkshopFrame;
export function stepWorkshop(previous: WorkshopFrame, view: LivingCoreView, elapsedMs?: number, workSeconds?: number, targetEnergy?: number): WorkshopFrame;
export function createWorkshopPlayer(options: { view: LivingCoreView; onFrame: (frame: WorkshopFrame) => void; schedule?: typeof setTimeout; cancel?: typeof clearTimeout; seed?: number }): { setIntensity(fps: number, seconds?: number): void; setView(view: LivingCoreView): void; setRunning(next: boolean): void; dispose(): void };
