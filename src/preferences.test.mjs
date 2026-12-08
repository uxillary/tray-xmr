import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PREFERENCES, PREFERENCES_KEY, readPreferences, savePreferences, validatePreferences } from "./preferences.mjs";
const storage = () => { const data = new Map(); return { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), data }; };
test("safe defaults, per-field validation and malformed/version recovery", () => {
  const store = storage();
  assert.deepEqual(readPreferences(store), DEFAULT_PREFERENCES);
  for (const value of ["broken", "null", '[]', '{"version":2,"sidebar":"compact"}']) { store.setItem(PREFERENCES_KEY, value); assert.deepEqual(readPreferences(store), DEFAULT_PREFERENCES); }
  assert.deepEqual(validatePreferences({version:1, sidebar:"compact", density:"tiny", workshopVisible:"false", animation:"full", diagnosticsMode:1}), {...DEFAULT_PREFERENCES, sidebar:"compact"});
});
test("legacy migration, restart round trip and scoped reset preserve unrelated data", () => {
  const store = storage(); store.setItem("ember.sidebarCollapsed", "true"); store.setItem("ember.diagnosticsMode", "true");
  store.setItem("wallet", "preserved"); store.setItem("consent", "preserved");
  const migrated = readPreferences(store); assert.equal(migrated.sidebar,"compact"); assert.equal(migrated.diagnosticsMode,true);
  const next = {...migrated, density:"compact", animation:"reduced", workshopVisible:false};
  assert.equal(savePreferences(next,store),true); assert.deepEqual(readPreferences(store), next);
  savePreferences(DEFAULT_PREFERENCES,store); assert.deepEqual(readPreferences(store),DEFAULT_PREFERENCES);
  assert.equal(store.getItem("wallet"),"preserved"); assert.equal(store.getItem("consent"),"preserved");
});
test("blocked storage never prevents opening and reports failed persistence", () => {
  const blocked = { getItem() { throw Error(); }, setItem() { throw Error(); } };
  assert.deepEqual(readPreferences(blocked), DEFAULT_PREFERENCES); assert.equal(savePreferences(DEFAULT_PREFERENCES,blocked),false);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{ configurable:true, get() { throw Error(); } });
  try { assert.deepEqual(readPreferences(),DEFAULT_PREFERENCES); assert.equal(savePreferences(DEFAULT_PREFERENCES),false); }
  finally { if (descriptor) Object.defineProperty(globalThis,"localStorage",descriptor); else delete globalThis.localStorage; }
});
