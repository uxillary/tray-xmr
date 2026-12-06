import { livingCoreState } from "../livingCoreState.mjs";
import { WalletIcon } from "@phosphor-icons/react/dist/csr/Wallet";
import { PlugsConnectedIcon } from "@phosphor-icons/react/dist/csr/PlugsConnected";
import { LightningIcon } from "@phosphor-icons/react/dist/csr/Lightning";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import type { Section } from "../navigation";
import type { HashrateHistory } from "../hashrateHistory.mjs";
import { useEffect, useState } from "react";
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
  const [selectedStep, setSelectedStep] = useState<"wallet" | "pool" | "power" | "review" | null>(null);
  const [reviewed, setReviewed] = useState(false);

  useEffect(() => {
    if (section === "setup") document.querySelector<HTMLElement>(".setup-step:not([hidden]) h2")?.focus({ preventScroll: true });
  }, [section, selectedStep, setup?.walletMasked, setup?.pool, setup?.profile, setup?.acknowledged]);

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
    setBusy(true);
    setError(null);
    try {
      const next = await invokeCommand<MiningReadiness>("update_mining_setup", { change: { kind, value } });
      onChange(next);
      setReviewed(false);
      setSelectedStep(null);
      if (kind === "wallet") { setSelectedStep("pool"); setAddress(""); setEditingWallet(false); }
      if (kind === "pool") { setSelectedStep("power"); setEditingPool(false); }
      if (kind === "profile") { setEditingPower(false); setSelectedStep("review"); }
      if (kind === "acknowledge") setSelectedStep("review");
    } catch (failure) {
      setError(classifyError(kind, failure));
    } finally {
      setBusy(false);
    }
  }

  async function setupEngine() {
    setBusy(true);
    setError(null);
    try {
      await invokeCommand("provision_xmrig");
      await refresh();
    } catch {
      setError("Ember couldn’t verify or install the mining engine. Check your connection, storage, or security notifications, then try again.");
      await refresh();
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
      startDisabled={!setup?.startAllowed || busy || starting || stopping || diagnosticRunning} starting={starting} />
    {error && !["wallet", "pool", "review", "storage", "setup"].includes(error) && <p className="field-error" role="alert">{error}</p>}
    {session?.error && !home && !statistics && <p className="workspace-session-error" role="alert">{sessionStatusUnavailable ? "Last reported error: " : ""}{session.error.message}</p>}
    {home && setup && !setup.ready && <div className="welcome-next"><span>01 / Wallet</span><span>02 / Pool</span><span>03 / Power</span><span>04 / Review</span></div>}
    {home && setup?.ready && <div className="home-configuration"><span><strong>{capitalize(setup.profile ?? "quiet")}</strong> · {setup.threads} CPU threads · {setup.pool?.host}</span><button className="text-action" onClick={() => navigate("setup")}>Review setup →</button></div>}
    {(livingCoreState({ session, statusUnavailable: sessionStatusUnavailable }).lifecycle === "unavailable") && <section className="workspace-recovery" role="status"><p>Session status {sessionStatusUnavailable ? "unavailable" : "not yet confirmed"}. Check before starting.</p><button className="setup-engine-button secondary" onClick={() => void refreshSession()}>Check session status</button></section>}
    {home && !setup && <section className="setup-panel"><h2>Checking your setup</h2><button className="setup-engine-button secondary" onClick={refresh}>Check setup again</button></section>}
    {home && setup && (setup.storageError || setup.engineIssue) && <p className="setup-problem" role="alert">{setup.storageError ?? setup.engineIssue} <button className="text-action" onClick={() => navigate("setup")}>Open Mining setup →</button></p>}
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
    wallet: Boolean(setup.walletMasked),
    pool: setup.pool !== null,
    power: setup.profile !== null && setup.threads !== null,
    review: setup.acknowledged,
  };
  const currentStep = !stepComplete.wallet ? "wallet" : !stepComplete.pool ? "pool" : !stepComplete.power ? "power" : !stepComplete.review ? "review" : null;
  const visibleStep = selectedStep ?? currentStep ?? "wallet";
  const stepStatus = (step: keyof typeof stepComplete) => stepComplete[step] ? "complete" : currentStep === step ? "current" : "upcoming";

  const checksExceptConsent = setup.checks.filter((check) => check.id !== "consent");
  const completeExceptConsent = checksExceptConsent.every((check) => check.passed);
  const nextStep = nextUserAction(setup);
  const showWalletForm = editingWallet || !setup.walletMasked;
  const showPoolForm = editingPool || !setup.pool;
  const engineProblem = setup.engine === "modified" || setup.engine === "unsupported" || setup.engine === "error";
  const engineNeedsInstall = setup.engine === "notInstalled";
  const startBlockedByWindows = error?.includes("Windows prevented") || error?.includes("no longer available") || error?.includes("stopped before Ember could connect");

  return workspace(<div className="mining-setup" aria-busy={busy}>
    {!setup.ready && <section className="setup-welcome" aria-live="polite">
      <div><p className="eyebrow">YOUR SETUP</p><h2>Finish setup to continue</h2><p>{nextStep}</p></div>
    </section>}

    {error && !["wallet", "pool", "review", "storage"].includes(error) && <p className="setup-error-banner" role="alert">Ember couldn’t save that change. Check your setup and try again.</p>}
    {(setup.storageError || error === "storage") && <section className="setup-problem" role="alert"><div><h3>Saved setup needs attention</h3><p>Ember couldn’t read or save your local mining setup. Reset saved settings to start again.</p></div><button className="setup-engine-button" disabled={busy} onClick={() => update("reset")}>Reset setup</button></section>}

    {engineProblem && <section className="setup-problem" aria-live="polite"><div><p className="eyebrow">MINING ENGINE</p><h3>{setup.engine === "unsupported" ? "This device isn’t currently supported" : "Mining engine needs attention"}</h3><p>{setup.engine === "unsupported" ? "Ember can’t run the verified mining engine on this device." : "Ember couldn’t verify the installed mining engine."}</p></div>{setup.engine !== "unsupported" && <button className="setup-engine-button" disabled={busy} onClick={setupEngine}>Repair engine</button>}</section>}
    {engineNeedsInstall && <section className="setup-engine-compact"><span><strong>Mining engine</strong><small>XMRig {setup.engineVersion} · Not installed</small></span><button className="setup-engine-button" disabled={busy} onClick={setupEngine}>{busy ? "Setting up…" : "Set up engine"}</button></section>}

    {diagnosticRunning && <p className="ready-note">Finish or stop the XMRig integration test before mining.</p>}
    {setup.ready && error && <div role="alert"><p className="field-error">{error}</p>{startBlockedByWindows && <div className="setup-recovery-actions"><button className="text-action" disabled={busy || starting || stopping} onClick={() => void startMining()}>Try again</button><button className="text-action" disabled={busy || starting || stopping} onClick={() => void refresh()}>Check engine</button><button className="text-action" disabled={busy || starting || stopping} onClick={() => void setupEngine()}>Repair engine</button><p>Review any Windows Security notification yourself. Ember does not change security settings or restore quarantined files.</p></div>}</div>}
    {session?.state === "error" && <><SessionDiagnostics session={session} diagnosticsMode={diagnosticsMode} copyDiagnostics={copyDiagnostics} /></>}
    {setup.ready && <section className="setup-complete"><CheckCircleIcon aria-hidden="true" /><div><h2>Ember is ready</h2><p>Your choices are saved. Start mining from Home whenever you’re ready.</p></div><button className="setup-engine-button" onClick={() => navigate("home")}>Back to Home →</button></section>}
    <div className="workspace-setup">
      <nav className="setup-step-nav" aria-label="Setup steps">{(["wallet", "pool", "power", "review"] as const).map((step, index) => <button key={step} type="button" aria-pressed={visibleStep === step} onClick={() => setSelectedStep(step)}><span aria-hidden="true">{stepComplete[step] ? <CheckCircleIcon /> : stepIcons[step]}</span><span className="step-index">{index + 1}.</span> {capitalize(step)}<small>{stepStatus(step) === "complete" ? "Saved" : stepStatus(step) === "current" ? "Next" : ""}</small></button>)}</nav>
    <section className={`setup-step setup-step--${stepStatus("wallet")}${stepComplete.wallet ? " setup-step--saved" : ""}`} aria-labelledby="step-wallet" hidden={visibleStep !== "wallet"}>
      <StepHeading number="1" title="Wallet" id="step-wallet" status={stepStatus("wallet")} />
      {showWalletForm ? <div className="step-body">
        <p className="step-description">Where should your mining rewards be sent?</p>
        <form onSubmit={(event) => { event.preventDefault(); void update("wallet", address); }}>
          <label className="setup-label" htmlFor="wallet-address">Public Monero address</label>
          <input id="wallet-address" className="setup-input wallet-input" value={address} onChange={(event) => setAddress(event.target.value)} maxLength={106} autoComplete="off" spellCheck={false} required aria-describedby="wallet-help wallet-error" />
          <p id="wallet-help" className="field-help">Open your Monero wallet and choose Receive, then copy the public address. Never enter a recovery phrase, private key or wallet password.</p>
          {error === "wallet" && <p id="wallet-error" className="field-error" role="alert">Enter a valid Monero receiving address.</p>}
          <div className="form-actions"><button className="setup-engine-button" disabled={busy}>Save wallet</button>{editingWallet && <button className="setup-engine-button secondary" type="button" disabled={busy} onClick={() => { setAddress(""); setEditingWallet(false); setError(null); }}>Cancel</button>}</div>
        </form>
      </div> : <div className="step-body step-summary"><div><strong>Wallet configured</strong><span>{setup.walletMasked}</span></div><button className="text-action" disabled={busy} onClick={() => { setEditingWallet(true); setError(null); }}>Change</button><button className="text-action remove-action" disabled={busy} onClick={() => update("wallet", null)}>Remove</button></div>}
    </section>

    <section className={`setup-step setup-step--${stepStatus("pool")}${stepComplete.pool ? " setup-step--saved" : ""}`} aria-labelledby="step-pool" hidden={visibleStep !== "pool"}>
      <StepHeading number="2" title="Pool" id="step-pool" status={stepStatus("pool")} />
      <div className="step-body">
        <p className="step-description">The pool is where your computer would connect to mine. Ember won’t connect during setup.</p>
        {setup.pool && !editingPool ? <div className="step-summary pool-summary"><div><strong>{setup.pool.host}:{setup.pool.port}</strong><span>{setup.pool.tls ? "Secure connection · TLS" : "Unencrypted connection"}{setup.pool.worker ? ` · Worker ${setup.pool.worker}` : ""}</span></div><button className="text-action" disabled={busy} onClick={() => { setHost(setup.pool!.host); setPort(String(setup.pool!.port)); setTls(setup.pool!.tls); setWorker(setup.pool!.worker ?? ""); setEditingPool(true); setError(null); }}>Edit</button><button className="text-action remove-action" disabled={busy} onClick={() => update("pool", null)}>Remove</button></div> : showPoolForm && <form onSubmit={(event) => { event.preventDefault(); void update("pool", { host, port: Number(port), tls, worker: worker || null }); }}>
          <label className="setup-label" htmlFor="pool-address">Pool address</label>
          <input id="pool-address" className="setup-input" value={host} onChange={(event) => setHost(event.target.value)} maxLength={253} placeholder="pool.example.com" autoComplete="off" required aria-describedby="pool-address-error" />
          <div className="pool-fields"><label className="setup-label" htmlFor="pool-port">Port<input id="pool-port" className="setup-input" type="number" min={1} max={65535} value={port} onChange={(event) => setPort(event.target.value)} required aria-describedby="pool-address-error" /></label>
            <label className="setup-label worker-label" htmlFor="pool-worker">Worker name <span>Optional</span><input id="pool-worker" className="setup-input" value={worker} onChange={(event) => setWorker(event.target.value)} maxLength={64} autoComplete="off" /></label></div>
          <label className="tls-option"><input type="checkbox" checked={tls} onChange={(event) => setTls(event.target.checked)} /><span><strong>Secure connection (TLS)</strong><small>Encrypts the connection to your pool when supported.</small></span></label>
          {error === "pool" && <p id="pool-address-error" className="field-error" role="alert">Check the pool address, port and optional worker name.</p>}
          <div className="form-actions"><button className="setup-engine-button" disabled={busy}>Save pool</button>{editingPool && <button type="button" className="setup-engine-button secondary" disabled={busy} onClick={() => { setEditingPool(false); setError(null); }}>Cancel</button>}</div>
        </form>}
      </div>
    </section>

    <section className={`setup-step setup-step--${stepStatus("power")}${stepComplete.power ? " setup-step--saved" : ""}`} aria-labelledby="step-power" hidden={visibleStep !== "power"}>
      <StepHeading number="3" title="Power" id="step-power" status={stepStatus("power")} />
      <div className="step-body">{setup.profile && setup.threads !== null && !editingPower ? <div className="step-summary"><div><strong>{capitalize(setup.profile)} · {setup.threads} of {setup.logicalProcessors} threads configured</strong><span>Actual CPU use and performance vary.</span></div><button className="text-action" disabled={busy} onClick={() => setEditingPower(true)}>Edit</button></div> : <><p className="step-description">Choose how many of your {setup.logicalProcessors} CPU threads Ember may use while mining.</p>
        <div className="profile-options">{setup.profileOptions.map(({ profile, threads }) => <button key={profile} className={`profile-option${setup.profile === profile ? " selected" : ""}`} aria-pressed={setup.profile === profile} disabled={busy || threads === null} onClick={() => update("profile", profile)}><strong>{profile[0].toUpperCase() + profile.slice(1)}</strong><span>{profileDescription(profile)}</span><span className="profile-allocation" aria-hidden="true"><i style={{ width: `${threads === null ? 0 : threads / setup.logicalProcessors * 100}%` }} /></span><small>{threads === null ? "Unavailable" : `${threads} of ${setup.logicalProcessors} CPU threads`}</small></button>)}</div>
        <p className="field-help">These settings choose mining threads; actual CPU use and performance vary. Smart Mining is not available yet.</p></>}</div>
    </section>

    <section className={`setup-step review-step setup-step--${stepStatus("review")}`} aria-labelledby="step-review" hidden={visibleStep !== "review"}>
      <StepHeading number="4" title="Review" id="step-review" status={stepStatus("review")} />
      <div className="step-body"><p className="step-description">A few things to know before mining.</p>
        <ul className="review-points"><li>Mining uses CPU and electricity. Your device may feel slower, and rewards are not guaranteed.</li><li>Mining uses XMRig, which has a separate 1% upstream donation. Ember verifies the official pinned release before using it.</li><li>Windows or other security software may inspect or block mining software. Ember does not change those settings; review any security notification yourself.</li><li>Ember's 5% developer fee is collected by mining to this build's fixed developer wallet for 1 of every 20 active mining minutes. The other 19 minutes use your saved wallet. Time accounting carries across starts until Ember closes; it is not saved as lifetime history. Switching restarts XMRig, so reconnects reduce productive time; pool variance means the reward share may differ from 5%. Developer wallet: {setup?.developerWallet}.</li><li>Ember won’t start mining automatically when the app opens. You can stop or quit Ember at any time.</li></ul>
        <p className="review-selection">Your choices: {setup.walletMasked ?? "wallet not set"} · {setup.pool ? `${setup.pool.host}:${setup.pool.port}` : "pool not set"} · {setup.profile ? `${capitalize(setup.profile)} · ${setup.threads} threads` : "power not set"}</p>
        {setup.acknowledged ? <div className="consent-saved"><span role="status">Reviewed for these settings</span><button className="text-action" disabled={busy} onClick={() => update("revoke")}>Withdraw review</button></div> : <><label className="review-checkbox"><input type="checkbox" checked={reviewed} disabled={busy || !completeExceptConsent} onChange={(event) => setReviewed(event.target.checked)} /><span>I understand and have reviewed these choices.</span></label><button className="setup-engine-button" disabled={busy || !completeExceptConsent || !reviewed} onClick={() => update("acknowledge", { revision: setup.revision, risks: true, selections: true, donations: true })}>Confirm review</button>{error === "review" && <p className="field-error" role="alert">Complete the setup and review your current choices before confirming.</p>}{!completeExceptConsent && <p className="field-help">Complete the steps above before confirming.</p>}</>}
      </div>
    </section>

    <div className="setup-stage-actions"><button className="setup-engine-button secondary" disabled={busy || visibleStep === "wallet"} onClick={() => { setSelectedStep(steps[Math.max(0, steps.indexOf(visibleStep) - 1)]); setError(null); }}>Previous</button><span>Step {steps.indexOf(visibleStep) + 1} of 4</span>{visibleStep !== "review" && <button className="setup-engine-button" disabled={busy || !stepComplete[visibleStep] || (visibleStep === "wallet" && editingWallet) || (visibleStep === "pool" && editingPool) || (visibleStep === "power" && editingPower)} onClick={() => setSelectedStep(steps[steps.indexOf(visibleStep) + 1])}>Continue →</button>}</div>
    <details className="setup-details"><summary>Setup details</summary><div className="setup-details-body">
      <div className="detail-engine"><span>Mining engine</span><strong>XMRig {setup.engineVersion} · {engineCopy[setup.engine]}</strong>{setup.engine !== "ready" && setup.engine !== "unsupported" && <button className="text-action" disabled={busy} onClick={setupEngine}>{setup.engine === "notInstalled" ? "Set up" : "Repair"}</button>}</div>
      {setup.engineIssue && <p className="field-error" role="alert">{setup.engineIssue}</p>}
      {setup.engine === "ready" && <p className="field-help">Ember checked the installed engine. <a href="https://github.com/xmrig/xmrig" target="_blank" rel="noreferrer">XMRig source and license</a>.</p>}
      {setup.storageError && <p className="field-error" role="alert">Ember couldn’t read your local mining setup. Reset saved settings above to start again.</p>}
      <ul className="readiness-checks">{setup.checks.map((check) => <li key={check.id}><span className={check.passed ? "check-pass" : "check-pending"}>{check.passed ? "Complete" : "Needs attention"}</span>{detailLabel(check)}</li>)}</ul>
      <p className="field-help">Pool settings are saved locally. Ember has not connected to the pool.</p>
    </div></details>
    </div>
  </div>);
}

const steps = ["wallet", "pool", "power", "review"] as const;
const stepIcons = { wallet: <WalletIcon />, pool: <PlugsConnectedIcon />, power: <LightningIcon />, review: <CheckCircleIcon /> };

function StepHeading({ number, title, id, status }: { number: string; title: string; id: string; status: "complete" | "current" | "upcoming" }) {
  const statusLabel = status === "complete" ? "Complete" : status === "current" ? "Current" : "Up next";
  return <div className="setup-step-heading"><span aria-hidden="true">{stepIcons[steps[Number(number) - 1]]}</span><h2 id={id} tabIndex={-1}>{title}</h2><span className="setup-step-state">{statusLabel}</span></div>;
}

function nextUserAction(setup: MiningReadiness): string {
  if (setup.storageError) return "Reset your saved setup to continue.";
  if (setup.engine === "unsupported") return "This device isn’t currently supported for mining.";
  if (setup.engine !== "ready") return setup.engine === "notInstalled" ? "Set up the mining engine to continue." : "Repair the mining engine to continue.";
  if (!setup.walletMasked) return "Add your wallet address.";
  if (!setup.pool) return "Choose how to connect to a pool.";
  if (!setup.profile) return "Choose how much CPU Ember may use.";
  if (!setup.acknowledged) return "Review the information before continuing.";
  return "Ember needs attention before setup can be ready.";
}

function classifyError(kind: string, failure: unknown) {
  const message = typeof failure === "string" ? failure : "";
  if (message.includes("Local setup") || message.toLowerCase().includes("storage")) return "storage";
  if (kind === "wallet" && message.includes("public receiving address")) return "wallet";
  if (kind === "pool" && (message.includes("host or IP") || message.includes("Worker name") || message.includes("Pool endpoint"))) return "pool";
  if (kind === "acknowledge") return "review";
  return "setup";
}

function profileDescription(profile: Profile) {
  if (profile === "quiet") return "Light CPU use";
  if (profile === "balanced") return "Good everyday balance";
  return "Maximum configured CPU use";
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
