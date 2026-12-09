import { deviceStatusPresentation } from "../deviceStatus.mjs";
import { DesktopTowerIcon } from "@phosphor-icons/react/dist/csr/DesktopTower";

export function ThisDeviceStatus({ deviceName, cpuPercent, miningState, statusUnavailable = false, statusLabel, compact = false }: { deviceName: string | null; cpuPercent: number | null; miningState: string | null; statusUnavailable?: boolean; statusLabel?: string; compact?: boolean }) {
  const presentation = deviceStatusPresentation(miningState);
  const isStaleKnownState = statusUnavailable && miningState !== "unavailable" && miningState !== null;
  const label = isStaleKnownState ? `${statusLabel ?? presentation.label} · updates delayed` : statusLabel ?? presentation.label;
  const tone = label.startsWith("Checking") ? "pending" : isStaleKnownState && presentation.tone === "positive" ? "pending" : presentation.tone;
  const cpu = cpuPercent !== null && Number.isFinite(cpuPercent) && cpuPercent >= 0 && cpuPercent <= 100 ? Math.round(cpuPercent) : null;
  return (
    <section className="device-status" aria-label={compact ? `This device${deviceName ? ` · ${deviceName}` : ""} · ${label} · CPU ${cpu === null ? "unavailable" : `${cpu}%`}` : "This device status"} title={compact ? `${deviceName ?? "This device"} · ${label} · CPU ${cpu === null ? "unavailable" : `${cpu}%`}` : undefined} aria-live="polite">
      <div className="device-status-copy">
        <span className="device-status-title"><DesktopTowerIcon weight="duotone" aria-hidden="true" />This device</span>
        {deviceName && <span className="device-name" title={deviceName}>{deviceName}</span>}
        <span className={`device-status-state${tone === "positive" ? " is-positive" : ""}${tone === "pending" ? " is-pending" : ""}${tone === "attention" ? " is-attention" : ""}`}><span className="device-status-led" aria-hidden="true" />{label}</span>
        <span className="device-cpu"><span>Device CPU</span><strong>{cpu === null ? "Unavailable" : `${cpu}%`}</strong></span>
        <span className="device-cpu-meter" aria-hidden="true"><span style={{ width: `${cpu ?? 0}%` }} /></span>
      </div>
    </section>
  );
}
