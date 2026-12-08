import { useEffect, useRef, useState } from "react";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { InstrumentMotif } from "./InstrumentMotif";
import type { MiningReadiness } from "./MiningSetup";

type Failure = { category: string; message: string; technical: string; retryable: boolean; operation?: string | null; pathCategory?: string | null };
type Progress = { state: "notInstalled" | "preparing" | "downloading" | "verifying" | "installing" | "ready" | "error"; detail?: Failure };
const categories = ["network", "releaseUnavailable", "signature", "integrity", "extraction", "securitySoftware", "filesystem", "installationMetadata", "unsupported", "active", "internal"];
export function provisioningFailure(failure: unknown): Failure {
  if (typeof failure === "object" && failure !== null && "category" in failure && categories.includes(String(failure.category)) && "message" in failure && typeof failure.message === "string" && "technical" in failure && typeof failure.technical === "string" && "retryable" in failure && typeof failure.retryable === "boolean") return failure as Failure;
  return { category: "internal", message: "Engine setup stopped unexpectedly. Retry and copy diagnostics if it continues.", technical: "The provisioning command did not return a recognized sanitized failure category.", retryable: true };
}

/** Progress arrives from Rust operation boundaries, with no timer or extra poller. */
export function useEngineProvisioning(invokeCommand: typeof invoke, refresh: () => Promise<void>) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [running, setRunning] = useState(false);
  const inFlight = useRef(false);
  async function install() {
    if (inFlight.current) return;
    inFlight.current = true;
    setRunning(true);
    // Until Rust reports its first stage, only the request is known to be pending.
    setProgress(null);
    let accepting = true;
    try {
      const onProgress = isTauri() ? new Channel<Progress>() : { onmessage: (_: Progress) => {} };
      onProgress.onmessage = (state) => { if (accepting) setProgress(state); };
      await invokeCommand("provision_xmrig", { onProgress });
      setProgress({ state: "ready" });
    } catch (failure) {
      setProgress({ state: "error", detail: provisioningFailure(failure) });
    } finally {
      accepting = false;
      try { await refresh(); } finally { inFlight.current = false; setRunning(false); }
    }
  }
  return { progress, running, install, recheck: refresh };
}

export function EngineSetup({ setup, provisioning, blocked }: { setup: MiningReadiness; provisioning: ReturnType<typeof useEngineProvisioning>; blocked: boolean }) {
  const [copyState, setCopyState] = useState("");
  const technicalElement = useRef<HTMLDetailsElement>(null);
  const { progress, running, install } = provisioning;
  const failure = progress?.state === "error" ? progress.detail : null;
  const failureElement = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!failure || running) return;
    failureElement.current?.focus({ preventScroll: true });
    failureElement.current?.scrollIntoView({ block: "nearest" });
  }, [failure, running]);
  const ready = setup.engine === "ready" && !running;
  const labels = { preparing: "Preparing installation", downloading: "Downloading release files", verifying: "Verifying release files", installing: "Installing verified engine", ready: "Installation complete", error: "Installation needs attention", notInstalled: "Not installed" };
  async function copy() {
    try {
      // Native failure fields are fixed strings; no raw exceptions, user paths or configuration.
      await navigator.clipboard.writeText(`Ember engine setup\nXMRig ${setup.engineVersion}\nState: ${progress?.state ?? setup.engine}\n${failure ? `Category: ${failure.category}\n${failure.technical}` : `Installed status: ${setup.engine}`}`);
      setCopyState("Diagnostic information copied");
    } catch {
      setCopyState("Clipboard unavailable. Select and copy the technical information below.");
      if (technicalElement.current) technicalElement.current.open = true;
    }
  }
  const recovery = failure ? recoveryCopy[failure.category] ?? recoveryCopy.internal : null;
  return <div className={`engine-setup${running ? " is-installing" : ""}${ready ? " is-ready" : ""}`}>
    <div className="engine-module" aria-hidden="true">
      <svg viewBox="0 0 320 148" fill="none"><path className="engine-trace" d="M0 34h78l30 30h32M0 114h78l30-30h32M320 34h-78l-30 30h-32M320 114h-78l-30-30h-32M48 74h72M200 74h72" /><rect className="engine-chip-shell" x="113" y="27" width="94" height="94" rx="19" /><path className="engine-chip-pins" d="M134 18v9m17-9v9m18-9v9m17-9v9M134 121v9m17-9v9m18-9v9m17-9v9M104 48h9m-9 17h9m-9 18h9m-9 17h9m94-52h9m-9 17h9m-9 18h9m-9 17h9" /><rect className="engine-chip-core" x="126" y="40" width="68" height="68" rx="12" /><circle cx="48" cy="74" r="3" /><circle cx="272" cy="74" r="3" /></svg>
      <img src="/ember-mark.svg" alt="" /><span>XMRIG MODULE / X64</span>
    </div>
    <div className="engine-summary">
    <div className={`engine-status${ready ? " is-ready" : ""}`}>
      <InstrumentMotif kind="engine" /><div><strong>XMRig {setup.engineVersion}</strong><span role="status">{running ? progress ? labels[progress.state] : "Requesting engine setup…" : ready ? "Verified and ready" : failure ? "Installation needs attention" : setup.engine === "unsupported" ? "Unavailable on this device" : setup.engine === "notInstalled" ? "Not installed" : "Engine needs attention"}</span></div>
    </div>
    <p className="step-description">Official XMRig, checked before use. Installing never starts mining.</p>
    <ol className="engine-pipeline" aria-label="Installation process">{["Download", "Verify", "Install"].map((label, index) => <li key={label} aria-current={running && progress?.state === ["downloading", "verifying", "installing"][index] ? "step" : undefined} className={ready ? "is-complete" : ""}><span aria-hidden="true">{ready ? "✓" : `0${index + 1}`}</span>{label}</li>)}</ol>
    {running && <progress aria-label={progress ? labels[progress.state] : "Requesting engine setup"} />}
    {failure ? <div className="engine-failure" ref={failureElement} tabIndex={-1} role="alert"><strong>{ready ? "Last setup attempt needs attention" : recovery!.title}</strong><p>{recovery!.next}</p>{!ready && <small>You can prepare other steps. Mining stays unavailable until the engine is verified.</small>}</div> : !ready && setup.engineIssue && setup.engine !== "notInstalled" && <p className="field-help">{setup.engineIssue}</p>}
    {!running && !ready && setup.engine !== "unsupported" && (!failure || failure.retryable) && <button className="setup-engine-button" disabled={blocked} onClick={() => { setCopyState(""); void install(); }}>{failure ? "Retry engine setup" : setup.engine === "notInstalled" ? "Set up engine" : "Repair engine"}</button>}
    {ready && <p className="engine-success">The installed engine passed verification. Continue to your receiving address.</p>}
    {progress?.state === "ready" && !ready && !running && !failure && <p className="field-help">Installation finished. Check setup again to confirm the current installed status.</p>}
    {!running && !ready && progress?.state === "ready" && <button className="text-action" onClick={() => void provisioning.recheck()}>Check setup again</button>}
    {failure && <button className="text-action engine-copy" onClick={() => void copy()}>Copy engine diagnostics</button>}
    <span className="engine-copy-state" role="status">{copyState}</span>
    </div>
    <details className="engine-technical" ref={technicalElement}><summary>Technical information & diagnostics</summary>
      {failure && <section><h3>Last installation attempt</h3><dl className="technical-facts"><div><dt>Category</dt><dd>{failure.category}</dd></div><div><dt>Operation</dt><dd>{failure.operation ?? "Not reported by this build"}</dd></div><div><dt>Path category</dt><dd>{failure.pathCategory ?? "See diagnostic evidence"}</dd></div><div className="fact-wide"><dt>Evidence</dt><dd>{failure.technical}</dd></div><div className="fact-wide"><dt>Recovery</dt><dd>{failure.message}</dd></div></dl></section>}
      <section><h3>Verification & storage</h3><dl className="technical-facts"><div><dt>Release</dt><dd>XMRig {setup.engineVersion} · Windows x64</dd></div><div><dt>Trust checks</dt><dd>Signed manifest + SHA-256</dd></div><div className="fact-wide"><dt>Install directory</dt><dd><code>%LOCALAPPDATA%\Ember\miners\xmrig\{setup.engineVersion}</code></dd></div><div className="fact-wide"><dt>Repair safety</dt><dd>Staging stays beside the version directory. A failed repair preserves the previous installation.</dd></div></dl></section>
      <p>Security software interference is confirmed only when Windows supplies a specific blocking error. Other file errors do not establish that cause.</p><a href="https://github.com/xmrig/xmrig" target="_blank" rel="noreferrer">XMRig source and license ↗</a>{!failure && <button className="text-action" onClick={() => void copy()}>Copy engine diagnostics</button>}
    </details>
  </div>;
}

const recoveryCopy: Record<string, { title: string; next: string }> = {
  network: { title: "Download interrupted", next: "Check your internet connection, then retry setup." },
  releaseUnavailable: { title: "Release file unavailable", next: "Retry later. Copy diagnostics if GitHub continues to reject the download." },
  signature: { title: "Release verification stopped", next: "Nothing was accepted. Check your device date, then retry. Copy diagnostics if this repeats." },
  integrity: { title: "Integrity check failed", next: "Nothing was accepted. Retry the verified download." },
  extraction: { title: "Unpacking stopped", next: "Check available storage, then retry. Copy diagnostics if this repeats." },
  filesystem: { title: "Installation could not finish", next: "Retry setup. If it repeats, copy engine diagnostics to identify the file operation that failed." },
  installationMetadata: { title: "Verification record needs repair", next: "Retry setup to repair the engine and its verification record." },
  securitySoftware: { title: "Windows reported a security block", next: "Review Windows Security protection history. Retry only after the reported issue is resolved." },
  unsupported: { title: "Engine unavailable on this device", next: "This engine requires Windows on an x64 processor." },
  active: { title: "Engine is in use", next: "Stop mining or the integration test, then retry setup." },
  internal: { title: "Engine setup stopped", next: "Retry setup. Copy diagnostics if this repeats." },
};
