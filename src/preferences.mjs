// Frontend-owned presentation only. Native window/lifecycle preferences live in Rust.
// Future feature preferences must add validation and explicit version migrations here
// (or in Rust for native behaviour), never use this store to enable mining or consent.
export const PREFERENCES_KEY = "ember.preferences";
export const DEFAULT_PREFERENCES = Object.freeze({ version: 1, sidebar: "expanded", density: "comfortable", workshopVisible: true, animation: "system", diagnosticsMode: false });

export function validatePreferences(value) {
  const result = { ...DEFAULT_PREFERENCES };
  if (!value || typeof value !== "object" || value.version !== 1) return result;
  for (const [key, choices] of Object.entries({ sidebar: ["expanded", "compact"], density: ["comfortable", "compact"], animation: ["system", "reduced"] })) {
    if (choices.includes(value[key])) result[key] = value[key];
  }
  for (const key of ["workshopVisible", "diagnosticsMode"]) if (typeof value[key] === "boolean") result[key] = value[key];
  return result;
}

export function readPreferences(storage) {
  try {
    storage ??= globalThis.localStorage;
    const saved = storage?.getItem(PREFERENCES_KEY);
    if (saved !== null && saved !== undefined) return validatePreferences(JSON.parse(saved));
    return { ...DEFAULT_PREFERENCES, sidebar: storage?.getItem("ember.sidebarCollapsed") === "true" ? "compact" : "expanded", diagnosticsMode: storage?.getItem("ember.diagnosticsMode") === "true" };
  } catch { return { ...DEFAULT_PREFERENCES }; }
}

export function savePreferences(value, storage) {
  try { storage ??= globalThis.localStorage; storage.setItem(PREFERENCES_KEY, JSON.stringify(validatePreferences(value))); return true; }
  catch { return false; }
}
