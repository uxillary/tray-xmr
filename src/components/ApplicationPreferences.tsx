import { useEffect, useState } from "react";
import type { invoke } from "@tauri-apps/api/core";
import { DEFAULT_PREFERENCES, readPreferences, savePreferences, type AppearancePreferences } from "../preferences.mjs";
import "./ApplicationPreferences.css";

export function useAppearancePreferences(forcedReducedMotion: boolean) {
  const [preferences, setPreferences] = useState(readPreferences);
  const [error, setError] = useState<string | null>(null);
  const [systemReduced, setSystemReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReduced(media.matches);
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  function update(patch: Partial<AppearancePreferences>) {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    setError(savePreferences(next) ? null : "Appearance changes apply for this session but could not be saved.");
  }
  return { preferences, update, error, reducedMotion: forcedReducedMotion || systemReduced || preferences.animation === "reduced" };
}

export function AppearancePreferencesPanel({ preferences, update, error }: { preferences: AppearancePreferences; update: (patch: Partial<AppearancePreferences>) => void; error: string | null }) {
  return <section className="settings-section preference-panel" aria-labelledby="appearance-title">
    <h2 id="appearance-title">Appearance</h2>
    <label><span>Sidebar<small>Keep labels visible or use the compact icon rail.</small></span><select value={preferences.sidebar} onChange={e => update({ sidebar: e.target.value as AppearancePreferences["sidebar"] })}><option value="expanded">Expanded</option><option value="compact">Compact</option></select></label>
    <label><span>Interface density<small>Adjust spacing while keeping text and mining controls readable.</small></span><select value={preferences.density} onChange={e => update({ density: e.target.value as AppearancePreferences["density"] })}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label>
    <label><span>Show workshop<small>The workshop stops animating when hidden. Mining controls remain available.</small></span><input type="checkbox" checked={preferences.workshopVisible} onChange={e => update({ workshopVisible: e.target.checked })} /></label>
    <label><span>Animation<small>System follows your device. Reduced limits motion. Operating system reduced motion always takes priority.</small></span><select value={preferences.animation} onChange={e => update({ animation: e.target.value as AppearancePreferences["animation"] })}><option value="system">System</option><option value="reduced">Reduced</option></select></label>
    {error && <p role="status">{error}</p>}
  </section>;
}

type NativePreferences = { version: 1; rememberWindow: boolean; minimiseToTray: boolean; closeBehaviour: "tray" | "quit" };
type NativeSnapshot = { preferences: NativePreferences; storageError: string | null };
const nativeDefaults: NativePreferences = { version: 1, rememberWindow: false, minimiseToTray: false, closeBehaviour: "tray" };
export function GeneralPreferencesPanel({ invokeCommand, resetAppearance, resetDisabled }: { invokeCommand: typeof invoke; resetAppearance: () => void; resetDisabled: boolean }) {
  const [snapshot, setSnapshot] = useState<NativeSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(false);
  useEffect(() => {
    let cancelled = false;
    invokeCommand<NativeSnapshot>("application_preferences").then(value => { if (!cancelled) setSnapshot(value); }).catch(() => { if (!cancelled) setError("Application preferences are unavailable. Reopen Settings to retry."); });
    return () => { cancelled = true; };
  }, [invokeCommand]);
  async function save(preferences: NativePreferences, reset = false) {
    setBusy(true); setError(null);
    try {
      setSnapshot(await invokeCommand<NativeSnapshot>("update_application_preferences", { preferences }));
      if (reset) { resetAppearance(); setResetting(false); }
    } catch { setError("Application preferences could not be saved. Your previous behaviour remains in effect."); }
    finally { setBusy(false); }
  }
  return <section className="settings-section preference-panel" aria-labelledby="general-title">
    <h2 id="general-title">Application behaviour</h2>
    <p>Mining starts only when you choose Start. Hiding or minimising Ember does not stop mining. Use the persistent Stop control or the tray’s Stop mining action. Quit stops mining before exiting.</p>
    <fieldset disabled={!snapshot || busy}>
      <label><span>Remember window size and position<small>Restore the last window on a connected display. Unavailable positions use the default window.</small></span><input type="checkbox" checked={snapshot?.preferences.rememberWindow ?? false} onChange={e => void save({ ...snapshot!.preferences, rememberWindow: e.target.checked })} /></label>
      <label><span>Minimise to tray<small>Hide the minimised window from the taskbar. Use the tray’s Open Ember action to return. Mining continues.</small></span><input type="checkbox" checked={snapshot?.preferences.minimiseToTray ?? false} onChange={e => void save({ ...snapshot!.preferences, minimiseToTray: e.target.checked })} /></label>
      <label><span>When closing the window<small>{snapshot?.preferences.closeBehaviour === "quit" ? "Close stops mining and exits Ember." : "Close hides Ember in the tray. Mining continues until you choose Stop or Quit."}</small></span><select value={snapshot?.preferences.closeBehaviour ?? "tray"} onChange={e => void save({ ...snapshot!.preferences, closeBehaviour: e.target.value as NativePreferences["closeBehaviour"] })}><option value="tray">Hide in tray · mining continues</option><option value="quit">Stop mining and quit</option></select></label>
    </fieldset>
    <button className="setup-engine-button secondary" disabled={busy} onClick={async () => { setBusy(true); try { await invokeCommand("quit_application"); } catch { setError("Ember could not finish stopping. Use Stop, then try Quit again."); } finally { setBusy(false); } }}>Stop and quit Ember</button>
    <div className="preference-reset"><h3>Reset application preferences</h3><p>Restore appearance, diagnostics mode and window behaviour defaults. Your mining configuration, wallet and consent are preserved. Mining is not started or stopped.</p>
      {resetting ? <><p>Close will hide Ember in the tray again; mining continues while hidden.</p><button className="setup-engine-button secondary" disabled={!snapshot || busy || resetDisabled} onClick={() => void save(nativeDefaults, true)}>Confirm reset preferences</button> <button className="text-action" disabled={busy} onClick={() => setResetting(false)}>Cancel</button></> : <button className="setup-engine-button secondary" disabled={!snapshot || busy || resetDisabled} onClick={() => setResetting(true)}>Reset preferences…</button>}
      {resetDisabled && <p>Finish the diagnostic test before resetting preferences.</p>}
    </div>
    {(error || snapshot?.storageError) && <p role="status">{error ?? snapshot?.storageError}</p>}
    <span className="sr-only" role="status">{busy ? "Saving application preferences" : ""}</span>
  </section>;
}

export { DEFAULT_PREFERENCES };
