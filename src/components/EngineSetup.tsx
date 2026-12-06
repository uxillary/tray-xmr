import { useEffect, useRef, useState } from "react";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { ShieldCheckIcon } from "@phosphor-icons/react/dist/csr/ShieldCheck";
import type { MiningReadiness } from "./MiningSetup";

type Failure = { category: string; message: string; technical: string; retryable: boolean };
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
    } catch { setCopyState("Clipboard unavailable. Select and copy the technical information below."); }
  }
  return <div className="engine-setup">
    <p className="step-description">XMRig is the engine that performs mining on your computer. Ember installs a pinned official release and verifies its signature and integrity before use.</p>
    <div className={`engine-status${ready ? " is-ready" : ""}`}>
      <ShieldCheckIcon aria-hidden="true" /><div><strong>XMRig {setup.engineVersion}</strong><span role="status">{running ? progress ? labels[progress.state] : "Requesting engine setup…" : ready ? "Verified and ready" : failure ? "Installation needs attention" : setup.engine === "unsupported" ? "Unavailable on this device" : setup.engine === "notInstalled" ? "Not installed" : "Engine needs attention"}</span></div>
    </div>
    {running && <progress aria-label={progress ? labels[progress.state] : "Requesting engine setup"} />}
    {failure ? <div className="engine-failure" ref={failureElement} tabIndex={-1} role="alert">{ready && <strong>Last setup attempt</strong>}<p>{failure.message}</p></div> : !ready && setup.engineIssue && <p className="field-help">{setup.engineIssue}</p>}
    {!running && !ready && setup.engine !== "unsupported" && (!failure || failure.retryable) && <button className="setup-engine-button" disabled={blocked} onClick={() => { setCopyState(""); void install(); }}>{failure ? "Retry engine setup" : setup.engine === "notInstalled" ? "Set up engine" : "Repair engine"}</button>}
    {ready && <p className="engine-success">The installed engine passed verification. Continue to your receiving address.</p>}
    {progress?.state === "ready" && !ready && !running && !failure && <p className="field-help">Installation finished. Check setup again to confirm the current installed status.</p>}
    {!running && !ready && progress?.state === "ready" && <button className="text-action" onClick={() => void provisioning.recheck()}>Check setup again</button>}
    <p className="field-help">Installation does not start mining. If Windows reports a security block, review its notification yourself; Ember does not change security settings.</p>
    <details className="engine-technical"><summary>Technical information & diagnostics</summary><p>Official pinned release · Windows x64 · signed checksum manifest · SHA-256 archive and installed executable checks.</p><p>Local storage: %LOCALAPPDATA%\Ember\miners\xmrig\{setup.engineVersion}. Staging stays beside the version directory; a failed repair preserves the previous installation.</p>{failure && <><p>Category: <strong>{failure.category}</strong></p><p>{failure.technical}</p></>}<p>Security software interference is confirmed only when Windows supplies a specific blocking error. Other file errors do not establish that cause.</p><a href="https://github.com/xmrig/xmrig" target="_blank" rel="noreferrer">XMRig source and license</a><button className="text-action" onClick={() => void copy()}>Copy engine diagnostics</button><span role="status">{copyState}</span></details>
  </div>;
}
