import active from './workshopScene.json';
import type {WorkshopComposition} from './workshopComposition';

// Register whole approved compositions, including their lighting, machinery,
// geometry and recovery art. Never substitute a background plate on its own.
export const WORKSHOP_THEMES:Readonly<Record<string,WorkshopComposition>>=Object.freeze({[active.id]:active});
