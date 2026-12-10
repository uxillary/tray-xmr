import type { WorkshopGeometry } from "./workshopBehaviour.mjs";

export type CharacterClip = { file: string; width: number; height: number; frames: number; sequence: number[]; pivot: number[]; mode: string; frameMs: number; contactFrames?: number[]; loop?: boolean };
export type SceneLayer = { id: string; file: string; width: number; height: number; frames: number; x: number; y: number; z: number; channel: string; phaseOffset?: number };
export type WorkshopComposition = {
  id?: string; version: string; basePath: string; fallback: string; baseLayers: string[];
  baseAssets: Record<string, {file:string;frames:number;cellWidth:number;cellHeight:number}>;
  layers: SceneLayer[];
  character: {defaultClip:string;clips:Record<string,CharacterClip>;behaviours:Record<string,string>;poses:Record<string,string>};
  geometry?: WorkshopGeometry; contact?: number[]; signals?: {x:number;y:number;visible:boolean};
  recoveryFallback?: string;
  progressionDisplay?: {x:number;y:number};
};

export const sceneAssetUrl = (scene: WorkshopComposition, file: string) => file.startsWith("/") ? file : scene.basePath + file;
