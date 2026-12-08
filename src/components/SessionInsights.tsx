import { useId } from "react";
import { CpuIcon } from "@phosphor-icons/react/dist/csr/Cpu";
import { ChartLineIcon } from "@phosphor-icons/react/dist/csr/ChartLine";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { acceptanceRatio, HISTORY_WINDOW_MS, historySegments, observationStats, windowHistory, type HashrateHistory } from "../hashrateHistory.mjs";
import { formatHashrate, formatSessionDuration, miningTelemetryViewModel } from "../miningTelemetry.mjs";
import type { MiningReadiness, MiningSessionStatus } from "./MiningSetup";
import "./SessionInsights.css";

const duration = (ms: number) => formatSessionDuration(Math.floor(ms / 1000)) ?? "—";
const stamp = (time?: number) => time ? new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }) : "None yet";

/** Shared observed analytics: no second poller, event store or controller. */
export function SessionInsights({ history, session, setup, windowMs, live, delayed, statusUnavailable = false, expanded = false }: { expanded?: boolean; history: HashrateHistory; session: MiningSessionStatus | null; setup: MiningReadiness | null; windowMs: number; live: boolean; delayed: boolean; statusUnavailable?: boolean }) {
  const id = useId();
  const samples = windowHistory(history, windowMs);
  const stats = observationStats(samples, windowMs);
  const retained = observationStats(history.samples, HISTORY_WINDOW_MS);
  const end = history.endTime ?? Date.now();
  const start = end - windowMs;
  const report = history.report;
  const telemetry = report?.telemetry;
  // Missing rate interrupts the plot, but does not invalidate fresh pool/result evidence.
  const sameProcess = !session?.telemetryScope || report?.scope?.processRunId === session.telemetryScope.processRunId;
  const current = live && sameProcess && !statusUnavailable && session?.telemetryFreshness === "fresh" && report != null && report.time === session.telemetry?.sampleTimeUnixMs;
  const results = telemetry?.results;
  const scope = report?.scope;
  const destination = scope?.destination === "userWallet" ? "your wallet" : scope?.destination === "developerContribution" ? "developer contribution" : "destination unavailable";
  const ratio = acceptanceRatio(results?.accepted, results?.rejected);
  const allocation = miningTelemetryViewModel(null, setup);
  const pool = telemetry?.poolConnection;
  const freshness = !live ? report ? "Historical · no live readings" : "No observations yet" : current ? telemetry?.shortHashrate == null ? "Rate missing · snapshot received" : "Fresh engine snapshot" : delayed ? "Interrupted · readings unconfirmed" : "Waiting for telemetry";
  return <details className={`session-insights${expanded ? " is-expanded" : ""}`} open={expanded || undefined}>
    <summary hidden={expanded}><ChartLineIcon aria-hidden="true" /><span><strong>Insights</strong><small>Allocation, results & signal</small></span><span className="insights-summary-hint">Explore observations <span aria-hidden="true">↗</span></span></summary>
    <div className="insights-body">
      <section className="insights-coverage" aria-labelledby={`${id}-coverage`}>
        <div className="insights-section-heading"><h3 id={`${id}-coverage`}>Observation coverage</h3><span>Selected {windowMs / 60000} min window</span></div>
        <div className="coverage-numbers"><strong>{stats.count}<small>readings</small></strong><span><b>{duration(stats.spanMs)}</b> first to last</span><span><b>{duration(stats.connectedMs)}</b> connected intervals</span><span><b>{Math.round((stats.coverage ?? 0) * 100)}%</b> of selected window</span></div>
        <svg className="coverage-strip" viewBox="0 0 1000 18" preserveAspectRatio="none" role="img" aria-label={`${stats.stretches} observed stretches. Blank areas have no confirmed readings. ${duration(stats.connectedMs)} connected intervals in a ${windowMs / 60000} minute window.`}>
          <rect className="coverage-track" width="1000" height="18" rx="3" />
          {historySegments(samples).map((group) => <rect className="coverage-evidence" key={group[0].time} x={Math.min(999, (group[0].time - start) / windowMs * 1000)} width={Math.max(1, (group[group.length - 1].time - group[0].time) / windowMs * 1000)} height="18" rx="2" />)}
        </svg>
        <div className="coverage-axis"><span>{stamp(start)}</span><span>Blank = no confirmed observations</span><span>{stamp(end)}</span></div>
      </section>

      <div className="insights-instruments">
        <section className="insights-allocation" aria-labelledby={`${id}-cpu`}>
          <h3 id={`${id}-cpu`}><CpuIcon aria-hidden="true" /> CPU allocation</h3>
          <div className="allocation-reading"><strong>{allocation.threads ?? "—"}<small> / {allocation.logicalProcessors ?? "—"}</small></strong><span>threads configured<b>{allocation.profile ? allocation.profile[0].toUpperCase() + allocation.profile.slice(1) : "Profile unavailable"}</b></span></div>
          {allocation.capacityKnown ? <div className="insights-thread-grid" role="img" aria-label={`${allocation.threads} of ${allocation.logicalProcessors} logical processors configured. Allocation, not measured CPU utilisation.`}>{allocation.lanes.map((filled, index) => <span key={index} className={filled ? "is-allocated" : undefined} aria-hidden="true" />)}</div> : <p>Thread configuration unavailable</p>}
          <p className="insights-caption">Configured capacity · not CPU utilisation{allocation.logicalProcessors > 32 ? ". Each lane represents grouped capacity." : "."} Active thread count is not reported.</p>
        </section>
        <section className="insights-results" aria-labelledby={`${id}-results`}>
          <h3 id={`${id}-results`}><CheckCircleIcon aria-hidden="true" /> Result quality <small>{current ? "Reported" : "Last reported"}</small></h3>
          <div className="results-reading"><strong>{ratio === null ? "—" : `${(ratio * 100).toFixed(1)}%`}</strong><span>accepted responses<b>{results?.accepted?.toLocaleString() ?? "—"} accepted · {results?.rejected?.toLocaleString() ?? "—"} rejected</b></span></div>
          <svg className="results-proportion" viewBox="0 0 1000 12" preserveAspectRatio="none" role="img" aria-label={ratio === null ? "Acceptance ratio unavailable" : `${(ratio * 100).toFixed(1)} percent accepted; ${((1 - ratio) * 100).toFixed(1)} percent rejected`}><rect className="coverage-track" width="1000" height="12" rx="3" />{ratio !== null && <><rect className="results-accepted" width={ratio * 1000} height="12" rx="2" /><rect className="results-rejected" x={ratio * 1000} width={(1 - ratio) * 1000} height="12" rx="2" /></>}</svg>
          <p className="insights-caption">{ratio === null ? results?.accepted === 0 && results?.rejected === 0 ? "No submissions reported yet." : "Both response counts are required." : "Accepted ÷ (accepted + rejected)."} Engine process · {destination}. Resets on restart; Activity includes earlier processes. Not earnings.</p>
        </section>
      </div>

      <section className="insights-health" aria-label="Operational health">
        <div className={current && pool?.state === "disconnected" ? "insights-warning" : ""}><span>Connection</span><strong>{pool ? `${current ? "" : "Last reported · "}${pool.state[0].toUpperCase() + pool.state.slice(1)}` : "No connection evidence"}</strong><small>{pool?.endpoint ?? "No pool snapshot"}{pool?.pingMs != null ? ` · ${pool.pingMs} ms` : ""}</small></div>
        <div className={live && delayed ? "insights-warning" : ""}><span>Telemetry</span><strong>{freshness}</strong><small>Last valid rate {stamp(history.samples[history.samples.length - 1]?.time)} · snapshot {stamp(report?.time)}</small></div>
        <div><span>Engine · {current ? "reported" : "last reported"}</span><strong>{telemetry?.engineVersion ? `XMRig ${telemetry.engineVersion}` : "Version unavailable"}</strong><small>Huge Pages {telemetry?.cpuHugePages ? `${telemetry.cpuHugePages.allocated} / ${telemetry.cpuHugePages.total} allocated` : "unavailable"}</small></div>
      </section>
      <details className="insights-method"><summary>Scope & measurement notes</summary>
        <dl><div><dt>Retained process observations</dt><dd>{retained.count} readings · {duration(retained.spanMs)} span · mean {formatHashrate(retained.mean) ?? "—"} · peak {formatHashrate(retained.peak) ?? "—"}</dd></div><div><dt>Selected-window minimum</dt><dd>{formatHashrate(stats.minimum) ?? "Unavailable"}</dd></div><div><dt>App-run accounted mining time{current ? "" : " · last reported"}</dt><dd>{formatSessionDuration(report?.duration ?? null) ?? "Unavailable"} · across starts and contribution slots</dd></div><div><dt>Snapshot mining destination</dt><dd>{report?.developerSlot === true ? "Developer wallet slot" : report?.developerSlot === false ? "Saved wallet slot" : "Not attributed"} · counters are not wallet accounting</dd></div></dl>
        <p>Mean and peak use observed 10-second averages. Coverage counts intervals between uninterrupted readings; gaps stay empty. A single reading has zero duration.</p>
        <p>Memory only: up to 15 minutes / 1,024 readings from one observed process segment. Process changes clear history, including contribution switches. Session and destination IDs accompany new snapshots; retained process observations are not a complete session report.</p>
        {scope && <dl>
          <div><dt>Session observed increases · your wallet / developer</dt><dd>{scope.sessionObserved.userWallet.accepted} / {scope.sessionObserved.developerContribution.accepted} accepted · {scope.sessionObserved.userWallet.rejected} / {scope.sessionObserved.developerContribution.rejected} rejected</dd></div>
          <div><dt>App-run observed increases · your wallet / developer</dt><dd>{scope.appRunObserved.userWallet.accepted} / {scope.appRunObserved.developerContribution.accepted} accepted · {scope.appRunObserved.userWallet.rejected} / {scope.appRunObserved.developerContribution.rejected} rejected</dd></div>
          {!scope.resultCountersReliable && <div><dt>Result feedback</dt><dd>Counter regression observed; feedback paused until the next engine process.</dd></div>}
        </dl>}
        <p>Observed increases exclude initial baselines and unobserved work. They survive journal eviction, but are not complete submission totals. Full-session duration and retained measurements are deferred to T04.</p>
      </details>
    </div>
  </details>;
}
