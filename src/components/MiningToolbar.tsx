import type { ConfigurationStatus } from "../operationalWorkspace.mjs";
import { livingCoreState } from "../livingCoreState.mjs";
import { formatHashrate } from "../miningTelemetry.mjs";
import { liveToolbarRate } from "../operationalWorkspace.mjs";
import { SessionDiagnostics } from "./SessionDiagnostics";
import { useObservedSession } from "../hooks/useObservedSession";
import type { MiningReadiness, MiningSessionStatus } from "./MiningSetup";

/** Reuses the workspace controller and App snapshots; owns no lifecycle or polling. */
export function MiningToolbar({ setupStatus, session, setup, unavailable, active, starting, stopping, startDisabled, onStart, onStop, onSetup, diagnosticsMode, copyDiagnostics }: {
  setupStatus?: ConfigurationStatus; session: MiningSessionStatus | null; setup: MiningReadiness | null; unavailable: boolean;
  active: boolean; starting: boolean; stopping: boolean; startDisabled: boolean;
  onStart: () => void; onStop: () => void; onSetup: () => void;
  diagnosticsMode: boolean; copyDiagnostics: () => void | Promise<void>;
}) {
  const observedSession = useObservedSession(session);
  const core = livingCoreState({ session: observedSession, readiness: setup, readinessStatus: setupStatus, statusUnavailable: unavailable });
  const rate = formatHashrate(liveToolbarRate(observedSession, unavailable));
  return <section className="mining-toolbar" aria-label="Mining controls" data-lifecycle={core.lifecycle} data-working={core.activeWork || undefined}>
    <div className="toolbar-field"><span className="toolbar-label">Session</span><span className="toolbar-lifecycle" role="status"><span className="console-status-lamp" aria-hidden="true" />{core.label}</span></div>
    <span className="toolbar-field toolbar-rate" title="Fresh engine hashrate · 10-second average"><small>{rate ? "Live rate · 10s" : unavailable ? "Status unconfirmed" : "No live rate"}</small><strong>{rate ?? "—"}</strong></span>
    <div className="toolbar-field"><span className="toolbar-label">Power profile</span><span className="toolbar-profile" title="Configured power profile; not measured CPU utilisation">{setup?.profile ? setup.profile[0].toUpperCase() + setup.profile.slice(1) : "No profile"}</span></div>
    <div className="toolbar-actions">
      {session && <SessionDiagnostics alwaysAvailable session={session} diagnosticsMode={diagnosticsMode} copyDiagnostics={copyDiagnostics} />}
      {active || starting ? <button className="setup-engine-button stop-mining-button" type="button" disabled={stopping || session?.state === "stopping"} onClick={onStop}>{stopping || session?.state === "stopping" ? "Stopping…" : "Stop mining"}</button>
        : setup?.ready ? <button className="setup-engine-button" type="button" disabled={startDisabled} onClick={onStart}>{session?.state === "stopped" ? "Start again" : "Start mining"}</button>
        : <button className="setup-engine-button secondary" type="button" onClick={onSetup}>Mining setup</button>}
    </div>
  </section>;
}
