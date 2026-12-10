import { ChartLineIcon } from "@phosphor-icons/react/dist/csr/ChartLine";
import { TerminalWindowIcon } from "@phosphor-icons/react/dist/csr/TerminalWindow";
import { SlidersHorizontalIcon } from "@phosphor-icons/react/dist/csr/SlidersHorizontal";
import { GearSixIcon } from "@phosphor-icons/react/dist/csr/GearSix";
import { EmberIcon } from "./components/EmberIcon";
import { WalletIcon } from "@phosphor-icons/react/dist/csr/Wallet";
import { CaretDoubleLeftIcon } from "@phosphor-icons/react/dist/csr/CaretDoubleLeft";
import { CaretDoubleRightIcon } from "@phosphor-icons/react/dist/csr/CaretDoubleRight";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ThisDeviceStatus } from "./components/ThisDeviceStatus";
import type { HashrateHistory } from "./hashrateHistory.mjs";
import { useHashrateHistory } from "./hooks/useHashrateHistory";
import { ResultFeedbackContext, useResultFeedback } from "./hooks/useResultFeedback";
import { useSystemSnapshot } from "./hooks/useSystemSnapshot";
import { MiningSetup, type MiningReadiness, type MiningSessionStatus } from "./components/MiningSetup";
import type { EmberEvent } from "./emberStream.mjs";
import { SystemOverview } from "./components/SystemOverview";
import type { SystemSnapshot } from "./types/system";
import { configurationPresentation, type ConfigurationStatus } from "./operationalWorkspace.mjs";
import { livingCoreState } from "./livingCoreState.mjs";
import "./App.css";
import { useAppearancePreferences, AppearancePreferencesPanel, GeneralPreferencesPanel, DEFAULT_PREFERENCES } from "./components/ApplicationPreferences";
import type { AppearancePreferences } from "./preferences.mjs";
import { useWorkshopProgress, WorkshopProgressContext } from './hooks/useWorkshopProgress';
import { WorkshopAppearanceProvider } from './hooks/useWorkshopAppearance';

import { workspaceDestination, type Section } from "./navigation";
export { workspaceDestination } from "./navigation";
export type { Section } from "./navigation";
import "./D04C.css";
import "./D04D.css";
import "./D04F.css";
import "./D04H.css";
import "./D04I.css";
import "./D04J.css";
import "./T02.css";
import "./T03.css";
import "./VA07.css";

type TestMark = "notRun" | "running" | "passed" | "failed" | "cancelled";
type SettingsView = "general" | "appearance" | "device" | "diagnostics" | "about";
type IntegrationTestStatus = {
  running: boolean;
  currentVariant: string | null;
  engineVerification: TestMark;
  minimalApiTest: TestMark;
  quietProfileApiTest: TestMark;
  cleanup: TestMark;
  details: string[];
  reportAvailable: boolean;
};

const sections: { id: Section; label: string; icon: ReactNode }[] = [
  { id: "home", label: "Home", icon: <EmberIcon kind="workshop" /> },
  { id: "statistics", label: "Statistics", icon: <ChartLineIcon weight="regular" /> },
  { id: "activity", label: "Activity", icon: <TerminalWindowIcon weight="regular" /> },
  { id: "setup", label: "Mining setup", icon: <SlidersHorizontalIcon weight="regular" /> },
  { id: "settings", label: "Settings", icon: <GearSixIcon weight="regular" /> },
];

function App({ reducedMotion: forcedReducedMotion = false, invokeCommand = invoke, initialPerformanceHistory }: { reducedMotion?: boolean; invokeCommand?: typeof invoke; initialPerformanceHistory?: HashrateHistory }) {
  const [section, setSection] = useState<Section>(() => workspaceDestination(window.location.pathname, window.location.hash));
  const { preferences, update: updatePreferences, error: preferencesError, reducedMotion } = useAppearancePreferences(forcedReducedMotion);
  const sidebarCollapsed = preferences.sidebar === "compact";
  const [setupStatus, setSetupStatus] = useState<ConfigurationStatus>("loading");
  const systemSnapshot = useSystemSnapshot(invokeCommand);
  const [setup, setSetup] = useState<MiningReadiness | null>(null);
  const [session, setSession] = useState<MiningSessionStatus | null>(null);
  const [sessionStatusUnavailable, setSessionStatusUnavailable] = useState(false);
  const workshopProgress=useWorkshopProgress(session,sessionStatusUnavailable,invokeCommand!==invoke);
  const history = useHashrateHistory(session, sessionStatusUnavailable, initialPerformanceHistory);
  const sessionRequest = useRef<Promise<void> | null>(null);
  const [miningEvents, setMiningEvents] = useState<EmberEvent[]>([]);
  const [miningEventsUnavailable, setMiningEventsUnavailable] = useState(false);
  const feedback = useResultFeedback(miningEvents, session, sessionStatusUnavailable || miningEventsUnavailable, section);
  const eventsRequest = useRef<Promise<void> | null>(null);
  const diagnosticsMode = preferences.diagnosticsMode;
  const [integrationTest, setIntegrationTest] = useState<IntegrationTestStatus | null>(null);
  const [integrationTestError, setIntegrationTestError] = useState<string | null>(null);
  const [settingsView, setSettingsView] = useState<SettingsView>("general");
  const [toolbarHost, setToolbarHost] = useState<HTMLDivElement | null>(null);

  function navigate(next: Section) {
    window.history.pushState(null, "", `#/${next}`);
    setSection(next);
  }

  useEffect(() => {
    const update = () => setSection(workspaceDestination(window.location.pathname, window.location.hash));
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", update);
    return () => { window.removeEventListener("hashchange", update); window.removeEventListener("popstate", update); };
  }, []);

  useEffect(() => {
    document.querySelector<HTMLElement>(".page-heading h1")?.focus({ preventScroll: true });
    document.querySelector(".workspace")?.scrollTo(0, 0);
  }, [section]);

  function changeDiagnosticsMode(enabled: boolean) {
    updatePreferences({ diagnosticsMode: enabled });
  }

  async function copyDiagnostics() {
    const report = await invokeCommand<string>("copy_diagnostics");
    await navigator.clipboard.writeText(report);
  }

  async function refreshIntegrationTest() {
    try { setIntegrationTest(await invokeCommand<IntegrationTestStatus>("xmrig_integration_test_status")); }
    catch { setIntegrationTest(null); }
  }

  async function startIntegrationTest() {
    setIntegrationTestError(null);
    setIntegrationTest((current) => ({
      running: true,
      currentVariant: "Preparing",
      engineVerification: "running",
      minimalApiTest: "notRun",
      quietProfileApiTest: "notRun",
      cleanup: "notRun",
      details: current?.details ?? [],
      reportAvailable: false,
    }));
    try {
      setIntegrationTest(await invokeCommand<IntegrationTestStatus>("start_xmrig_integration_test"));
    } catch (failure) {
      setIntegrationTestError(typeof failure === "string" ? failure : "The XMRig integration test could not start.");
      await refreshIntegrationTest();
    } finally {
      await refreshSetup();
    }
  }

  async function stopIntegrationTest() {
    setIntegrationTestError(null);
    try {
      setIntegrationTest(await invokeCommand<IntegrationTestStatus>("stop_xmrig_integration_test"));
    } catch (failure) {
      setIntegrationTestError(typeof failure === "string" ? failure : "The integration test is still stopping.");
      await refreshIntegrationTest();
    } finally {
      await refreshSetup();
    }
  }

  async function copyIntegrationReport() {
    try {
      const report = await invokeCommand<string>("copy_xmrig_integration_report");
      await navigator.clipboard.writeText(report);
      setIntegrationTestError(null);
      return true;
    } catch (failure) {
      setIntegrationTestError(typeof failure === "string" ? failure : "The diagnostic report could not be copied.");
      return false;
    }
  }

  function acceptSetup(next: MiningReadiness) {
    setSetup(next);
    setSetupStatus("loaded");
  }

  async function refreshSetup() {
    setSetupStatus("loading");
    try { acceptSetup(await invokeCommand<MiningReadiness>("mining_readiness")); }
    catch { setSetupStatus("unavailable"); setSetup(null); }
  }

  const refreshSession = useCallback(() => {
    if (sessionRequest.current) return sessionRequest.current;
    const pending = invokeCommand<MiningSessionStatus>("mining_status", { diagnosticsMode })
      .then((next) => { setSession(next); setSessionStatusUnavailable(false); })
      .catch(() => setSessionStatusUnavailable(true))
      .finally(() => { sessionRequest.current = null; });
    sessionRequest.current = pending;
    return pending;
  }, [diagnosticsMode, invokeCommand]);

  const refreshMiningEvents = useCallback(() => {
    if (eventsRequest.current) return eventsRequest.current;
    const pending = invokeCommand<EmberEvent[]>("mining_events")
      .then((next) => { setMiningEvents(next); setMiningEventsUnavailable(false); })
      .catch(() => setMiningEventsUnavailable(true))
      .finally(() => { eventsRequest.current = null; });
    eventsRequest.current = pending;
    return pending;
  }, [invokeCommand]);

  useEffect(() => {
    void refreshSetup();
  }, [invokeCommand]);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    const refresh = async () => {
      await refreshSession();
      if (!cancelled) timer = window.setTimeout(() => void refresh(), 1000);
    };
    void refresh();
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [refreshSession]);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    const refresh = async () => {
      await refreshMiningEvents();
      if (!cancelled) timer = window.setTimeout(() => void refresh(), 1200);
    };
    void refresh();
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [refreshMiningEvents]);

  useEffect(() => {
    if (!diagnosticsMode) return;
    void refreshIntegrationTest();
    const timer = window.setInterval(() => { void refreshIntegrationTest(); }, 500);
    return () => window.clearInterval(timer);
  }, [diagnosticsMode]);

  useEffect(() => {
    if (session?.state === "error" || session?.state === "stopped") void refreshSetup();
  }, [session?.state]);

  const current = sections.find((item) => item.id === section)!;
  const status = livingCoreState({ session, readiness: setup, readinessStatus: setupStatus, statusUnavailable: sessionStatusUnavailable });

  return (
    <WorkshopProgressContext.Provider value={workshopProgress}>
    <WorkshopAppearanceProvider>
    <ResultFeedbackContext.Provider value={feedback.pulse}>
    <div data-motion-visible={feedback.visible} data-operation={status.activeWork ? "working" : status.lifecycle} className={`app-shell${sidebarCollapsed ? " is-sidebar-collapsed" : ""}${reducedMotion ? " is-reduced-motion" : ""}${preferences.density === "compact" ? " is-compact-density" : ""}${!preferences.workshopVisible ? " is-workshop-hidden" : ""}`}>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{feedback.pulse ? `${feedback.pulse.destination === "userWallet" ? "Your wallet" : "Developer contribution"}: ${feedback.pulse.accepted ? `${feedback.pulse.accepted} newly observed accepted. ` : ""}${feedback.pulse.rejected ? `${feedback.pulse.rejected} newly observed rejected.` : ""}` : ""}</span>
      <aside className="sidebar">
        <button className="brand-lockup" type="button" onClick={() => navigate("home")} aria-label="Ember home">
          <img className="brand-mark" src="/ember-mark.svg" alt="" />
          <span>ember</span>
        </button>

        <nav id="primary-navigation" className="primary-nav" aria-label="Main navigation">
          {sections.map((item) => (
            <button
              className={`nav-item${section === item.id ? " is-active" : ""}`}
              key={item.id}
              type="button"
              aria-current={section === item.id ? "page" : undefined}
              title={item.label}
              aria-label={item.label}
              onClick={() => navigate(item.id)}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
              {section === item.id && <span className="nav-indicator" aria-hidden="true" />}
            </button>
          ))}
        </nav>

        <footer className="sidebar-footer">
          <div className="sidebar-bottom">
            <ThisDeviceStatus deviceName={systemSnapshot?.deviceName ?? null} cpuPercent={systemSnapshot?.cpu.usagePercent ?? null} miningState={status.lifecycle} statusLabel={status.label} statusUnavailable={sessionStatusUnavailable} compact={sidebarCollapsed} />
          </div>
          <div className="sidebar-controls">
            <button className="sidebar-toggle" type="button" aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!sidebarCollapsed} aria-controls="primary-navigation" onClick={() => { updatePreferences({ sidebar: sidebarCollapsed ? "expanded" : "compact" }); }}>
              <span>{sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}</span>
              {sidebarCollapsed ? <CaretDoubleRightIcon aria-hidden="true" /> : <CaretDoubleLeftIcon aria-hidden="true" />}
            </button>
          </div>
        </footer>
      </aside>

      <a className="skip-link" href="#page-title" onClick={(event) => { event.preventDefault(); document.getElementById("page-title")?.focus(); }}>Skip to content</a>
      <div className="workspace-shell">
      <div className="mining-toolbar-host" ref={setToolbarHost} />
      <main className={`workspace workspace--${section}`}>
        <div className="page-content">
          <header className={`page-heading${section === "home" ? " page-heading--home" : ""}`}><span className="page-kicker" aria-hidden="true">EMBER / {String(sections.findIndex((item) => item.id === section) + 1).padStart(2, "0")}</span><div className="page-title-row"><h1 id="page-title" tabIndex={-1}>{current.label}</h1></div></header>

          <MiningSetup device={systemSnapshot} workshopVisible={preferences.workshopVisible} setupStatus={setupStatus} toolbarHost={toolbarHost} history={history} section={section} navigate={navigate} invokeCommand={invokeCommand} reducedMotion={reducedMotion} setup={setup} onChange={acceptSetup} refresh={refreshSetup} session={session} refreshSession={refreshSession} sessionStatusUnavailable={sessionStatusUnavailable} diagnosticsMode={diagnosticsMode} diagnosticRunning={integrationTest?.running ?? false} copyDiagnostics={copyDiagnostics} events={miningEvents} eventsUnavailable={miningEventsUnavailable} />
          {section === "settings" && <SettingsPage preferences={preferences} updatePreferences={updatePreferences} preferencesError={preferencesError} invokeCommand={invokeCommand} setupStatus={setupStatus} view={settingsView} setView={setSettingsView} systemSnapshot={systemSnapshot} setup={setup} editSetup={() => navigate("setup")} diagnosticsMode={diagnosticsMode} setDiagnosticsMode={changeDiagnosticsMode} miningBusy={session !== null && (session.startupStage !== null || ["starting", "mining", "paused", "stopping"].includes(session.state))} integrationTest={integrationTest} integrationTestError={integrationTestError} startIntegrationTest={() => void startIntegrationTest()} stopIntegrationTest={() => void stopIntegrationTest()} copyIntegrationReport={copyIntegrationReport} />}
        </div>
      </main>
      </div>
    </div>
    </ResultFeedbackContext.Provider>
    </WorkshopAppearanceProvider>
    </WorkshopProgressContext.Provider>
  );
}

function SettingsPage({ preferences, updatePreferences, preferencesError, invokeCommand, setupStatus, view, setView, systemSnapshot, setup, editSetup, diagnosticsMode, setDiagnosticsMode, miningBusy, integrationTest, integrationTestError, startIntegrationTest, stopIntegrationTest, copyIntegrationReport }: { preferences: AppearancePreferences; updatePreferences: (patch: Partial<AppearancePreferences>) => void; preferencesError: string | null; invokeCommand: typeof invoke; setupStatus: ConfigurationStatus; view: SettingsView; setView: (view: SettingsView) => void; systemSnapshot: SystemSnapshot | null; setup: MiningReadiness | null; editSetup: () => void; diagnosticsMode: boolean; setDiagnosticsMode: (enabled: boolean) => void; miningBusy: boolean; integrationTest: IntegrationTestStatus | null; integrationTestError: string | null; startIntegrationTest: () => void; stopIntegrationTest: () => void; copyIntegrationReport: () => Promise<boolean> }) {
  const [reportCopyState, setReportCopyState] = useState<"idle" | "copying" | "copied" | "failed">("idle");
  const configuration = configurationPresentation(setup, miningBusy, setupStatus);
  useEffect(() => { if (integrationTest?.running) setReportCopyState("idle"); }, [integrationTest?.running]);
  return (
    <>
      <nav className="settings-nav" aria-label="Settings views">{(["general", "appearance", "device", "diagnostics", "about"] as const).map((item) => <button key={item} type="button" aria-current={view === item ? "page" : undefined} aria-controls={`settings-view-${item}`} onClick={() => setView(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}</nav>
      <div id="settings-view-general" hidden={view !== "general"}><GeneralPreferencesPanel invokeCommand={invokeCommand} resetAppearance={() => updatePreferences({ ...DEFAULT_PREFERENCES })} resetDisabled={integrationTest?.running ?? false} />{preferencesError && <p role="status">{preferencesError}</p>}</div>
      <div id="settings-view-appearance" hidden={view !== "appearance"}><AppearancePreferencesPanel preferences={preferences} update={updatePreferences} error={preferencesError} /></div>
      <div id="settings-view-device" className="settings-device-layout" hidden={view !== "device"}>
      <section className="settings-section" aria-labelledby="settings-device"><h2 id="settings-device">Device information</h2><SystemOverview snapshot={systemSnapshot} /></section>
      <section className="settings-section" aria-labelledby="settings-application">
        <h2 id="settings-application">Application</h2>
        <SettingRow icon={<WalletIcon />} label="Mining configuration" description={configuration.description} state={configuration.label} />
        <button className="setup-engine-button secondary" type="button" onClick={editSetup}>Open Mining setup →</button>
        <p className="field-help">Ember starts mining only when you choose Start. See General for window and close behaviour.</p>
      </section>
      </div>
      <section id="settings-view-diagnostics" hidden={view !== "diagnostics"} className={`settings-section settings-section--diagnostics${diagnosticsMode ? " is-open" : ""}`} aria-labelledby="settings-diagnostics">
        <h2 id="settings-diagnostics">Advanced / Diagnostics</h2>
        <label className="diagnostics-toggle"><span><strong>Diagnostics mode</strong><small>Show sanitized startup evidence and enable controlled diagnostic tools.</small></span><input type="checkbox" checked={diagnosticsMode} disabled={integrationTest?.running ?? false} onChange={(event) => setDiagnosticsMode(event.currentTarget.checked)} /></label>
        {diagnosticsMode && <div className="integration-test-panel" aria-live="polite">
          <div><strong>XMRig integration test</strong><p>Starts XMRig briefly using a safe test configuration. It does not use your wallet, connect to a mining pool, or mine.</p></div>
          {!integrationTest?.running && <button className="setup-engine-button" type="button" disabled={miningBusy} onClick={startIntegrationTest}>Test XMRig integration</button>}
          {miningBusy && !integrationTest?.running && <p>Stop the active mining session before running this test.</p>}
          {integrationTest?.running && <button className="setup-engine-button stop-mining-button" type="button" onClick={stopIntegrationTest}>Stop test</button>}
          {integrationTest?.running && <p className="integration-test-progress">Running {integrationTest.currentVariant ?? "diagnostic"}…</p>}
          {integrationTest && integrationTest.engineVerification !== "notRun" && <div className="integration-test-result">
            <h3>XMRig integration test</h3>
            <TestResultRow label="Engine verification" mark={integrationTest.engineVerification} />
            <TestResultRow label="Minimal API test" mark={integrationTest.minimalApiTest} />
            <TestResultRow label="Quiet-profile API test" mark={integrationTest.quietProfileApiTest} />
            <TestResultRow label="Cleanup" mark={integrationTest.cleanup} />
            {integrationTest.reportAvailable && <div className="report-copy"><button className="text-action" type="button" disabled={reportCopyState === "copying"} onClick={async () => { setReportCopyState("copying"); setReportCopyState(await copyIntegrationReport() ? "copied" : "failed"); }}>{reportCopyState === "copying" ? "Copying…" : "Copy diagnostic report"}</button><span role="status" className={`copy-feedback copy-feedback--${reportCopyState}`}>{reportCopyState === "copied" ? "Report copied" : reportCopyState === "failed" ? "Copy unavailable" : ""}</span></div>}
            {integrationTest.details.length > 0 && <details><summary>Show sanitized details</summary><ul>{integrationTest.details.map((detail, index) => <li key={`${index}-${detail}`}>{detail}</li>)}</ul></details>}
          </div>}
          {integrationTestError && <p className="field-error" role="alert">{integrationTestError}</p>}
        </div>}
      </section>
      <section id="settings-view-about" hidden={view !== "about"} className="settings-section about-ember"><img src="/ember-mark.svg" alt="" /><div><h2>About Ember</h2><p>A local, supervised Monero mining workspace.</p><p className="field-help">Ember 0.1.0 · XMRig {setup?.engineVersion ?? "not yet checked"} · Memory-only observations</p></div></section>
    </>
  );
}
function TestResultRow({ label, mark }: { label: string; mark: TestMark }) {
  const labels: Record<TestMark, string> = { notRun: "Not run", running: "Running", passed: "Passed", failed: "Failed", cancelled: "Cancelled" };
  return <div className="integration-test-row"><span>{label}</span><strong className={`test-mark-${mark}`}>{labels[mark]}</strong></div>;
}
function SettingRow({ icon, label, description, state }: { icon: ReactNode; label: string; description: string; state: string }) {
  return <div className="setting-row"><span className="setting-icon" aria-hidden="true">{icon}</span><span className="setting-copy"><strong>{label}</strong><span>{description}</span></span><span className="setting-status">{state}</span></div>;
}

export default App;
