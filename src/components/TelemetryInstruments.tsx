import { useEffect, useId, useState } from "react";
import { DEVICE_FRESH_MS, hardwareReading, submissionReading, pingReading, hugePagesReading, type InstrumentSnapshot } from "../telemetryInstruments.mjs";
import { useFeedbackStyle, useSharedFeedback } from "../hooks/useResultFeedback";
import { miningTelemetryViewModel } from "../miningTelemetry.mjs";
import type { MiningReadiness } from "./MiningSetup";
import type { SystemSnapshot } from "../types/system";
import "./TelemetryInstruments.css";

export function InstrumentNumber({ value, unit }: { value: string; unit?: string }) {
  return <><span>{value}</span>{unit && <small>{unit}</small>}</>;
}

/** Segment fill is a displayed proportion, never a fabricated time series. */
export function SegmentMeter({ value, label, tone = "amber", muted = false }: { value: number | null; label: string; tone?: "amber" | "success"; muted?: boolean }) {
  const valid = value !== null && Number.isFinite(value) && value >= 0 && value <= 1;
  return <svg className={`instrument-segments${muted ? " is-muted" : ""}`} data-tone={tone} viewBox="0 0 240 16" preserveAspectRatio="none" role="img" aria-label={valid ? label : `${label} · unavailable`}>
    {Array.from({ length: 24 }, (_, i) => <rect key={i} x={i * 10} y="2" width="7" height="12" rx="1" className={valid && (i + .5) / 24 <= value! ? "is-filled" : undefined} />)}
  </svg>;
}

export function SubmissionInstrument({ snapshot, compact = false }: { snapshot: InstrumentSnapshot; compact?: boolean }) {
  const shared = useSharedFeedback();
  const pulse = snapshot.freshness === "fresh" && shared?.destination === snapshot.scope?.destination ? shared : null;
  const style = useFeedbackStyle(pulse);
  const [mode, setMode] = useState<"process" | "session">("process");
  const id = useId();
  const reading = submissionReading(snapshot, mode);
  const { accepted, rejected, ratio } = reading;
  const historical = snapshot.freshness === "historical";
  const lastReported = !!snapshot.telemetry && snapshot.freshness !== "fresh";
  const format = (value: number | null) => value?.toLocaleString() ?? "—";
  return <section className={`submission-instrument${compact ? " is-compact operation-work" : " insights-results"}`} data-reading-state={snapshot.freshness} data-success={reading.successful || undefined} aria-label={`${reading.scopeLabel} submissions · ${reading.destinationLabel} · ${snapshot.label}`}>
    {!compact && <div className="instrument-heading"><h3>Submissions</h3><span className="instrument-state">{snapshot.label}</span></div>}
    {!compact && <div className="submission-scope" role="group" aria-label="Submission scope"><button type="button" aria-pressed={mode === "process"} onClick={() => setMode("process")}>Engine process</button><button type="button" aria-pressed={mode === "session"} disabled={!snapshot.scope?.miningSessionId} onClick={() => setMode("session")}>Observed session</button></div>}
    <div className="submission-counts">
      <span><span><i className="submission-contact" aria-hidden="true" />{lastReported ? "Last accepted" : "Accepted"}</span><strong>{format(accepted)}{pulse && pulse.accepted > 0 && <small key={pulse.id} className="observed-increase" data-tone="accepted" style={style} title={`Newly observed · ${reading.destinationLabel}`}>+{format(pulse.accepted)}</small>}</strong></span>
      <span className={rejected !== null && rejected > 0 ? "has-rejections" : ""}><span>{lastReported ? "Last rejected" : "Rejected"}</span><strong>{format(rejected)}{pulse && pulse.rejected > 0 && <small key={pulse.id} className="observed-increase" data-tone="notice" style={style} title={`Newly observed · ${reading.destinationLabel}`}>+{format(pulse.rejected)}</small>}</strong></span>
      {!compact && <span className="submission-quality"><span>{mode === "session" ? "Observed acceptance" : "Acceptance"}</span><strong aria-label={ratio === null ? "Acceptance unavailable" : `${(ratio * 100).toFixed(1)}% acceptance`}><InstrumentNumber value={ratio === null ? "—" : (ratio * 100).toFixed(1)} unit={ratio === null ? undefined : "%"} /></strong></span>}
    </div>
    {!compact && <svg className="results-proportion submission-track" viewBox="0 0 1000 14" preserveAspectRatio="none" role="img" aria-label={ratio === null ? "Acceptance ratio unavailable" : `${(ratio * 100).toFixed(1)} percent accepted; ${((1 - ratio) * 100).toFixed(1)} percent rejected`}>
      <rect className="submission-track-base" width="1000" height="14" />
      {ratio !== null && <><rect className="results-accepted" width={ratio * 1000} height="14" /><rect className="results-rejected" x={ratio * 1000} width={(1 - ratio) * 1000} height="14" /></>}
      {Array.from({ length: 39 }, (_, i) => <path key={i} className="submission-track-cut" d={`M${(i + 1) * 25} 0v14`} />)}
    </svg>}
    <p className="instrument-context">{compact ? historical ? "Last engine process" : "Engine process" : reading.scopeLabel} · {reading.destinationLabel}</p>
    {!compact && <details className="instrument-note"><summary aria-controls={id}>{mode === "process" ? "Process scope & quality" : "Observed work scope"}</summary><div id={id}>
      <p>{format(accepted)} accepted · {format(rejected)} rejected. {accepted === 0 && rejected === 0 ? "No submissions reported yet." : accepted === null || rejected === null ? "Both response counts are required." : ratio === null ? "Submission quality unavailable." : "Accepted ÷ (accepted + rejected)."}</p>
      <p>{mode === "session" ? "Observed increases for this destination across the explicit session. Initial baselines and unobserved work are excluded; this is a partial set of responses." : "Counters reset on engine restart, including contribution switches. Activity includes earlier processes."} Submission responses are not wallet earnings.</p>
      {!reading.reliable && <p>Counter association is uncertain. Quality and success indicators are suppressed.</p>}
    </div></details>}
  </section>;
}

export function ConnectionInstrument({ snapshot, compact = false }: { snapshot: InstrumentSnapshot; compact?: boolean }) {
  const shared = useSharedFeedback();
  const pulse = snapshot.freshness === "fresh" && shared?.destination === snapshot.scope?.destination ? shared : null;
  const style = useFeedbackStyle(pulse);
  const pool = snapshot.telemetry?.poolConnection;
  const fresh = snapshot.freshness === "fresh";
  const state = fresh ? pool?.state ?? "unavailable" : "unconfirmed";
  const reported = pool?.state === "connected" ? "Connected" : pool?.state === "disconnected" ? "Disconnected" : "Unavailable";
  const label = fresh ? reported : pool ? `Last reported · ${reported}` : "Unavailable";
  const ping = pingReading(pool?.pingMs);
  return <section className={`connection-instrument pool-route--${state}${compact ? " is-compact" : ""}`} data-reading-state={snapshot.freshness} aria-label={`This PC to pool. Pool status: ${label}`}>
    <div className="instrument-heading"><h3>Pool link</h3>{!compact && <span className="instrument-state">{snapshot.label}</span>}</div>
    <div className="connection-route" aria-hidden="true"><svg viewBox="0 0 220 38"><path className="connection-terminal" d="M2 4h26v21H2zM10 33h10M15 25v8M191 4h26v12h-26zM191 22h26v12h-26zM197 10h3M197 28h3" /><path className="connection-wire" d="M39 19h141" /><path className="connection-contact" d="M105 14h10v10h-10z" />{pulse && <circle key={pulse.id} className="connection-feedback" data-tone={pulse.rejected ? "notice" : "accepted"} style={style} cx="110" cy="19" r="12" />}</svg><span>This PC</span><span>Pool</span></div>
    <div className="connection-reading"><strong>{label}</strong><span title={ping.help}>{fresh ? "" : pool ? "Last · " : ""}{ping.label}</span></div>
    {fresh && state === "disconnected" && <p className="instrument-health-note">Check your network and saved pool address in Mining setup.</p>}
    {!compact && <p className="instrument-context connection-endpoint">{pool?.endpoint ?? "Pool endpoint unavailable"}</p>}
    {!compact && <details className="instrument-note"><summary>Connection detail</summary><p>{pool?.endpoint ?? "No pool snapshot"} · {pool?.tlsVersion ?? "TLS unavailable"} · {pool?.algorithm ?? "Algorithm unavailable"}. {ping.help}</p></details>}
  </section>;
}

export function HardwareInstrument({ setup, snapshot, device = null, compact = false }: { setup: MiningReadiness | null; snapshot: InstrumentSnapshot; device?: SystemSnapshot | null; compact?: boolean }) {
  const [, expire] = useState(0);
  useEffect(() => {
    const stamp = device?.sampledAtUnixMs;
    if (!stamp || stamp > Date.now()) return;
    const delay = stamp + DEVICE_FRESH_MS + 1 - Date.now();
    if (delay <= 0) return;
    const timer = window.setTimeout(() => expire(n => n + 1), delay);
    return () => window.clearTimeout(timer);
  }, [device]);
  const allocation = miningTelemetryViewModel(null, setup);
  const readings = hardwareReading(device);
  const fresh = readings.freshness === "fresh";
  const pages = snapshot.telemetry?.cpuHugePages;
  const pageReading = hugePagesReading(pages);
  const measured = (value: number | null) => value === null ? "—" : `${value.toFixed(1).replace(/\.0$/, "")}%`;
  const capacity = (value: number | null) => value === null ? "—" : `${(value / 1024 ** 3).toFixed(1)} GiB`;
  return <section className={`hardware-instrument${compact ? " is-compact" : " insights-allocation"}`} aria-label="Hardware readings">
    <div className="instrument-heading"><h3>CPU allocation</h3>{!compact && <span className="instrument-state">{setup?.profile ?? "Profile unavailable"}</span>}</div>
    <div className="hardware-allocation"><strong>{allocation.threads ?? "—"}<small> / {allocation.logicalProcessors ?? "—"}</small></strong><span>threads configured</span></div>
    <div className="thread-lanes instrument-thread-grid" role="img" aria-label={`${setup?.profile ? setup.profile[0].toUpperCase() + setup.profile.slice(1) + ", " : ""}${allocation.threads ?? "Unavailable"} of ${allocation.logicalProcessors ?? "Unavailable"} CPU threads configured. Allocation, not measured CPU utilisation.`}>{allocation.lanes.map((filled, i) => <span key={i} className={`thread-lane${filled ? " is-configured" : ""}`} aria-hidden="true" />)}</div>
    {compact ? <p className="instrument-context">{!device ? "Device CPU unavailable" : <>{fresh ? "Device CPU" : "Last device CPU"} {measured(readings.cpu)}</>}</p> : <>
      <div className="hardware-measurements" data-device-state={readings.freshness}>
        <div><span>Device CPU <small>{fresh ? "Measured" : device ? "Last reported" : "Unavailable"}</small></span><strong>{measured(readings.cpu)}</strong><SegmentMeter value={readings.cpu === null ? null : readings.cpu / 100} label={`Device CPU utilisation ${measured(readings.cpu)}`} muted={!fresh} /></div>
        <div><span>Device memory <small>{fresh ? "Measured" : device ? "Last reported" : "Unavailable"}</small></span><strong>{measured(readings.memory)}</strong><SegmentMeter value={readings.memory === null ? null : readings.memory / 100} label={`Device memory utilisation ${measured(readings.memory)}`} muted={!fresh} /></div>
      </div>
      <div className="hardware-pages" data-complete={snapshot.freshness === "fresh" && !!pages && pages.total > 0 && pages.allocated === pages.total || undefined}><span>Huge Pages <small>{pageReading.status} · {snapshot.label}</small></span><strong>{pageReading.label}</strong></div>
      <p className="instrument-health-note">{pageReading.help}</p>
      <details className="instrument-note"><summary>Allocation & device scope</summary><p>Configured capacity · not CPU utilisation. {allocation.logicalProcessors > 32 ? "Lanes represent grouped capacity. " : ""}Active thread count is not reported. Device CPU and memory measure the whole device, not XMRig alone. {capacity(readings.usedBytes)} / {capacity(readings.totalBytes)} memory in use. Device readings are marked last reported after 15 seconds. Huge Pages are reported by the engine.</p></details>
    </>}
  </section>;
}
