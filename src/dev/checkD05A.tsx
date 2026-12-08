import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import App from "../App";

export async function checkD05A(host: HTMLElement) {
  const saved = localStorage.getItem("ember.preferences");
  const url = window.location.href;
  localStorage.removeItem("ember.preferences");
  window.history.replaceState(null, "", "#/");
  let native = { version: 1, rememberWindow: false, minimiseToTray: false, closeBehaviour: "tray" };
  let reject = false;
  const calls: string[] = [];
  const mock = (async (command: string, args?: { preferences: typeof native }) => {
    calls.push(command);
    if (command === "application_preferences") return { preferences: native, storageError: null };
    if (command === "update_application_preferences") { if (reject) throw Error(); native = args!.preferences; return { preferences: native, storageError: null }; }
    if (command === "mining_events") return [];
    if (command === "quit_application") throw Error("fixture stopping failure");
    return null;
  }) as typeof invoke;
  const root = createRoot(host);
  const wait = () => new Promise(resolve => setTimeout(resolve, 60));
  let checks = 0;
  const check = (value: unknown, label: string) => { if (!value) throw Error(`D05A: ${label}`); checks++; };
  const button = (label: string) => Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find(b => b.textContent === label)!;
  const select = async (index: number, value: string) => {
    const element = host.querySelectorAll<HTMLSelectElement>("#settings-view-appearance select")[index];
    element.value = value; element.dispatchEvent(new Event("change", { bubbles: true })); await wait();
  };
  try {
    root.render(<App invokeCommand={mock} />); await wait(); await wait();
    check(host.querySelector(".living-core"), "workshop mounted by default");
    host.querySelector<HTMLButtonElement>('[aria-label="Settings"]')!.click(); await wait();
    check(!host.querySelector<HTMLElement>("#settings-view-general")!.hidden, "General is initial Settings destination");
    check(host.querySelectorAll(".settings-nav button").length === 5, "five functional Settings destinations");
    button("Appearance").click(); await wait();
    await select(0, "compact"); check(host.querySelector(".is-sidebar-collapsed"), "sidebar choice applies");
    await select(1, "compact"); check(host.querySelector(".is-compact-density"), "density applies");
    await select(2, "system"); check(host.querySelector(".is-reduced-motion"), "OS reduced motion overrides System");
    host.querySelector<HTMLInputElement>('#settings-view-appearance input')!.click(); await wait();
    host.querySelector<HTMLButtonElement>('[aria-label="Home"]')!.click(); await wait();
    check(!host.querySelector(".living-core"), "hidden workshop is unmounted");
    check(host.querySelector(".mining-toolbar-host"), "essential control host remains");
    host.querySelector<HTMLButtonElement>('[aria-label="Settings"]')!.click(); await wait(); button("General").click(); await wait();
    const general = () => host.querySelector<HTMLElement>("#settings-view-general")!;
    general().querySelector<HTMLInputElement>('input')!.click(); await wait(); check(native.rememberWindow, "native save acknowledged");
    reject = true; general().querySelectorAll<HTMLInputElement>('input')[1].click(); await wait();
    check(!general().querySelectorAll<HTMLInputElement>('input')[1].checked && general().textContent!.includes("previous behaviour remains"), "failed native save keeps previous behaviour and explains failure");
    reject = false;
    button("Reset preferences…").click(); await wait();
    check(button("Confirm reset preferences"), "reset requires explicit scoped confirmation");
    button("Confirm reset preferences").click(); await wait();
    check(!native.rememberWindow && native.closeBehaviour === "tray", "reset restores native defaults");
    const appearance = JSON.parse(localStorage.getItem("ember.preferences")!);
    check(appearance.sidebar === "expanded" && appearance.density === "comfortable" && appearance.workshopVisible, "reset restores appearance defaults");
    button("Stop and quit Ember").click(); await wait(); check(general().textContent!.includes("Use Stop"), "failed quit presents recovery");
    check(!calls.some(c => ["start_mining", "update_mining_setup", "provision_xmrig"].includes(c)), "preferences do not start mining or alter setup");
    return `PASS ${checks} D05A preference interactions`;
  } finally {
    root.unmount(); window.history.replaceState(null, "", url);
    if (saved === null) localStorage.removeItem("ember.preferences"); else localStorage.setItem("ember.preferences", saved);
  }
}
