import type { SystemSnapshot } from "../types/system";
import type { ConfigurationStatus } from "../operationalWorkspace.mjs";
import { createPortal } from "react-dom";
import { MiningToolbar } from "./MiningToolbar";
import { livingCoreState } from "../livingCoreState.mjs";
import { InstrumentMotif } from "./InstrumentMotif";
import { LightningIcon } from "@phosphor-icons/react/dist/csr/Lightning";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { LeafIcon } from "@phosphor-icons/react/dist/csr/Leaf";
import { ScalesIcon } from "@phosphor-icons/react/dist/csr/Scales";
import { EngineSetup, useEngineProvisioning } from "./EngineSetup";
import type { Section } from "../navigation";
import type { HashrateHistory } from "../hashrateHistory.mjs";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { MiningSessionTelemetry } from "./MiningTelemetry";
import { SessionDiagnostics } from "./SessionDiagnostics";
import { EmberStream } from "./EmberStream";
import type { EmberEvent } from "../emberStream.mjs";

type Profile = "quiet" | "balanced" | "performance";
type Pool = { host: string; port: number; tls: boolean; worker: string | null };
type Check = { id: string; label: string; passed: boolean };

export type MiningReadiness = {
  engine: "notInstalled" | "verifying" | "ready" | "modified" | "unsupported" | "error";
  engineIssue: string | null;
  engineVersion: string;
  walletMasked: string | null;
  developerWallet: string;
  pool: Pool | null;
  profile: Profile | null;
  logicalProcessors: number;
  threads: number | null;
  profileOptions: { profile: Profile; threads: number | null }[];
  revision: number;
  acknowledged: boolean;
  ready: boolean;
  startAllowed: boolean;
  startReason: string;
  checks: Check[];
  storageError: string | null;
};

export type MiningSessionStatus = {
  telemetryScope?: import("../telemetryFoundation.mjs").TelemetryScope | null;
  state: "unavailable" | "notConfigured" | "ready" | "starting" | "mining" | "paused" | "stopping" | "stopped" | "error";
  processId: number | null;
  sessionDurationSeconds: number | null;
  telemetry: {
    engineVersion: string | null;
    uptimeSeconds: number | null;
    paused: boolean | null;
    supportedAlgorithms: string[];
    shortHashrate: number | null;
    mediumHashrate: number | null;
    longHashrate: number | null;
    results: { accepted: number | null; rejected: number | null; total: number | null; currentJobDifficulty: number | null; acceptedDifficultyTotal: number | null } | null;
    poolConnection: { state: "connected" | "disconnected" | "unknown"; endpoint: string | null; uptimeSeconds: number | null; failures: number | null; pingMs: number | null; tlsVersion: string | null; algorithm: string | null; currentJobDifficulty: number | null } | null;
    cpuHugePages: { allocated: number; total: number } | null;
    sampleTimeUnixMs: number | null;
  } | null;
  telemetryFreshness: "unavailable" | "fresh" | "stale";
  error: { kind: string; message: string } | null;
  cleanupError?: string | null;
  diagnostics: { source: "stdout" | "stderr" | "supervisor"; message: string }[];
  captureHealth: { stdoutReaderStarted: boolean; stderrReaderStarted: boolean; sanitizedLinesObserved: number; stdoutEofObserved: boolean; stderrEofObserved: boolean; stdoutReadError: string | null; stderrReadError: string | null } | null;
  startupStage: "checkingEngine" | "preparingSession" | "startingXmrig" | "waitingForMiner" | null;
  startupElapsedMs: number | null;
  startupTimings: { stage: string; elapsedMs: number }[];
  contribution: { active: boolean; developerSlot: boolean; secondsToSwitch: number | null; userActiveSeconds: number; developerActiveSeconds: number; developerWallet: string };
};

type Props = { device?: SystemSnapshot | null; workshopVisible?: boolean; setupStatus?: ConfigurationStatus; toolbarHost?: HTMLElement | null; history?: HashrateHistory; controlsOnly?: boolean; section?: Section; navigate?: (section: Section) => void; invokeCommand?: typeof invoke; reducedMotion?: boolean; setup: MiningReadiness | null; onChange: (setup: MiningReadiness) => void; refresh: () => Promise<void>; session: MiningSessionStatus | null; refreshSession: () => Promise<void>; sessionStatusUnavailable: boolean; diagnosticsMode: boolean; diagnosticRunning: boolean; copyDiagnostics: () => void | Promise<void>; events: EmberEvent[]; eventsUnavailable: boolean };

const engineCopy: Record<MiningReadiness["engine"], string> = {
  notInstalled: "Not installed",
  verifying: "Checking",
  ready: "Verified",
  modified: "Needs attention",
  unsupported: "Unavailable on this device",
  error: "Could not check",
};

export function MiningSetup({ device = null, workshopVisible = true, setupStatus, toolbarHost, history, controlsOnly = false, section = "home", navigate = () => {}, invokeCommand = invoke, reducedMotion = false, setup, onChange, refresh, session, refreshSession, sessionStatusUnavailable, diagnosticsMode, diagnosticRunning, copyDiagnostics, events, eventsUnavailable }: Props) {
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingWallet, setEditingWallet] = useState(false);
  const [address, setAddress] = useState("");
  const [editingPool, setEditingPool] = useState(false);
  const [editingPower, setEditingPower] = useState(false);
  const [host, setHost] = useState("");
  const [port, setPort] = useState("");
  const [tls, setTls] = useState(true);
  const [worker, setWorker] = useState("");
  const [selectedStep, setSelectedStep] = useState<"engine" | "wallet" | "pool" | "power" | "review" | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const setupElement = useRef<HTMLDivElement>(null);
  const provisioning = useEngineProvisioning(invokeCommand, refresh);
  const working = busy || provisioning.running;
  async function installEngine() {
    // Keep successful installation visible until the user chooses Continue.
    setSelectedStep("engine");
    await provisioning.install();
  }

  useEffect(() => {
    if (section !== "setup" || !error) return;
    const target = setupElement.current?.querySelector<HTMLElement>(error === "wallet" ? "#wallet-address" : error === "pool" ? "#pool-address" : ".setup-error-banner");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }, [error, section]);

  async function startMining() {
    setStarting(true);
    setError(null);
    try {
      const next = await invokeCommand<MiningReadiness>("start_mining");
      onChange(next);
      await refreshSession();
    } catch (failure) {
      const startError = typeof failure === "string" ? failure : "Ember could not start a controlled mining session.";
      await refresh();
      await refreshSession();
      setError(startError.includes("stopped at your request") ? null : startError);
    } finally {
      setStarting(false);
    }
  }

  async function stopMining() {
    setStopping(true);
    setError(null);
    try {
      onChange(await invokeCommand<MiningReadiness>("stop_mining"));
      await refreshSession();
    } catch (failure) {
      setError(typeof failure === "string" ? failure : "Ember could not stop the owned mining process.");
      await refreshSession();
    } finally {
      setStopping(false);
    }
  }

  async function update(kind: string, value?: unknown) {
    if (working) return;
    setBusy(true);
    setError(null);
    try {
      const next = await invokeCommand<MiningReadiness>("update_mining_setup", { change: { kind, value } });
      onChange(next);
      setReviewed(false);
      setSelectedStep(null);
      if (kind === "wallet") { setSelectedStep(next.walletMasked ? "pool" : "wallet"); setAddress(""); setEditingWallet(false); }
      if (kind === "pool") { setSelectedStep(next.pool ? "power" : "pool"); setEditingPool(false); }
      if (kind === "profile") { setEditingPower(false); setSelectedStep("review"); }
      if (kind === "acknowledge") setSelectedStep("review");
    } catch (failure) {
      setError(classifyError(kind, failure));
    } finally {
      setBusy(false);
    }
  }

  const active = session !== null && (session.startupStage !== null || ["starting", "mining", "paused", "stopping"].includes(session.state) || (session.state === "error" && session.processId !== null));
  const home = section === "home" && !controlsOnly;
  const statistics = section === "statistics" && !controlsOnly;
  const canStart = !active && !starting && setup?.ready && session && !session.cleanupError && !sessionStatusUnavailable && ["ready", "notConfigured", "stopped", "error"].includes(session.state);
  const cleanupWarning = session?.cleanupError ? <p className="field-error" role="alert">{sessionStatusUnavailable ? "Last reported: " : ""}{session.cleanupError} <button className="text-action" disabled={active || starting || stopping || sessionStatusUnavailable} onClick={() => void stopMining()}>Retry cleanup</button></p> : null;
  const toolbar = toolbarHost ? createPortal(<><MiningToolbar setupStatus={setupStatus} session={session} setup={setup} unavailable={sessionStatusUnavailable} active={active} starting={starting} stopping={stopping}
    startDisabled={!canStart || !setup?.startAllowed || working || stopping || diagnosticRunning} onStart={() => void startMining()} onStop={() => void stopMining()} onSetup={() => navigate("setup")} diagnosticsMode={diagnosticsMode} copyDiagnostics={copyDiagnostics} />{cleanupWarning}</>, toolbarHost) : null;
  const workspace = (content: React.ReactNode) => <>{toolbar}<section className={`unified-workspace destination-${section}`} aria-label={`${section} mining workspace`}>
    {!toolbarHost && cleanupWarning}
    {(home || statistics || !toolbarHost) && <MiningSessionTelemetry device={device} workshopVisible={workshopVisible} setupStatus={setupStatus} shellControls={!!toolbarHost} history={history} reducedMotion={reducedMotion} session={session} setup={setup} statusUnavailable={sessionStatusUnavailable}
      controlsOnly={!home && !statistics} statisticsOnly={statistics} homeOnly={home} onSetup={() => navigate("setup")}
      onStop={active ? () => void stopMining() : undefined} stopping={stopping}
      onStart={home && !active && setup?.ready && session && !sessionStatusUnavailable && ["ready", "notConfigured", "stopped", "error"].includes(session.state) ? () => void startMining() : undefined}
      startDisabled={!!session?.cleanupError || !setup?.startAllowed || working || starting || stopping || diagnosticRunning} starting={starting} />}
    <div className="workspace-notices">
    {home && session?.error && <p className="workspace-session-error" role="alert">{sessionStatusUnavailable ? "Last reported error: " : ""}{session.error.message}</p>}
    {section !== "setup" && error && !["wallet", "pool", "review", "storage", "setup"].includes(error) && <p className="field-error" role="alert">{error}</p>}
    {session?.error && !home && !statistics && <p className="workspace-session-error" role="alert">{sessionStatusUnavailable ? "Last reported error: " : ""}{session.error.message}</p>}
    {(livingCoreState({ session, statusUnavailable: sessionStatusUnavailable }).lifecycle === "unavailable") && <section className="workspace-recovery" role="status"><p>Session status {sessionStatusUnavailable ? "unavailable" : "not yet confirmed"}. Check before starting.</p><button className="setup-engine-button secondary" onClick={() => void refreshSession()}>Check session status</button></section>}
    {home && !setup && <section className="setup-panel"><h2>{setupStatus === "unavailable" ? "Configuration unavailable" : "Checking your setup"}</h2><button className="setup-engine-button secondary" onClick={refresh}>Check setup again</button></section>}
    {home && setup && (setup.storageError || setup.engineIssue && setup.engine !== "notInstalled" && provisioning.progress?.state !== "error") && <p className="setup-problem" role="alert">{setup.storageError ?? setup.engineIssue} <button className="text-action" onClick={() => navigate("setup")}>Open Mining setup →</button></p>}
    {home && provisioning.progress?.state === "error" && <p className="setup-problem" role="alert">{provisioning.progress.detail?.message}<button className="text-action" onClick={() => { setSelectedStep("engine"); navigate("setup"); }}>Recover engine setup →</button></p>}
    {!toolbarHost && (home || section === "activity") && (session?.state === "starting" || session?.error || diagnosticsMode) && session && <SessionDiagnostics session={session} diagnosticsMode={diagnosticsMode} copyDiagnostics={copyDiagnostics} />}
    {home && diagnosticRunning && <p className="workspace-recovery">Finish or stop the XMRig integration test in Settings before mining.</p>}
    {home && setup?.ready && !setup.startAllowed && !active && <p className="ready-note" role="status">{setup.startReason}</p>}
    </div>
    {section === "setup" && content}
    <div className={home ? "home-journal" : "full-journal"} hidden={!(section === "activity" || home)}>
      <EmberStream visible={section === "activity" || home} compact={home} operational={home} events={events} unavailable={eventsUnavailable} mining={session?.state === "mining" && !sessionStatusUnavailable} />
    </div>
  </section></>;
  if (controlsOnly) return active ? <div className="settings-mining-controls"><MiningSessionTelemetry controlsOnly session={session} setup={setup} statusUnavailable={sessionStatusUnavailable} onStop={() => void stopMining()} stopping={stopping} />{error && <p className="field-error" role="alert">{error}</p>}</div> : null;
  if (section !== "setup") return workspace(null);
  if (!setup) return workspace(<section className="setup-panel"><h2>{setupStatus === "unavailable" ? "Configuration unavailable" : "Checking your setup"}</h2><button className="setup-engine-button" onClick={refresh}>Check setup again</button></section>);
  if (active || starting || stopping || livingCoreState({ session, statusUnavailable: sessionStatusUnavailable }).lifecycle === "unavailable") return workspace(<section className="setup-locked"><h2>Setup is protected</h2><p>{active ? "Stop mining before changing your wallet, pool or power profile." : "Confirm session status before changing configuration."} Your unfinished inputs are kept while you navigate.</p><button className="text-action" onClick={() => navigate("home")}>Back to Home →</button></section>);

  const stepComplete = {
    engine: setup.engine === "ready",
    wallet: Boolean(setup.walletMasked),
    pool: setup.pool !== null,
    power: setup.profile !== null && setup.threads !== null,
    review: setup.acknowledged,
  };
  const currentStep = !stepComplete.engine ? "engine" : !stepComplete.wallet ? "wallet" : !stepComplete.pool ? "pool" : !stepComplete.power ? "power" : !stepComplete.review ? "review" : null;
  const visibleStep = selectedStep ?? currentStep ?? "review";
  const stepStatus = (step: keyof typeof stepComplete) => stepComplete[step] ? "complete" : visibleStep === step ? "current" : "upcoming";

  const checksExceptConsent = setup.checks.filter((check) => check.id !== "consent");
  const completeExceptConsent = checksExceptConsent.every((check) => check.passed);
  const showWalletForm = editingWallet || !setup.walletMasked;
  const showPoolForm = editingPool || !setup.pool;

  return workspace(<div className="mining-setup" ref={setupElement}>
    {error && !["wallet", "pool", "review", "storage"].includes(error) && <p className="setup-error-banner" tabIndex={-1} role="alert">{error === "setup" ? "Ember couldn’t save that change. Check your setup and try again." : error}</p>}
    {(setup.storageError || error === "storage") && <section className="setup-problem" role="alert"><div><h3>Saved setup needs attention</h3><p>Ember couldn’t read or save your local mining setup. Check storage and permissions, then retry. Reset only if you want to discard saved settings.</p></div><button className="setup-engine-button secondary" disabled={working} onClick={() => void refresh()}>Check setup again</button><button className="text-action" disabled={working} onClick={() => update("reset")}>Reset setup</button></section>}

    {diagnosticRunning && <p className="ready-note">Finish or stop the XMRig integration test before mining.</p>}
    {!toolbarHost && session?.state === "error" && <><SessionDiagnostics session={session} diagnosticsMode={diagnosticsMode} copyDiagnostics={copyDiagnostics} /></>}
    <div className="workspace-setup" aria-busy={working}>
      <nav className="setup-step-nav" aria-label="Setup steps">{steps.map((step, index) => <button key={step} type="button" aria-label={`${index + 1}. ${capitalize(step)}${stepComplete[step] ? " · Complete" : ""}`} aria-current={visibleStep === step ? "step" : undefined} aria-pressed={visibleStep === step} data-complete={stepComplete[step]} disabled={working} onClick={() => { setSelectedStep(step); setError(null); }}><span className="setup-step-symbol" aria-hidden="true"><InstrumentMotif kind={step} />{stepComplete[step] && <i className="step-completion" />}</span><span>{capitalize(step)}</span><small aria-hidden="true">{String(index + 1).padStart(2, "0")}</small></button>)}</nav>
    <SetupStageContent stage={visibleStep}>
    <section className={`setup-step setup-step--${stepStatus("engine")}`} aria-labelledby="step-engine" hidden={visibleStep !== "engine"}>
      <StepHeading title="Prepare your mining engine" id="step-engine" />
      <EngineSetup setup={setup} provisioning={{ ...provisioning, install: installEngine }} blocked={busy || diagnosticRunning} />
    </section>
    <section className={`setup-step setup-wallet setup-step--${stepStatus("wallet")}${stepComplete.wallet ? " setup-step--saved" : ""}`} aria-labelledby="step-wallet" hidden={visibleStep !== "wallet"}>
      <StepHeading title="Your receiving address" id="step-wallet" />
      <aside className="stage-instrument wallet-instrument"><InstrumentMotif kind="wallet" diagram /><div><span>MONERO / XMR</span><strong>Public address only</strong><p id="wallet-safety">Never enter a recovery phrase, private key or wallet password.</p>{stepComplete.wallet && <span className="instrument-tag is-complete">Saved & validated</span>}</div></aside>
      {showWalletForm ? <div className="step-body">
        <form id="wallet-form" onSubmit={(event) => { event.preventDefault(); void update("wallet", address.trim()); }}>
          <label className="setup-label" htmlFor="wallet-address">Public Monero address</label>
          <textarea id="wallet-address" className="setup-input wallet-input" rows={3} value={address} onChange={(event) => setAddress(event.target.value.trim())} maxLength={106} placeholder="Paste your public Monero receiving address" autoComplete="off" autoCapitalize="none" spellCheck={false} required aria-invalid={error === "wallet"} aria-describedby={`wallet-help wallet-safety${error === "wallet" ? " wallet-error" : ""}`} />
          <div className="address-caption"><span>Validated when saved</span><span>{address.length} characters</span></div>
          {error === "wallet" && <p id="wallet-error" className="field-error" role="alert">Enter a valid Monero receiving address.</p>}
          <p id="wallet-help" className="field-help">In your wallet, choose Receive → Copy address.</p>
          {editingWallet && <button className="text-action" type="button" disabled={working} onClick={() => { setAddress(""); setEditingWallet(false); setError(null); }}>Cancel change</button>}
        </form>
      </div> : <div className="step-body step-summary"><div><strong>Wallet configured</strong><span>{setup.walletMasked}</span></div><button className="text-action" disabled={busy} onClick={() => { setEditingWallet(true); setError(null); }}>Change</button><button className="text-action remove-action" disabled={busy} onClick={() => update("wallet", null)}>Remove</button></div>}
    </section>

    <section className={`setup-step setup-pool setup-step--${stepStatus("pool")}${stepComplete.pool ? " setup-step--saved" : ""}`} aria-labelledby="step-pool" hidden={visibleStep !== "pool"}>
      <StepHeading title="Your pool connection" id="step-pool" />
      <div className="setup-connection" role="img" aria-label={`This PC to your pool. ${(setup.pool && !editingPool ? setup.pool.tls : tls) ? "TLS selected" : "TLS not selected"}. Setup does not connect to the pool.`}><span><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M4 5h24v17H4zM11 28h10M16 22v6" /></svg>This PC</span><div className="setup-connection-link"><span>{(setup.pool && !editingPool ? setup.pool.tls : tls) ? "TLS" : "Unencrypted"}</span><i /><small>Not connected</small></div><span><InstrumentMotif kind="pool" />Your pool</span></div>
      <div className="step-body">
        <p className="step-description">Choose a mining pool. Setup saves your endpoint without connecting.</p>
        {setup.pool && !editingPool ? <div className="step-summary pool-summary"><div><strong>{setup.pool.host}:{setup.pool.port}</strong><span>{setup.pool.tls ? "Secure connection · TLS" : "Unencrypted connection"}{setup.pool.worker ? ` · Worker ${setup.pool.worker}` : ""}</span></div><button className="text-action" disabled={working} onClick={() => { setHost(setup.pool!.host); setPort(String(setup.pool!.port)); setTls(setup.pool!.tls); setWorker(setup.pool!.worker ?? ""); setEditingPool(true); setError(null); }}>Edit</button><button className="text-action remove-action" disabled={working} onClick={() => update("pool", null)}>Remove</button></div> : showPoolForm && <form id="pool-form" onSubmit={(event) => { event.preventDefault(); void update("pool", { host, port: Number(port), tls, worker: worker || null }); }}>
          <label className="setup-label" htmlFor="pool-address">Pool address</label>
          <input id="pool-address" className="setup-input" value={host} onChange={(event) => setHost(event.target.value)} maxLength={253} placeholder="pool.example.com" autoComplete="off" required aria-invalid={error === "pool"} aria-describedby={`pool-help${error === "pool" ? " pool-error" : ""}`} />
          {error === "pool" && <p id="pool-error" className="field-error" role="alert">Check the pool address, port and optional worker name.</p>}
          <p className="field-help" id="pool-help">Use your pool’s published host and port. With TLS, use its TLS port. Saving does not test connectivity.</p>
          <div className="pool-fields"><label className="setup-label" htmlFor="pool-port">Port<input id="pool-port" className="setup-input" type="number" min={1} max={65535} value={port} onChange={(event) => setPort(event.target.value)} required aria-invalid={error === "pool"} aria-describedby={`pool-help${error === "pool" ? " pool-error" : ""}`} /></label>
            <label className="setup-label worker-label" htmlFor="pool-worker">Worker name <span>Optional</span><input id="pool-worker" className="setup-input" value={worker} onChange={(event) => setWorker(event.target.value)} maxLength={64} autoComplete="off" /></label></div>
          <label className="tls-option"><input type="checkbox" checked={tls} onChange={(event) => setTls(event.target.checked)} /><span><strong>Secure connection (TLS)</strong><small>Encrypts the connection to your pool when supported.</small></span></label>
          {editingPool && <button type="button" className="text-action" disabled={working} onClick={() => { setEditingPool(false); setError(null); }}>Cancel change</button>}
        </form>}
      </div>
    </section>

    <section className={`setup-step setup-step--${stepStatus("power")}${stepComplete.power ? " setup-step--saved" : ""}`} aria-labelledby="step-power" hidden={visibleStep !== "power"}>
      <StepHeading title="Choose your CPU allocation" id="step-power" />
      <div className="stage-instrument power-instrument"><CpuAllocation threads={setup.threads} total={setup.logicalProcessors} /><div><span>AVAILABLE ON THIS DEVICE</span><strong>{setup.logicalProcessors} <small>CPU threads</small></strong></div><span className="instrument-tag">{setup.profile ? `${capitalize(setup.profile)} selected` : "Choose a profile"}</span></div>
      <div className="step-body">{setup.profile && setup.threads !== null && !editingPower ? <div className="step-summary"><div><strong>{capitalize(setup.profile)} · {setup.threads} of {setup.logicalProcessors} threads configured</strong><span>Actual CPU use and performance vary.</span></div><button className="text-action" disabled={busy} onClick={() => setEditingPower(true)}>Edit</button></div> : <><p className="step-description">Choose how many of your {setup.logicalProcessors} CPU threads Ember may use while mining.</p>
        <div className="profile-options">{setup.profileOptions.map(({ profile, threads }) => <button key={profile} className={`profile-option${setup.profile === profile ? " selected" : ""}`} aria-pressed={setup.profile === profile} disabled={working || threads === null} onClick={() => update("profile", profile)}><span className="profile-title">{profile === "quiet" ? <LeafIcon aria-hidden="true" /> : profile === "balanced" ? <ScalesIcon aria-hidden="true" /> : <LightningIcon aria-hidden="true" />}<strong>{profile[0].toUpperCase() + profile.slice(1)}</strong>{setup.profile === profile && <CheckCircleIcon aria-label="Selected" />}</span><span>{profileDescription(profile)}</span><span className="profile-allocation" aria-hidden="true"><i style={{ width: `${threads === null ? 0 : threads / setup.logicalProcessors * 100}%` }} /></span><small>{threads === null ? "Unavailable" : `${threads} of ${setup.logicalProcessors} CPU threads`}</small></button>)}</div>
        <p className="field-help">Configured threads, not measured CPU use. Performance varies. Selecting a profile saves it and continues.</p></>}</div>
    </section>

    <section className={`setup-step review-step setup-step--${stepStatus("review")}`} aria-labelledby="step-review" hidden={visibleStep !== "review"}>
      <StepHeading title={setup.ready ? "Your setup is ready" : "Review & consent"} id="step-review" />
      <div className="step-body review-layout">{setup.ready && <p className="setup-ready-message" role="status"><CheckCircleIcon aria-hidden="true" />Choices saved. Finish setup to return Home; mining starts only when you choose Start.</p>}
        <dl className="review-summary">
          <div data-complete={stepComplete.engine}><dt><InstrumentMotif kind="engine" />Engine readiness</dt><dd>XMRig {setup.engineVersion} · {engineCopy[setup.engine]}</dd></div>
          <div data-complete={stepComplete.wallet}><dt><InstrumentMotif kind="wallet" />Wallet</dt><dd>{setup.walletMasked ?? "Wallet not set"}</dd></div>
          <div data-complete={stepComplete.pool}><dt><InstrumentMotif kind="pool" />Pool</dt><dd>{setup.pool ? `${setup.pool.host}:${setup.pool.port} · ${setup.pool.tls ? "TLS" : "Unencrypted"}` : "Pool not set"}<small>{setup.pool ? "Settings validated locally; connection untested." : "Choose an endpoint in Pool."}</small></dd></div>
          <div data-complete={stepComplete.power}><dt><InstrumentMotif kind="power" />Power profile</dt><dd>{stepComplete.power ? `${capitalize(setup.profile!)} · ${setup.threads} of ${setup.logicalProcessors} CPU threads` : "Power not set"}<small>{stepComplete.power ? "Configured allocation; actual CPU utilisation varies." : "Choose an allocation in Power."}</small></dd></div>
        </dl>
        <section className="review-contribution" aria-labelledby="contribution-title"><h3 id="contribution-title">Contribution & upstream donation</h3>
          <p>Ember’s 5% developer fee: 19 active mining minutes for your wallet, then 1 for this build’s fixed developer wallet.</p>
          <div className="contribution-time" role="img" aria-label="19 of every 20 active mining minutes use your wallet; 1 uses the developer wallet.">{Array.from({ length: 20 }, (_, i) => <span key={i} className={i === 19 ? "developer-minute" : ""} />)}</div>
          <div className="contribution-key"><span>19 / Your wallet</span><span>1 / Developer wallet</span></div>
          <p>This is mining time, not a guaranteed reward share: pool variance and reconnects can change your actual share. Switching restarts XMRig and reduces productive time. Accounting carries across starts until Ember closes, without lifetime history.</p>
          <p className="developer-wallet"><strong>Developer wallet</strong><code>{setup.developerWallet}</code></p>
          <p>XMRig has a separate 1% upstream donation. Ember verifies the official pinned release before using it.</p>
        </section>
        <section className="review-consent" aria-labelledby="consent-title"><h3 id="consent-title">Consent & final readiness</h3>
          <ul className="review-points"><li>Mining uses CPU and electricity. Your device may feel slower, and rewards are not guaranteed.</li><li>Windows or other security software may inspect or block mining software. Ember does not change those settings; review any security notification yourself.</li><li>Ember won’t start mining automatically when the app opens. You can stop or quit Ember at any time.</li></ul>
          {setup.acknowledged ? <div className="consent-saved"><span role="status">Reviewed for these settings</span><button className="text-action" disabled={working} onClick={() => update("revoke")}>Withdraw review</button></div> : <><label className="review-checkbox"><input type="checkbox" checked={reviewed} disabled={working || !completeExceptConsent} onChange={(event) => setReviewed(event.target.checked)} /><span>I understand and have reviewed these choices.</span></label>{error === "review" && <p className="field-error" role="alert">Complete the setup and review your current choices before confirming.</p>}{!completeExceptConsent && <p className="field-help">Complete the steps above before confirming.</p>}</>}
        </section>
      </div>
    </section>

    <details className="setup-details"><summary>Setup details</summary><div className="setup-details-body">
      <div className="detail-engine"><span>Mining engine</span><strong>XMRig {setup.engineVersion} · {engineCopy[setup.engine]}</strong><button className="text-action" disabled={working} onClick={() => setSelectedStep("engine")}>View engine status</button></div>
      {setup.engine === "ready" && <p className="field-help">Ember checked the installed engine. <a href="https://github.com/xmrig/xmrig" target="_blank" rel="noreferrer">XMRig source and license</a>.</p>}
      {setup.storageError && <p className="field-error" role="alert">Ember couldn’t read your local mining setup. Reset saved settings above to start again.</p>}
      <ul className="readiness-checks">{setup.checks.map((check) => <li key={check.id}><span className={check.passed ? "check-pass" : "check-pending"}>{check.passed ? "Complete" : "Needs attention"}</span>{detailLabel(check)}</li>)}</ul>
      <p className="field-help">Pool settings are saved locally. Ember has not connected to the pool.</p>
    </div></details>
    </SetupStageContent>
    <footer className="setup-stage-actions" aria-label="Setup actions"><button className="setup-engine-button secondary" disabled={working || visibleStep === "engine"} onClick={() => { setSelectedStep(steps[Math.max(0, steps.indexOf(visibleStep) - 1)]); setError(null); }}>Previous</button><span>Step {steps.indexOf(visibleStep) + 1} of 5</span>
      {visibleStep === "wallet" && showWalletForm ? <button className="setup-engine-button" form="wallet-form" type="submit" disabled={working || !address.trim()}>{busy ? "Saving wallet…" : "Save wallet & continue →"}</button>
      : visibleStep === "pool" && showPoolForm ? <button className="setup-engine-button" form="pool-form" type="submit" disabled={working || !host.trim() || !port}>{busy ? "Saving pool…" : "Save pool & continue →"}</button>
      : visibleStep === "review" ? setup.ready ? <button className="setup-engine-button" disabled={working} onClick={() => navigate("home")}>Finish setup →</button> : <button className="setup-engine-button" disabled={working || !completeExceptConsent || !reviewed || setup.acknowledged} onClick={() => update("acknowledge", { revision: setup.revision, risks: true, selections: true, donations: true })}>{busy ? "Confirming review…" : "Confirm review"}</button>
      : <button className="setup-engine-button" disabled={working || !stepComplete[visibleStep] || (visibleStep === "power" && editingPower)} onClick={() => setSelectedStep(steps[steps.indexOf(visibleStep) + 1])}>Continue →</button>}
    {(!stepComplete[visibleStep] && !["wallet", "pool", "review"].includes(visibleStep) || visibleStep === "review" && !setup.ready) && <p className="setup-action-hint" role="status">{working ? provisioning.running ? "Waiting for verified installation…" : "Saving your choices…" : visibleStep === "engine" ? "Verify the engine to continue. You can visit other stages above." : visibleStep === "power" ? "Choose a profile to continue." : !completeExceptConsent ? "Complete the required checks in Setup details before confirming." : "Check the review acknowledgement to enable confirmation."}</p>}
    </footer>
    </div>
  </div>);
}

const steps = ["engine", "wallet", "pool", "power", "review"] as const;

function StepHeading({ title, id }: { title: string; id: string }) {
  return <div className="setup-step-heading"><InstrumentMotif kind={id.replace("step-", "") as typeof steps[number]} /><h2 id={id} tabIndex={-1}>{title}</h2></div>;
}

function CpuAllocation({ threads, total }: { threads: number | null; total: number }) {
  return <svg className="allocation-chip" viewBox="0 0 56 56" aria-hidden="true"><rect x="8" y="8" width="40" height="40" rx="8" />{Array.from({ length: 16 }, (_, i) => <rect key={i} x={15 + i % 4 * 7} y={15 + Math.floor(i / 4) * 7} width="5" height="5" className={threads !== null && total > 0 && i / 16 < threads / total ? "is-allocated" : undefined} />)}</svg>;
}

function SetupStageContent({ stage, children }: { stage: typeof steps[number]; children: ReactNode }) {
  const contentRoot = useRef<HTMLDivElement>(null);
  const previousStage = useRef(stage);
  useLayoutEffect(() => {
    const content = contentRoot.current;
    if (!content) return;
    // The workspace is the only setup scroll owner; drafts stay in the parent.
    content.querySelectorAll<HTMLDetailsElement>("details").forEach((details) => { details.open = false; });
    // Destination entry belongs to App's page-heading focus; stage changes
    // belong to this content, including under React StrictMode remount checks.
    if (previousStage.current !== stage) {
      const heading = content.querySelector<HTMLElement>(".setup-step:not([hidden]) h2");
      heading?.focus({ preventScroll: true });
      content.closest<HTMLElement>(".workspace")?.scrollTo(0, 0);
    }
    previousStage.current = stage;
  }, [stage]);
  return <div className="setup-stage-content" ref={contentRoot}>{children}</div>;
}

function classifyError(kind: string, failure: unknown) {
  const message = typeof failure === "string" ? failure : "";
  if (message.includes("Local setup") || message.toLowerCase().includes("storage")) return "storage";
  if (kind === "wallet" && message.includes("public receiving address")) return "wallet";
  if (kind === "pool" && (message.includes("host or IP") || message.includes("Worker name") || message.includes("Pool endpoint"))) return "pool";
  if (kind === "acknowledge") return "review";
  return message || "setup";
}

function profileDescription(profile: Profile) {
  if (profile === "quiet") return "Fewer mining threads";
  if (profile === "balanced") return "A balanced thread allocation";
  return "All available mining threads";
}

function detailLabel(check: Check) {
  const labels: Record<string, string> = {
    engine: "Mining engine verified",
    wallet: "Public wallet address validated",
    pool: "Pool settings valid (connection untested)",
    profile: "Power profile selected",
    runtime: "Candidate configuration validated locally",
    consent: "Review acknowledged for current settings",
    process: "No Ember mining process running",
    platform: "Device platform and CPU count supported",
    storage: "Local setup storage available",
  };
  return labels[check.id] ?? check.label;
}

function capitalize(value: string) { return value[0].toUpperCase() + value.slice(1); }
