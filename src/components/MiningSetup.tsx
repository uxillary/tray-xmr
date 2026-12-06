import { livingCoreState } from "../livingCoreState.mjs";
import { WalletIcon } from "@phosphor-icons/react/dist/csr/Wallet";
import { PlugsConnectedIcon } from "@phosphor-icons/react/dist/csr/PlugsConnected";
import { LightningIcon } from "@phosphor-icons/react/dist/csr/Lightning";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { ShieldCheckIcon } from "@phosphor-icons/react/dist/csr/ShieldCheck";
import { LeafIcon } from "@phosphor-icons/react/dist/csr/Leaf";
import { ScalesIcon } from "@phosphor-icons/react/dist/csr/Scales";
import { EngineSetup, useEngineProvisioning } from "./EngineSetup";
import type { Section } from "../navigation";
import type { HashrateHistory } from "../hashrateHistory.mjs";
import { useEffect, useRef, useState } from "react";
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
  diagnostics: { source: "stdout" | "stderr" | "supervisor"; message: string }[];
  captureHealth: { stdoutReaderStarted: boolean; stderrReaderStarted: boolean; sanitizedLinesObserved: number; stdoutEofObserved: boolean; stderrEofObserved: boolean; stdoutReadError: string | null; stderrReadError: string | null } | null;
  startupStage: "checkingEngine" | "preparingSession" | "startingXmrig" | "waitingForMiner" | null;
  startupElapsedMs: number | null;
  startupTimings: { stage: string; elapsedMs: number }[];
  contribution: { active: boolean; developerSlot: boolean; secondsToSwitch: number | null; userActiveSeconds: number; developerActiveSeconds: number; developerWallet: string };
};

type Props = { history?: HashrateHistory; controlsOnly?: boolean; section?: Section; navigate?: (section: Section) => void; invokeCommand?: typeof invoke; reducedMotion?: boolean; setup: MiningReadiness | null; onChange: (setup: MiningReadiness) => void; refresh: () => Promise<void>; session: MiningSessionStatus | null; refreshSession: () => Promise<void>; sessionStatusUnavailable: boolean; diagnosticsMode: boolean; diagnosticRunning: boolean; copyDiagnostics: () => void | Promise<void>; events: EmberEvent[]; eventsUnavailable: boolean };

const engineCopy: Record<MiningReadiness["engine"], string> = {
  notInstalled: "Not installed",
  verifying: "Checking",
  ready: "Verified",
  modified: "Needs attention",
  unsupported: "Unavailable on this device",
  error: "Could not check",
};

export function MiningSetup({ history, controlsOnly = false, section = "home", navigate = () => {}, invokeCommand = invoke, reducedMotion = false, setup, onChange, refresh, session, refreshSession, sessionStatusUnavailable, diagnosticsMode, diagnosticRunning, copyDiagnostics, events, eventsUnavailable }: Props) {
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
    if (section === "setup") {
      const heading = setupElement.current?.querySelector<HTMLElement>(".setup-step:not([hidden]) h2");
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: "nearest" });
    }
  }, [section, selectedStep, setup?.walletMasked, setup?.pool, setup?.profile, setup?.acknowledged]);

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
  const workspace = (content: React.ReactNode) => <section className={`unified-workspace destination-${section}`} aria-label={`${section} mining workspace`}>
    <MiningSessionTelemetry history={history} reducedMotion={reducedMotion} session={session} setup={setup} statusUnavailable={sessionStatusUnavailable}
      controlsOnly={!home && !statistics} statisticsOnly={statistics} homeOnly={home} onSetup={() => navigate("setup")}
      onStop={active ? () => void stopMining() : undefined} stopping={stopping}
      onStart={home && !active && setup?.ready && session && !sessionStatusUnavailable && ["ready", "notConfigured", "stopped", "error"].includes(session.state) ? () => void startMining() : undefined}
      startDisabled={!setup?.startAllowed || working || starting || stopping || diagnosticRunning} starting={starting} />
    {section !== "setup" && error && !["wallet", "pool", "review", "storage", "setup"].includes(error) && <p className="field-error" role="alert">{error}</p>}
    {session?.error && !home && !statistics && <p className="workspace-session-error" role="alert">{sessionStatusUnavailable ? "Last reported error: " : ""}{session.error.message}</p>}
    {home && setup && !setup.ready && <div className="welcome-next"><span>01 / Engine</span><span>02 / Wallet</span><span>03 / Pool</span><span>04 / Power</span><span>05 / Review</span></div>}
    {home && setup?.ready && <div className="home-configuration"><span><strong>{capitalize(setup.profile ?? "quiet")}</strong> · {setup.threads} CPU threads · {setup.pool?.host}</span><button className="text-action" onClick={() => navigate("setup")}>Review setup →</button></div>}
    {(livingCoreState({ session, statusUnavailable: sessionStatusUnavailable }).lifecycle === "unavailable") && <section className="workspace-recovery" role="status"><p>Session status {sessionStatusUnavailable ? "unavailable" : "not yet confirmed"}. Check before starting.</p><button className="setup-engine-button secondary" onClick={() => void refreshSession()}>Check session status</button></section>}
    {home && !setup && <section className="setup-panel"><h2>Checking your setup</h2><button className="setup-engine-button secondary" onClick={refresh}>Check setup again</button></section>}
    {home && setup && (setup.storageError || setup.engineIssue && provisioning.progress?.state !== "error") && <p className="setup-problem" role={setup.storageError || setup.engine !== "notInstalled" ? "alert" : "status"}>{setup.storageError ?? setup.engineIssue} <button className="text-action" onClick={() => navigate("setup")}>Open Mining setup →</button></p>}
    {home && provisioning.progress?.state === "error" && <p className="setup-problem" role="alert">{provisioning.progress.detail?.message}<button className="text-action" onClick={() => { setSelectedStep("engine"); navigate("setup"); }}>Recover engine setup →</button></p>}
    {(home || section === "activity") && (session?.state === "starting" || session?.error || diagnosticsMode) && session && <SessionDiagnostics session={session} diagnosticsMode={diagnosticsMode} copyDiagnostics={copyDiagnostics} />}
    {home && diagnosticRunning && <p className="workspace-recovery">Finish or stop the XMRig integration test in Settings before mining.</p>}
    {home && setup?.ready && !setup.startAllowed && !active && <p className="ready-note" role="status">{setup.startReason}</p>}
    {section === "setup" && content}
    {home && (active || Boolean(history?.samples.length)) && <div className="destination-link-row"><button className="text-action" onClick={() => navigate("statistics")}>Explore Statistics →</button><button className="text-action" onClick={() => navigate("activity")}>Open full Activity →</button></div>}
    <div className={home ? "home-journal" : "full-journal"} hidden={!(section === "activity" || home && (active || Boolean(history?.samples.length)))}>
      <EmberStream visible={section === "activity" || home && (active || Boolean(history?.samples.length))} compact={home} events={events} unavailable={eventsUnavailable} mining={session?.state === "mining" && !sessionStatusUnavailable} />
    </div>
  </section>;
  if (controlsOnly) return active ? <div className="settings-mining-controls"><MiningSessionTelemetry controlsOnly session={session} setup={setup} statusUnavailable={sessionStatusUnavailable} onStop={() => void stopMining()} stopping={stopping} />{error && <p className="field-error" role="alert">{error}</p>}</div> : null;
  if (section !== "setup") return workspace(null);
  if (!setup) return workspace(<section className="setup-panel"><h2>Checking your setup</h2><button className="setup-engine-button" onClick={refresh}>Check setup again</button></section>);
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
    {session?.state === "error" && <><SessionDiagnostics session={session} diagnosticsMode={diagnosticsMode} copyDiagnostics={copyDiagnostics} /></>}
    {setup.ready && <section className="setup-complete"><CheckCircleIcon aria-hidden="true" /><div><h2>Ember is ready</h2><p>Your choices are saved. Start mining from Home whenever you’re ready.</p></div><button className="setup-engine-button" onClick={() => navigate("home")}>Back to Home →</button></section>}
    <div className="workspace-setup">
      <nav className="setup-step-nav" aria-label="Setup steps">{steps.map((step, index) => <button key={step} type="button" aria-current={visibleStep === step ? "step" : undefined} aria-pressed={visibleStep === step} disabled={working} onClick={() => { setSelectedStep(step); setError(null); }}><span aria-hidden="true">{stepComplete[step] ? <CheckCircleIcon /> : stepIcons[step]}</span><span className="step-index">{index + 1}.</span> {capitalize(step)}<small>{visibleStep === step ? "Current" : stepComplete[step] ? "Complete" : ""}</small></button>)}</nav>
    <div className="setup-stage-content">
    <section className={`setup-step setup-step--${stepStatus("engine")}`} aria-labelledby="step-engine" hidden={visibleStep !== "engine"}>
      <StepHeading number="1" title="Engine" id="step-engine" status={stepStatus("engine")} />
      <EngineSetup setup={setup} provisioning={{ ...provisioning, install: installEngine }} blocked={busy || diagnosticRunning} />
    </section>
    <section className={`setup-step setup-step--${stepStatus("wallet")}${stepComplete.wallet ? " setup-step--saved" : ""}`} aria-labelledby="step-wallet" hidden={visibleStep !== "wallet"}>
      <StepHeading number="2" title="Wallet" id="step-wallet" status={stepStatus("wallet")} />
      {showWalletForm ? <div className="step-body">
        <p className="step-description">Where should your mining rewards be sent?</p>
        <form id="wallet-form" onSubmit={(event) => { event.preventDefault(); void update("wallet", address.trim()); }}>
          <label className="setup-label" htmlFor="wallet-address">Public Monero address</label>
          <textarea id="wallet-address" className="setup-input wallet-input" rows={3} value={address} onChange={(event) => setAddress(event.target.value.trim())} maxLength={106} autoComplete="off" autoCapitalize="none" spellCheck={false} required aria-invalid={error === "wallet"} aria-describedby={`wallet-help${error === "wallet" ? " wallet-error" : ""}`} />
          <p id="wallet-help" className="field-help">Open your Monero wallet and choose Receive, then copy the public address. Never enter a recovery phrase, private key or wallet password.</p>
          {error === "wallet" && <p id="wallet-error" className="field-error" role="alert">Enter a valid Monero receiving address.</p>}
          {editingWallet && <button className="text-action" type="button" disabled={working} onClick={() => { setAddress(""); setEditingWallet(false); setError(null); }}>Cancel change</button>}
        </form>
      </div> : <div className="step-body step-summary"><div><strong>Wallet configured</strong><span>{setup.walletMasked}</span></div><button className="text-action" disabled={busy} onClick={() => { setEditingWallet(true); setError(null); }}>Change</button><button className="text-action remove-action" disabled={busy} onClick={() => update("wallet", null)}>Remove</button></div>}
    </section>

    <section className={`setup-step setup-step--${stepStatus("pool")}${stepComplete.pool ? " setup-step--saved" : ""}`} aria-labelledby="step-pool" hidden={visibleStep !== "pool"}>
      <StepHeading number="3" title="Pool" id="step-pool" status={stepStatus("pool")} />
      <div className="step-body">
        <p className="step-description">The pool is where your computer would connect to mine. Ember won’t connect during setup.</p>
        {setup.pool && !editingPool ? <div className="step-summary pool-summary"><div><strong>{setup.pool.host}:{setup.pool.port}</strong><span>{setup.pool.tls ? "Secure connection · TLS" : "Unencrypted connection"}{setup.pool.worker ? ` · Worker ${setup.pool.worker}` : ""}</span></div><button className="text-action" disabled={working} onClick={() => { setHost(setup.pool!.host); setPort(String(setup.pool!.port)); setTls(setup.pool!.tls); setWorker(setup.pool!.worker ?? ""); setEditingPool(true); setError(null); }}>Edit</button><button className="text-action remove-action" disabled={working} onClick={() => update("pool", null)}>Remove</button></div> : showPoolForm && <form id="pool-form" onSubmit={(event) => { event.preventDefault(); void update("pool", { host, port: Number(port), tls, worker: worker || null }); }}>
          <label className="setup-label" htmlFor="pool-address">Pool address</label>
          <input id="pool-address" className="setup-input" value={host} onChange={(event) => setHost(event.target.value)} maxLength={253} placeholder="pool.example.com" autoComplete="off" required aria-describedby="pool-address-error" />
          <p className="field-help" id="pool-address-error">Use the host and port published by your chosen pool. Example host: pool.example.com (illustration only). Use the pool’s TLS port when TLS is enabled; saving does not test connectivity.</p>
          <div className="pool-fields"><label className="setup-label" htmlFor="pool-port">Port<input id="pool-port" className="setup-input" type="number" min={1} max={65535} value={port} onChange={(event) => setPort(event.target.value)} required aria-describedby="pool-address-error" /></label>
            <label className="setup-label worker-label" htmlFor="pool-worker">Worker name <span>Optional</span><input id="pool-worker" className="setup-input" value={worker} onChange={(event) => setWorker(event.target.value)} maxLength={64} autoComplete="off" /></label></div>
          <label className="tls-option"><input type="checkbox" checked={tls} onChange={(event) => setTls(event.target.checked)} /><span><strong>Secure connection (TLS)</strong><small>Encrypts the connection to your pool when supported.</small></span></label>
          {error === "pool" && <p className="field-error" role="alert">Check the pool address, port and optional worker name.</p>}
          {editingPool && <button type="button" className="text-action" disabled={working} onClick={() => { setEditingPool(false); setError(null); }}>Cancel change</button>}
        </form>}
      </div>
    </section>

    <section className={`setup-step setup-step--${stepStatus("power")}${stepComplete.power ? " setup-step--saved" : ""}`} aria-labelledby="step-power" hidden={visibleStep !== "power"}>
      <StepHeading number="4" title="Power" id="step-power" status={stepStatus("power")} />
      <div className="step-body">{setup.profile && setup.threads !== null && !editingPower ? <div className="step-summary"><div><strong>{capitalize(setup.profile)} · {setup.threads} of {setup.logicalProcessors} threads configured</strong><span>Actual CPU use and performance vary.</span></div><button className="text-action" disabled={busy} onClick={() => setEditingPower(true)}>Edit</button></div> : <><p className="step-description">Choose how many of your {setup.logicalProcessors} CPU threads Ember may use while mining.</p>
        <div className="profile-options">{setup.profileOptions.map(({ profile, threads }) => <button key={profile} className={`profile-option${setup.profile === profile ? " selected" : ""}`} aria-pressed={setup.profile === profile} disabled={working || threads === null} onClick={() => update("profile", profile)}><span className="profile-title">{profile === "quiet" ? <LeafIcon aria-hidden="true" /> : profile === "balanced" ? <ScalesIcon aria-hidden="true" /> : <LightningIcon aria-hidden="true" />}<strong>{profile[0].toUpperCase() + profile.slice(1)}</strong>{setup.profile === profile && <CheckCircleIcon aria-label="Selected" />}</span><span>{profileDescription(profile)}</span><span className="profile-allocation" aria-hidden="true"><i style={{ width: `${threads === null ? 0 : threads / setup.logicalProcessors * 100}%` }} /></span><small>{threads === null ? "Unavailable" : `${threads} of ${setup.logicalProcessors} CPU threads`}</small></button>)}</div>
        <p className="field-help">These settings choose mining threads, not a measured CPU utilisation target. Actual CPU use and performance vary. Choose a profile to save it and continue.</p></>}</div>
    </section>

    <section className={`setup-step review-step setup-step--${stepStatus("review")}`} aria-labelledby="step-review" hidden={visibleStep !== "review"}>
      <StepHeading number="5" title="Review" id="step-review" status={stepStatus("review")} />
      <div className="step-body"><p className="step-description">A few things to know before mining.</p>
        <dl className="review-summary">
          <div><dt><ShieldCheckIcon aria-hidden="true" />Engine readiness</dt><dd>XMRig {setup.engineVersion} · {engineCopy[setup.engine]}</dd></div>
          <div><dt><WalletIcon aria-hidden="true" />Wallet</dt><dd>{setup.walletMasked ?? "Wallet not set"}</dd></div>
          <div><dt><PlugsConnectedIcon aria-hidden="true" />Pool</dt><dd>{setup.pool ? `${setup.pool.host}:${setup.pool.port} · ${setup.pool.tls ? "TLS" : "Unencrypted"}` : "Pool not set"}<small>Settings validated locally; connection untested.</small></dd></div>
          <div><dt><LightningIcon aria-hidden="true" />Power profile</dt><dd>{setup.profile ? `${capitalize(setup.profile)} · ${setup.threads} of ${setup.logicalProcessors} CPU threads` : "Power not set"}<small>Configured allocation; actual CPU utilisation varies.</small></dd></div>
        </dl>
        <section className="review-contribution" aria-labelledby="contribution-title"><h3 id="contribution-title">Contribution & upstream donation</h3>
          <p>Ember’s 5% developer fee uses active mining time: 19 minutes for your wallet, then 1 minute for this build’s fixed developer wallet.</p>
          <div className="contribution-time" role="img" aria-label="19 of every 20 active mining minutes use your wallet; 1 uses the developer wallet.">{Array.from({ length: 20 }, (_, i) => <span key={i} className={i === 19 ? "developer-minute" : ""} />)}</div>
          <div className="contribution-key"><span>19 / Your wallet</span><span>1 / Developer wallet</span></div>
          <p>Time accounting carries across starts until Ember closes; it is not saved as lifetime history. Switching restarts XMRig, so reconnects reduce productive time. This is mining time, not a guaranteed reward share; pool variance means the reward share may differ from 5%.</p>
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
    </div>
    <footer className="setup-stage-actions" aria-label="Setup actions"><button className="setup-engine-button secondary" disabled={working || visibleStep === "engine"} onClick={() => { setSelectedStep(steps[Math.max(0, steps.indexOf(visibleStep) - 1)]); setError(null); }}>Previous</button><span>Step {steps.indexOf(visibleStep) + 1} of 5</span>
      {visibleStep === "wallet" && showWalletForm ? <button className="setup-engine-button" form="wallet-form" type="submit" disabled={working}>Save wallet & continue →</button>
      : visibleStep === "pool" && showPoolForm ? <button className="setup-engine-button" form="pool-form" type="submit" disabled={working}>Save pool & continue →</button>
      : visibleStep === "review" ? setup.ready ? <button className="setup-engine-button" onClick={() => navigate("home")}>Finish setup →</button> : <button className="setup-engine-button" disabled={working || !completeExceptConsent || !reviewed || setup.acknowledged} onClick={() => update("acknowledge", { revision: setup.revision, risks: true, selections: true, donations: true })}>Confirm review</button>
      : <button className="setup-engine-button" disabled={working || !stepComplete[visibleStep] || (visibleStep === "power" && editingPower)} onClick={() => setSelectedStep(steps[steps.indexOf(visibleStep) + 1])}>Continue →</button>}
    </footer>
    </div>
  </div>);
}

const steps = ["engine", "wallet", "pool", "power", "review"] as const;
const stepIcons = { engine: <ShieldCheckIcon />, wallet: <WalletIcon />, pool: <PlugsConnectedIcon />, power: <LightningIcon />, review: <CheckCircleIcon /> };

function StepHeading({ number, title, id, status }: { number: string; title: string; id: string; status: "complete" | "current" | "upcoming" }) {
  const statusLabel = status === "complete" ? "Complete" : status === "current" ? "Current" : "Up next";
  return <div className="setup-step-heading"><span aria-hidden="true">{stepIcons[steps[Number(number) - 1]]}</span><h2 id={id} tabIndex={-1}>{title}</h2><span className="setup-step-state">{statusLabel}</span></div>;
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
