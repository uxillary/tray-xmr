export interface AppearancePreferences { version: 1; sidebar: "expanded" | "compact"; density: "comfortable" | "compact"; workshopVisible: boolean; animation: "system" | "reduced"; diagnosticsMode: boolean }
export const PREFERENCES_KEY: string;
export const DEFAULT_PREFERENCES: Readonly<AppearancePreferences>;
export function validatePreferences(value: unknown): AppearancePreferences;
export function readPreferences(storage?: Storage): AppearancePreferences;
export function savePreferences(value: AppearancePreferences, storage?: Storage): boolean;
