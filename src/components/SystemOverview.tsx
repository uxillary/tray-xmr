import type { SystemSnapshot } from "../types/system";
import { CpuIcon } from "@phosphor-icons/react/dist/csr/Cpu";
import { MemoryIcon } from "@phosphor-icons/react/dist/csr/Memory";
import { CursorIcon } from "@phosphor-icons/react/dist/csr/Cursor";
import { ClockIcon } from "@phosphor-icons/react/dist/csr/Clock";
import { DesktopIcon } from "@phosphor-icons/react/dist/csr/Desktop";
import { InstrumentMotif, SegmentedMeter } from "./InstrumentMotif";

const GIB = 1024 ** 3;

export function formatBytesAsGb(bytes: number | null) {
  if (bytes === null) return null;
  const value = bytes / GIB;
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value)} GB`;
}

export function formatDuration(seconds: number | null) {
  if (seconds === null) return null;
  if (seconds < 60) return "Under 1m";
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function SystemOverview({ snapshot }: { snapshot: SystemSnapshot | null }) {
  const cpuPercent = formatPercent(snapshot?.cpu.usagePercent ?? null);
  const usedMemory = formatBytesAsGb(snapshot?.memory.usedBytes ?? null);
  const totalMemory = formatBytesAsGb(snapshot?.memory.totalBytes ?? null);
  const memoryPercent = formatPercent(snapshot?.memory.usagePercent ?? null);
  const idle = snapshot?.activity.idleSeconds ?? null;

  return (
    <section className="system-awareness" aria-labelledby="system-awareness-title">
      <p className="system-heading" id="system-awareness-title"><DesktopIcon aria-hidden="true" /><strong>{snapshot?.deviceName ?? "This device"}</strong><span>Local observations</span></p>
      <div className="system-grid">
        <SystemDetail label="Processor" value={cpuPercent ?? "Unavailable"} detail={snapshot?.cpu.model ?? "Processor model unavailable"} note={countLabel(snapshot?.cpu.logicalProcessors ?? null)} usage={snapshot?.cpu.usagePercent ?? null} />
        <SystemDetail label="Memory" value={memoryPercent ?? "Unavailable"} detail={usedMemory && totalMemory ? `${usedMemory} / ${totalMemory} in use` : "Memory capacity unavailable"} usage={snapshot?.memory.usagePercent ?? null} />
        {snapshot?.power.source !== "notApplicable" && <SystemDetail label="Power" value={powerLabel(snapshot)} detail={batteryLabel(snapshot)} />}
        <SystemDetail label="Activity" value={activityLabel(snapshot)} detail={activityDetail(snapshot, idle)} />
        <SystemDetail label="Device uptime" value={formatDuration(snapshot?.uptimeSeconds ?? null) ?? "Unavailable"} detail="Since Windows started" />
        <SystemDetail label="Windows" value={snapshot?.os ?? "Unavailable"} detail="Operating system" />
      </div>
      <details className="device-technical"><summary>Device reporting details</summary><dl className="diagnostics-facts"><div><dt>Power source</dt><dd>{snapshot?.power.source === "notApplicable" ? "No system battery" : powerLabel(snapshot)}</dd></div><div><dt>Usage readings</dt><dd>Whole device; includes other applications.</dd></div><div><dt>Temperature & watts</dt><dd>Not reported by this device source.</dd></div></dl></details>
    </section>
  );
}

function formatPercent(value: number | null) {
  return value === null || !Number.isFinite(value) || value < 0 || value > 100 ? null : `${Math.round(value)}%`;
}

function countLabel(count: number | null) {
  if (count === null) return "Processor count unavailable";
  return `${count} logical processor${count === 1 ? "" : "s"}`;
}

function powerLabel(snapshot: SystemSnapshot | null) {
  if (!snapshot) return "Unavailable";
  switch (snapshot.power.source) {
    case "external": return "External power";
    case "battery": return "On battery";
    case "notApplicable": return "No system battery";
    case "unknown": return "Unavailable";
  }
}

function batteryLabel(snapshot: SystemSnapshot | null) {
  const percent = snapshot?.power.batteryPercent;
  return percent === null || percent === undefined ? "Reported by Windows" : `${percent}% charge`;
}

function activityLabel(snapshot: SystemSnapshot | null) {
  switch (snapshot?.activity.state) {
    case "active": return "Active";
    case "idle": return "Idle";
    default: return "Unavailable";
  }
}

function activityDetail(snapshot: SystemSnapshot | null, idle: number | null) {
  if (snapshot?.activity.state === "idle") return `Idle for ${formatDuration(idle) ?? "an unknown time"}`;
  if (snapshot?.activity.state === "active") return "Recent input";
  return "Activity status unavailable";
}

function SystemDetail({ label, value, detail, note, usage }: { label: string; value: string; detail: string; note?: string; usage?: number | null }) {
  const icons = { Processor: <CpuIcon />, Memory: <MemoryIcon />, Power: <InstrumentMotif kind="power" />, Activity: <CursorIcon />, "Device uptime": <ClockIcon />, Windows: <DesktopIcon /> };
  return <article className={`system-detail${usage !== undefined ? " system-detail--instrument" : ""}`}><h3><span aria-hidden="true">{icons[label as keyof typeof icons]}</span>{label}</h3><strong title={value}>{value}</strong>{usage !== undefined && <SegmentedMeter value={usage} label={`${label} utilisation`} />}<p>{detail}</p>{note && <small>{note}</small>}</article>;
}

export function systemMetric(snapshot: SystemSnapshot | null) {
  const cpu = formatPercent(snapshot?.cpu.usagePercent ?? null);
  const used = formatBytesAsGb(snapshot?.memory.usedBytes ?? null);
  const total = formatBytesAsGb(snapshot?.memory.totalBytes ?? null);
  return {
    value: cpu ? `${cpu} CPU` : "Unavailable",
    detail: used && total ? `${used} / ${total} memory` : "Memory unavailable",
  };
}
