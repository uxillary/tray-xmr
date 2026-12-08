import { useEffect, useId, useRef, useState } from "react";
import { formatHashrate } from "../miningTelemetry.mjs";
import { HISTORY_RANGES, historySegments, observationStats, windowHistory, type HashrateHistory } from "../hashrateHistory.mjs";
import "./LivePerformance.css";

const timeLabel = (time: number) => new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

export function LivePerformance({ history, live, delayed = false, preparing = false, unavailable = false, windowMs = HISTORY_RANGES[0], onRangeChange, compact = false }: { compact?: boolean; history: HashrateHistory; live: boolean; delayed?: boolean; preparing?: boolean; unavailable?: boolean; windowMs?: number; onRangeChange?: (range: number) => void }) {
  const id = useId();
  const plot = useRef<HTMLDivElement>(null);
  const [{ width, height }, setDimensions] = useState({ width: 1000, height: 196 });
  useEffect(() => {
    const element = plot.current;
    if (!element) return;
    const measure = () => setDimensions({ width: Math.max(160, element.clientWidth), height: Math.max(160, element.clientHeight) });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);
  const [selectedTime, setSelectedTime] = useState<number | null>(null);
  const inspectionOrigin = useRef<"pointer" | "keyboard">("pointer");
  const [localWindow, setLocalWindow] = useState(windowMs);
  const [showMean, setShowMean] = useState(false);
  const duration = onRangeChange ? windowMs : localWindow;
  const samples = windowHistory(history, duration);
  const stats = observationStats(samples, duration);
  const selected = samples.find((sample) => sample.time === selectedTime);
  const end = history.endTime ?? samples[samples.length - 1]?.time ?? Date.now();
  const start = end - duration;
  const max = Math.max(1, ...samples.map((sample) => sample.rate)) * 1.15;
  const x = (time: number) => 68 + (time - start) / duration * (width - 84);
  const baseline = height - 38;
  const y = (rate: number) => baseline - rate / max * (height - 70);
  const groups = historySegments(samples);
  const range = samples.length ? `Observed range ${formatHashrate(Math.min(...samples.map((s) => s.rate)))} to ${formatHashrate(Math.max(...samples.map((s) => s.rate)))}. ${samples.length} observation${samples.length === 1 ? "" : "s"}. ${groups.length > 1 ? `${groups.length} separate stretches; gaps contain no confirmed readings.` : ""}` : "No confirmed observations yet.";
  const state = unavailable ? "Status unavailable · retained observations" : preparing ? "Starting · waiting for first observation" : !live ? samples.length ? "Recent session · historical" : "Waiting for a session" : delayed ? "Signal interrupted · gaps preserved" : samples.length < 2 ? "Warming up" : "Live observations";
  const latest = samples[samples.length - 1];
  const livePoint = live && !delayed && !unavailable && !preparing && latest && latest.time <= Date.now() && Date.now() - latest.time <= 5000;
  const inspect = (key: string) => {
    const index = samples.findIndex((sample) => sample.time === selectedTime);
    const next = key === "Home" ? 0 : key === "End" ? samples.length - 1 : key === "ArrowLeft" ? Math.max(0, (index < 0 ? samples.length : index) - 1) : Math.min(samples.length - 1, index + 1);
    setSelectedTime(samples[next]?.time ?? null);
  };
  return <section className={`live-performance${compact ? " is-compact" : ""}`} aria-labelledby={`${id}-title`} data-inspecting={!!selected || undefined} data-history-state={unavailable ? "unavailable" : preparing ? "warming" : live ? delayed ? "interrupted" : "live" : "historical"}>
    <div className="performance-heading"><div><h3 id={`${id}-title`}>Performance <span>10-second average</span></h3><p>{state}</p></div><div className="performance-ranges" role="group" aria-label="Performance time range">{HISTORY_RANGES.map((range) => <button key={range} type="button" aria-pressed={duration === range} onClick={() => { setSelectedTime(null); if (onRangeChange) onRangeChange(range); else setLocalWindow(range); }}>{range / 60000} min</button>)}</div></div>
    <div className="performance-statline" aria-label="Selected-window statistics"><span title="Arithmetic mean of actual observations; not time-weighted">Observed mean <strong>{formatHashrate(stats.mean) ?? "—"}</strong></span><span>Observed peak <strong>{formatHashrate(stats.peak) ?? "—"}</strong></span><label><input type="checkbox" checked={showMean} onChange={(event) => setShowMean(event.target.checked)} /> Mean line</label></div>
    <div ref={plot} className="performance-plot" role="group" aria-label="Hashrate observation inspection" aria-describedby={`${id}-summary ${id}-keys`} tabIndex={samples.length ? 0 : undefined}
      aria-keyshortcuts="ArrowLeft ArrowRight Home End Escape"
      onKeyDown={(event) => { inspectionOrigin.current = "keyboard"; if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) { event.preventDefault(); inspect(event.key); } if (event.key === "Escape") setSelectedTime(null); }}
      onBlur={() => setSelectedTime(null)} onPointerLeave={() => { if (inspectionOrigin.current === "pointer") setSelectedTime(null); }}
      onPointerMove={(event) => { inspectionOrigin.current = "pointer"; const box = event.currentTarget.getBoundingClientRect(); const time = start + (event.clientX - box.left - 68) / (width - 84) * duration; const nearest = samples.reduce<typeof samples[number] | null>((a, b) => a === null || Math.abs(b.time - time) < Math.abs(a.time - time) ? b : a, null); setSelectedTime(nearest?.time ?? null); }}>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Recent observed hashrate, 10-second averages. Blank areas have no confirmed readings.">
        <defs><linearGradient id={`${id}-wash`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity=".18" /><stop offset="100%" stopColor="currentColor" stopOpacity=".01" /></linearGradient></defs>
        <path className="performance-frame" d={`M68 20v${baseline - 20}h${width - 84}`} />
        {[0, .5, 1].map((fraction) => <g key={fraction}><line className="performance-guide" x1="68" x2={width - 16} y1={y(max * fraction)} y2={y(max * fraction)} />{samples.length > 0 && <text x="0" y={y(max * fraction) - 7}>{formatHashrate(max * fraction)}</text>}</g>)}
        {[0, .5, 1].map((fraction) => <text className={fraction === .5 ? "performance-middle-tick" : undefined} key={fraction} x={68 + (width - 84) * fraction} y={height - 5} textAnchor={fraction === 0 ? "start" : "end"}>{timeLabel(start + duration * fraction)}</text>)}
        {showMean && stats.mean !== null && <line className="performance-mean" x1="68" x2={width - 16} y1={y(stats.mean)} y2={y(stats.mean)} />}
        {groups.map((group) => <g key={`${group[0].time}-${group[0].segment}`}>
          {group.length > 1 && <polygon className="performance-area" style={{ fill: `url(#${id}-wash)` }} points={`${x(group[0].time)},${baseline} ${group.map((s) => `${x(s.time)},${y(s.rate)}`).join(" ")} ${x(group[group.length - 1].time)},${baseline}`} />}
          <polyline className="performance-line" points={group.map((s) => `${x(s.time)},${y(s.rate)}`).join(" ")} />{group.map((s) => <circle className={`performance-point${group.length === 1 ? " is-isolated" : ""}`} key={s.time} cx={x(s.time)} cy={y(s.rate)} r={group.length === 1 ? 2.5 : 1.25} />)}</g>)}
        {selected && <g><line className="performance-inspection-level" x1="68" x2={width - 16} y1={y(selected.rate)} y2={y(selected.rate)} /><line className="performance-cursor" x1={x(selected.time)} x2={x(selected.time)} y1="20" y2={baseline} /><circle className="performance-selection" cx={x(selected.time)} cy={y(selected.rate)} r="5" /></g>}
        {livePoint && latest && <circle className="performance-live-contact" cx={x(latest.time)} cy={y(latest.rate)} r="4" />}
      </svg>
      {selected && <div className="performance-inspection" aria-hidden="true"><span>Observed at {timeLabel(selected.time)}</span><strong>{formatHashrate(selected.rate)}</strong><small>10-second average · historical point</small></div>}
      {!samples.length && <div className="performance-empty"><strong>{unavailable ? "Telemetry unavailable" : live || preparing ? "Listening for the first reading" : "A quiet workspace, ready when you are"}</strong><span>{unavailable ? "No confirmed observations to display." : live || preparing ? "Confirmed engine observations will appear here." : "Your session’s performance will take shape here."}</span></div>}
    </div>
    <div className="performance-footer">{compact ? <details className="performance-context"><summary>{samples.length} observations · {duration / 60000} min window</summary><p id={`${id}-summary`}>{range} {Math.round(stats.spanMs / 1000)}s observed span. Measurements retained in this app run only.</p></details> : <p id={`${id}-summary`}>{range} {Math.round(stats.spanMs / 1000)}s observed span / {duration / 60000}m selected.</p>}<output aria-live="polite">{selected ? `${timeLabel(selected.time)} · ${formatHashrate(selected.rate)}` : ""}</output>{compact && <a className="text-action" href="#/statistics">Explore performance →</a>}</div>
    <span className="sr-only" id={`${id}-keys`}>Focus the plot. Left and right arrows inspect actual observations; Home and End select first and latest. Escape clears inspection. Time gaps are not interpolated. Mean is per observation, not time-weighted.</span>
  </section>;
}
