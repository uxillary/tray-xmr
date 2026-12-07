import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import type { invoke } from "@tauri-apps/api/core";
import App from "../App";
import type { MiningReadiness, MiningSessionStatus } from "../components/MiningSetup";

/** In-memory command boundary. No download, native process or mining is possible. */
export async function checkD04D(host: HTMLElement, fixture: MiningSessionStatus, configured: MiningReadiness) {
  const root = createRoot(host);
  const originalUrl = window.location.href;
  const wait = () => new Promise((resolve) => window.setTimeout(resolve, 65));
  let checks = 0, attempts = 0, writes = 0;
  let copied = "";
  let clipboardUnavailable = false;
  const clipboardBefore = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { if (clipboardUnavailable) throw new Error("clipboard unavailable"); copied = text; } } });
  const check = (ok: unknown, label: string) => { if (!ok) throw new Error(`D04D: ${label}`); checks++; };
  let setup: MiningReadiness = { ...configured, engine: "notInstalled", walletMasked: null, pool: null, profile: null, threads: null, acknowledged: false, ready: false, startAllowed: false, checks: [{ id: "engine", label: "Engine", passed: false }] };
  const session = { ...fixture, state: "notConfigured", processId: null, telemetry: null, startupStage: null, error: null };
  let send: (state: { state: string }) => void = () => {};
  let resolveInstall: () => void = () => {};
  let rejectInstall: (failure: unknown) => void = () => {};
  let resolveReview: () => void = () => {};
  const failure = { category: "filesystem", message: "Ember could not access its local engine files.", technical: "Windows error code: 2. Operation: hash extracted executable. Path category: staged executable.", operation: "hash extracted executable", pathCategory: "staged executable", retryable: true };
  const mock = (async (command: string, args: { onProgress: { onmessage: typeof send }; change: { kind: string; value: unknown } }) => {
    if (command === "system_snapshot") return null;
    if (command === "mining_readiness") return setup;
    if (command === "mining_status") return session;
    if (command === "mining_events") return [];
    if (command === "provision_xmrig") {
      attempts++;
      send = args.onProgress.onmessage;
      return new Promise<void>((resolve, reject) => { resolveInstall = resolve; rejectInstall = reject; });
    }
    if (command === "update_mining_setup") {
      writes++;
      const { kind, value } = args.change;
      if (kind === "acknowledge") await new Promise<void>((resolve) => { resolveReview = resolve; });
      if (kind === "wallet" && value === "invalid-public-address") throw "Enter a valid public receiving address";
      if (kind === "pool" && (value as { host: string }).host === "invalid host") throw "Enter a pool host or IP";
      if (kind === "wallet") setup = { ...setup, walletMasked: "48…saved" };
      if (kind === "pool") setup = { ...setup, pool: value as MiningReadiness["pool"] };
      if (kind === "profile") setup = { ...setup, profile: value as MiningReadiness["profile"], threads: 4 };
      setup = { ...setup, revision: setup.revision + 1, acknowledged: kind === "acknowledge", checks: [
        { id: "engine", label: "Engine", passed: setup.engine === "ready" }, { id: "wallet", label: "Wallet", passed: !!setup.walletMasked }, { id: "pool", label: "Pool", passed: !!setup.pool }, { id: "profile", label: "Power", passed: !!setup.profile },
      ] };
      setup.ready = setup.acknowledged && setup.checks.every((c) => c.passed);
      setup.startAllowed = setup.ready;
      return setup;
    }
    throw new Error(`D04D unexpected command: ${command}`);
  }) as typeof invoke;
  const button = (text: string, selector = "button") => Array.from(host.querySelectorAll<HTMLButtonElement>(selector)).find((b) => b.textContent?.includes(text))!;
  const step = () => host.querySelector(".setup-step:not([hidden])")?.getAttribute("aria-labelledby");
  const fill = (selector: string, value: string) => {
    const input = host.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
    Object.getOwnPropertyDescriptor(input.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  try {
    window.history.replaceState(null, "", "#/home");
    root.render(<StrictMode><App invokeCommand={mock} reducedMotion /></StrictMode>);
    await wait(); await wait();
    button("Set up Ember").click(); await wait();
    check(step() === "step-engine", "first run begins with Engine");
    check(host.querySelector('[aria-current="step"]')?.textContent?.includes("Engine"), "current stage is announced");
    check(!host.querySelector(".setup-stage-content .setup-stage-actions") && !!host.querySelector(".workspace-setup > footer"), "actions remain outside the scrolling content");
    button("Wallet", ".setup-step-nav button").click(); await wait();
    check(document.activeElement?.id === "step-wallet", "stage navigation focuses the visible heading");
    check(button("Save wallet &").disabled, "empty wallet cannot be saved");
    button("Review", ".setup-step-nav button").click(); await wait();
    check(button("Confirm review").disabled && host.querySelector<HTMLInputElement>(".review-checkbox input")?.disabled, "intentional review navigation never implies incomplete setup is ready");
    check(host.querySelectorAll('.review-summary > div[data-complete="false"]').length === 4 && !host.querySelector(".review-summary")?.textContent?.includes("Settings validated locally"), "incomplete summary names missing requirements without claiming validation");
    button("Wallet", ".setup-step-nav button").click(); await wait();
    fill("#wallet-address", "  invalid-public-address  "); await wait();
    check(host.querySelector<HTMLTextAreaElement>("#wallet-address")?.value === "invalid-public-address", "pasted whitespace is trimmed");
    button("Save wallet &").click(); await wait();
    check(step() === "step-wallet" && document.activeElement?.id === "wallet-address" && host.querySelector("#wallet-address")?.getAttribute("aria-invalid") === "true", "rejected wallet stays in draft with focused validation");
    button("Settings", ".primary-nav button").click(); await wait(); button("Mining setup", ".primary-nav button").click(); await wait();
    check(host.querySelector<HTMLTextAreaElement>("#wallet-address")?.value === "invalid-public-address", "failed wallet draft survives destinations");
    const viewport = host.querySelector<HTMLElement>(".setup-stage-content")!;
    viewport.scrollTop = 420;
    host.querySelector<HTMLDetailsElement>(".setup-details")!.open = true;
    button("Pool", ".setup-step-nav button").click(); await wait();
    check(viewport.scrollTop === 0 && document.activeElement?.id === "step-pool", "new stage resets central scrolling and focuses its introduction");
    check(!host.querySelector<HTMLDetailsElement>(".setup-details")!.open, "technical setup details close on stage navigation");
    fill("#pool-address", "draft.pool.example"); fill("#pool-port", "4444"); await wait();
    button("Engine", ".setup-step-nav button").click(); await wait();
    const beforeInstallWrites = writes;
    button("Set up engine").click(); await wait();
    check(attempts === 1 && !!host.querySelector("progress:not([value])") && host.textContent!.includes("Requesting engine setup"), "pending command is indeterminate with no invented stage");
    check(button("Continue").disabled && Array.from(host.querySelectorAll<HTMLButtonElement>(".setup-step-nav button")).every((b) => b.disabled), "stage controls wait for native completion");
    for (const [state, label] of [["preparing", "Preparing installation"], ["downloading", "Downloading release files"], ["verifying", "Verifying release files"], ["installing", "Installing verified engine"]]) {
      send({ state }); await wait(); check(host.querySelector(".engine-status")!.textContent!.includes(label), `native ${state} label`);
    }
    rejectInstall(failure); await wait();
    check(attempts === 1 && !!button("Retry engine setup") && !host.querySelector(".setup-error-banner") && host.querySelectorAll(".engine-failure[role=alert]").length === 1, "failure has one actionable error and no save banner");
    check(document.activeElement === host.querySelector(".engine-failure"), "installation failure receives focus in the stage viewport");
    check(host.querySelector(".engine-technical")!.textContent!.includes("filesystem") && host.querySelector(".engine-technical")!.textContent!.includes("hash extracted executable") && host.querySelector(".engine-technical")!.textContent!.includes("staged executable"), "operation and path category are grouped in technical diagnostics");
    check(!host.querySelector(".engine-failure")!.textContent!.includes("Windows error code") && button("Continue").disabled && !button("Copy engine diagnostics").closest("details"), "failure is concise, blocks Continue and offers direct diagnostic copy");
    host.querySelector<HTMLDetailsElement>(".engine-technical")!.open = true;
    button("Copy engine diagnostics").click(); await wait();
    check(copied.includes("filesystem") && copied.includes("hash extracted executable") && copied.includes("Windows error code: 2") && !copied.includes("invalid-public-address") && !copied.includes("draft.pool.example") && host.textContent!.includes("Diagnostic information copied"), "engine copy includes safe operation evidence and excludes configuration drafts");
    clipboardUnavailable = true;
    host.querySelector<HTMLDetailsElement>(".engine-technical")!.open = false;
    button("Copy engine diagnostics").click(); await wait();
    check(host.querySelector<HTMLDetailsElement>(".engine-technical")!.open && host.textContent!.includes("Clipboard unavailable"), "copy failure exposes selectable technical evidence");
    clipboardUnavailable = false;
    check(writes === beforeInstallWrites, "provisioning never saves configuration");
    button("Home", ".primary-nav button").click(); await wait();
    check(!!button("Recover engine setup"), "first-run Home preserves installation recovery route");
    button("Recover engine setup").click(); await wait();
    button("Retry engine setup").click(); await wait();
    check(attempts === 2 && !host.querySelector(".engine-failure"), "explicit retry starts exactly one fresh operation");
    setup = { ...setup, engine: "ready", checks: [{ id: "engine", label: "Engine", passed: true }] };
    send({ state: "ready" }); resolveInstall(); await wait();
    check(host.querySelector(".engine-status")!.textContent!.includes("Verified and ready") && !button("Continue").disabled, "successful native install and readiness enable Continue");
    button("Continue").click(); await wait();
    check(step() === "step-wallet" && host.querySelector<HTMLTextAreaElement>("#wallet-address")!.value === "invalid-public-address", "engine completion preserves wallet draft");
    fill("#wallet-address", "public-fixture-address"); await wait(); button("Save wallet &").click(); await wait();
    check(step() === "step-pool" && host.querySelector<HTMLInputElement>("#pool-address")!.value === "draft.pool.example", "wallet save advances and pool draft survives");
    fill("#pool-address", "invalid host"); await wait(); button("Save pool &").click(); await wait();
    check(step() === "step-pool" && document.activeElement?.id === "pool-address" && host.querySelector("#pool-address")?.getAttribute("aria-invalid") === "true", "pool validation keeps the draft and focuses the rejected field");
    check(host.querySelector("#pool-address")?.getAttribute("aria-describedby")?.includes("pool-error") && host.querySelector("#pool-error")?.getAttribute("role") === "alert", "pool error is directly associated with its controls");
    fill("#pool-address", "draft.pool.example"); await wait();
    button("Save pool &").click(); await wait(); button("Quiet").click(); await wait();
    check(step() === "step-review" && button("Confirm review").disabled, "review requires explicit consent");
    check(!!host.querySelector(".review-contribution .developer-wallet") && !host.querySelector("details .developer-wallet") && host.textContent!.includes("not a guaranteed reward share") && host.textContent!.includes("1% upstream donation"), "material contribution terms stay outside technical disclosures");
    host.querySelector<HTMLInputElement>(".review-checkbox input")!.click(); await wait(); button("Confirm review").click(); await wait();
    check(button("Confirming review").disabled && !setup.ready && host.querySelector(".workspace-setup")?.getAttribute("aria-busy") === "true", "confirmation remains pending and unavailable until native acknowledgement resolves");
    resolveReview(); await wait();
    check(setup.ready && !!button("Finish setup"), "review completes existing readiness contract");
    button("Finish setup").click(); await wait(); button("Mining setup", ".primary-nav button").click(); await wait();
    check(step() === "step-review" && !!button("Finish setup"), "configured return does not repeat Engine");
    return `PASS · ${checks} D04D provisioning and guided setup interaction checks`;
  } finally {
    root.unmount(); window.history.replaceState(null, "", originalUrl);
    if (clipboardBefore) Object.defineProperty(navigator, "clipboard", clipboardBefore);
    else Reflect.deleteProperty(navigator, "clipboard");
  }
}
