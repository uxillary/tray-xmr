import { useId } from "react";
import { ChartLineIcon } from "@phosphor-icons/react/dist/csr/ChartLine";
import { HISTORY_WINDOW_MS, historySegments, observationStats, windowHistory, type HashrateHistory } from "../hashrateHistory.mjs";
import { formatHashrate, formatSessionDuration } from "../miningTelemetry.mjs";
import { instrumentSnapshot } from "../telemetryInstruments.mjs";
import { ConnectionInstrument, HardwareInstrument, SubmissionInstrument } from "./TelemetryInstruments";
import type { MiningReadiness, MiningSessionStatus } from "./MiningSetup";
import type { SystemSnapshot } from "../types/system";
import "./SessionInsights.css";

const duration = (ms: number) => formatSessionDuration(Math.floor(ms / 1000)) ?? "—";
const stamp = (time?: number) => time ? new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }) : "None yet";

/** Existing snapshots only: the same instruments serve Home and Statistics. */
export function SessionInsights({ history, session, setup, windowMs, live, delayed, statusUnavailable = false, expanded = false, device = null }: { device?: SystemSnapshot | null; expanded?: boolean; history: HashrateHistory; session: MiningSessionStatus | null; setup: MiningReadiness | null; windowMs: number; live: boolean; delayed: boolean; statusUnavailable?: boolean }) {
  const id = useId();
  const samples = windowHistory(history, windowMs);
  const stats = observationStats(samples, windowMs);
  const retained = observationStats(history.samples, HISTORY_WINDOW_MS);
  const end = history.endTime ?? Date.now();
  const start = end - windowMs;
  const report = history.report;
  const snapshot = instrumentSnapshot(session, history, { unavailable: statusUnavailable });
  const telemetry = snapshot.telemetry;
  const scope = snapshot.scope;
  const current = snapshot.freshness === "fresh";
  const freshness = !live ? report ? "Historical · no live readings" : "No observations yet" : current ? telemetry?.shortHashrate == null ? "Rate missing · snapshot received" : "Fresh engine snapshot" : delayed ? "Interrupted · readings unconfirmed" : "Waiting for telemetry";
  const contents = <div className="insights-body">
      {!expanded && <SubmissionInstrument snapshot={snapshot} />}
      <div className="telemetry-health-grid">
        <ConnectionInstrument snapshot={snapshot} />
        <HardwareInstrument setup={setup} snapshot={snapshot} device={device} />
      </div>
      <section className="telemetry-operational-strip" aria-label="Operational health">
        <div data-signal={snapshot.freshness}><span>Engine signal</span><strong>{freshness}</strong><small>Snapshot {stamp(snapshot.time ?? undefined)}</small></div>
        <div><span>App mining time</span><strong>{formatSessionDuration(session?.sessionDurationSeconds ?? report?.duration ?? null) ?? "Unavailable"}</strong><small>Accounted across starts and contribution slots</small></div>
        <div><span>Engine</span><strong>{telemetry?.engineVersion ? `XMRig ${telemetry.engineVersion}` : "Version unavailable"}</strong><small>{current ? "Reported" : "Last reported"} · {scope?.destination === "developerContribution" ? "Developer contribution" : scope?.destination === "userWallet" ? "Your wallet" : "Destination unavailable"}</small></div>
      </section>
      <details className="insights-method"><summary>Observation coverage & measurement notes</summary>
        <section className="insights-coverage" aria-labelledby={`${id}-coverage`}>
          <div className="insights-section-heading"><h3 id={`${id}-coverage`}>Observation coverage</h3><span>Selected {windowMs / 60000} min window</span></div>
          <div className="coverage-numbers"><strong>{stats.count}<small>readings</small></strong><span><b>{duration(stats.spanMs)}</b> first to last</span><span><b>{duration(stats.connectedMs)}</b> connected intervals</span><span><b>{Math.round((stats.coverage ?? 0) * 100)}%</b> of selected window</span></div>
          <svg className="coverage-strip" viewBox="0 0 1000 18" preserveAspectRatio="none" role="img" aria-label={`${stats.stretches} observed stretches. Blank areas have no confirmed readings. ${duration(stats.connectedMs)} connected intervals in a ${windowMs / 60000} minute window.`}>
            <rect className="coverage-track" width="1000" height="18" rx="2" />
            {historySegments(samples).map(group => <rect className="coverage-evidence" key={group[0].time} x={Math.min(999, (group[0].time - start) / windowMs * 1000)} width={Math.max(1, (group[group.length - 1].time - group[0].time) / windowMs * 1000)} height="18" rx="2" />)}
          </svg>
          <div className="coverage-axis"><span>{stamp(start)}</span><span>Blank = no confirmed observations</span><span>{stamp(end)}</span></div>
        </section>
        <dl>
          <div><dt>Retained process observations</dt><dd>{retained.count} readings · {duration(retained.spanMs)} span · mean {formatHashrate(retained.mean) ?? "—"} · peak {formatHashrate(retained.peak) ?? "—"}</dd></div>
          <div><dt>Selected-window minimum</dt><dd>{formatHashrate(stats.minimum) ?? "Unavailable"}</dd></div>
          <div><dt>App-run accounted mining time{current ? "" : " · last reported"}</dt><dd>{formatSessionDuration(report?.duration ?? null) ?? "Unavailable"} · across starts and contribution slots</dd></div>
          <div><dt>Snapshot mining destination</dt><dd>{scope?.destination === "developerContribution" ? "Developer wallet slot" : scope?.destination === "userWallet" ? "Saved wallet slot" : "Not attributed"} · counters are not wallet accounting</dd></div>
        </dl>
        <p>Mean and peak use observed 10-second averages. The mean weights each observation equally, not by elapsed time. Coverage counts intervals between uninterrupted readings; gaps stay empty. A single reading has zero duration.</p>
        <p>Memory only: up to 15 minutes / 1,024 readings from one observed process segment. Process changes clear history, including contribution switches. Session and destination IDs accompany new snapshots; retained process observations are not a complete session report.</p>
        {scope && <dl>
          <div><dt>Session observed increases · your wallet / developer</dt><dd>{scope.sessionObserved.userWallet.accepted} / {scope.sessionObserved.developerContribution.accepted} accepted · {scope.sessionObserved.userWallet.rejected} / {scope.sessionObserved.developerContribution.rejected} rejected</dd></div>
          <div><dt>App-run observed increases · your wallet / developer</dt><dd>{scope.appRunObserved.userWallet.accepted} / {scope.appRunObserved.developerContribution.accepted} accepted · {scope.appRunObserved.userWallet.rejected} / {scope.appRunObserved.developerContribution.rejected} rejected</dd></div>
          {!scope.resultCountersReliable && <div><dt>Result feedback</dt><dd>Counter regression observed; feedback paused until the next engine process.</dd></div>}
        </dl>}
        <p>Observed increases exclude initial baselines and unobserved work. They survive journal eviction, but are not complete submission totals. Full-session duration and retained measurements are deferred to T04.</p>
      </details>
    </div>;
  return expanded ? <section className="session-insights telemetry-dashboard-detail is-expanded" aria-label="Mining instruments and operational health">{contents}</section>
    : <details className="session-insights telemetry-dashboard-detail"><summary><ChartLineIcon aria-hidden="true" /><span><strong>Insights</strong><small>Allocation, results & signal</small></span><span className="insights-summary-hint">Explore observations <span aria-hidden="true">↗</span></span></summary>{contents}</details>;
}
