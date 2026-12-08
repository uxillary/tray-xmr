import { useId, useLayoutEffect, useRef, useState } from "react";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { CpuIcon } from "@phosphor-icons/react/dist/csr/Cpu";
import { LinkSimpleIcon } from "@phosphor-icons/react/dist/csr/LinkSimple";
import { StopCircleIcon } from "@phosphor-icons/react/dist/csr/StopCircle";
import { WarningCircleIcon } from "@phosphor-icons/react/dist/csr/WarningCircle";
import type { EmberEvent } from "../emberStream.mjs";
import { eventContext, eventExplanation, formatEmberEventTime, presentEmberEvent, streamUpdate } from "../emberStream.mjs";
import { useFeedbackStyle, useSharedFeedback } from "../hooks/useResultFeedback";

const iconByKind = {
  engine: CpuIcon,
  stop: StopCircleIcon,
  warning: WarningCircleIcon,
  pool: LinkSimpleIcon,
  accepted: CheckCircleIcon,
};

export function EmberStream({ events, unavailable = false, compact = false, operational = false, mining = false, visible = true }: { operational?: boolean; visible?: boolean; events: EmberEvent[]; unavailable?: boolean; compact?: boolean; mining?: boolean }) {
  const pulse = useSharedFeedback();
  const style = useFeedbackStyle(pulse);
  const recent = events.slice(-256);
  const helpId = useId();
  const viewportId = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const previousId = useRef<string | null>(null);
  const [unread, setUnread] = useState(0);
  const [verbose, setVerbose] = useState(false);
  const [away, setAway] = useState(false);
  const [journalCollapsed, setJournalCollapsed] = useState(false);
  const collapsed = operational && compact && journalCollapsed;
  const anchor = useRef<{ id: string; offset: number } | null>(null);
  function rememberPosition() {
    const element = viewport.current;
    if (!element || element.clientHeight === 0) return;
    const top = element.getBoundingClientRect().top;
    const row = Array.from(element.querySelectorAll<HTMLElement>("li[data-event-id]")).find((item) => item.getBoundingClientRect().bottom > top);
    anchor.current = row ? { id: row.dataset.eventId!, offset: row.getBoundingClientRect().top - top } : null;
  }
  const preview = compact && !operational;
  const displayed = preview ? recent.slice(-3) : recent;
  const showVerbose = verbose && !preview;
  const latest = recent[recent.length - 1]?.id ?? null;
  useLayoutEffect(() => {
    if (!visible || collapsed) return;
    const update = streamUpdate(recent, previousId.current, following.current);
    previousId.current = latest;
    if (update.follow && viewport.current) { viewport.current.scrollTop = viewport.current.scrollHeight; setUnread(0); }
    else {
      if (update.added) setUnread((count) => Math.min(256, count + update.added));
      const element = viewport.current;
      const saved = anchor.current;
      const row = saved && Array.from(element?.querySelectorAll<HTMLElement>("li[data-event-id]") ?? []).find((item) => item.dataset.eventId === saved.id);
      if (element && row && saved) element.scrollTop += row.getBoundingClientRect().top - element.getBoundingClientRect().top - saved.offset;
    }
    rememberPosition();
  }, [events, latest, verbose, visible, compact, collapsed]);
  function returnToLatest() {
    following.current = true;
    if (viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight;
    setUnread(0);
    setAway(false);
  }
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (element.clientHeight === 0) return;
      if (following.current) element.scrollTop = element.scrollHeight;
      rememberPosition();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <section className={`ember-stream ember-stream--${showVerbose ? "verbose" : "activity"}${compact ? " ember-stream--compact" : ""}${collapsed ? " is-collapsed" : ""}`} aria-label="Ember Stream">
    <header className="ember-stream-heading">
      <div className="ember-stream-title"><h2>{preview ? "Recent activity" : "Operational journal"}</h2><span>{unavailable ? "Unavailable" : mining ? "Listening" : "Quiet"}</span></div>
      {!preview && <div hidden={collapsed} className="stream-modes" role="group" aria-label="Stream presentation"><button type="button" aria-pressed={!verbose} onClick={() => { rememberPosition(); setVerbose(false); }}>Activity</button><button type="button" aria-pressed={verbose} onClick={() => { rememberPosition(); setVerbose(true); }}>Verbose</button></div>}
      {compact && <a className="text-action journal-link" href="#/activity">Full journal →</a>}
      {operational && compact && <button className="text-action journal-toggle" type="button" aria-expanded={!collapsed} aria-controls={viewportId} onClick={() => { rememberPosition(); setJournalCollapsed(!journalCollapsed); }}>{collapsed ? "Restore journal" : "Collapse journal"}</button>}
    </header>
    {!compact && <p className="insights-caption">Recent app-run events across engine processes and contribution slots. Current engine counters may have reset.</p>}
    {unavailable && <p className="stream-warning" role="status">Activity updates unavailable.{recent.length > 0 ? " Last received events retained." : ""}</p>}
    <div id={viewportId} hidden={collapsed} className="stream-viewport" ref={viewport} tabIndex={preview ? undefined : 0} role="region" aria-label={preview ? "Latest three activity events" : "Activity events, oldest to latest"} aria-describedby={preview ? undefined : helpId} onKeyDown={(event) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === "End") { event.preventDefault(); returnToLatest(); }
      if (event.key === "Home") { event.preventDefault(); following.current = false; setAway(true); event.currentTarget.scrollTop = 0; rememberPosition(); }
    }} onScroll={() => {
      const element = viewport.current;
      if (!element) return;
      following.current = element.scrollHeight - element.scrollTop - element.clientHeight < 24;
      setAway(!following.current);
      rememberPosition();
      if (following.current) setUnread(0);
    }}>
      {recent.length === 0 ? <div className="ember-stream-empty"><div className="empty-signal" aria-hidden="true"><img src="/ember-mark.svg" alt="" /></div><strong>All quiet here.</strong><p>Session events appear here as they happen.<br />Nothing recorded in this app run.</p></div> : <ol className="ember-stream-list">
        {displayed.map((event) => {
          const presentation = presentEmberEvent(event);
          const Icon = iconByKind[presentation.icon];
          const explanation = eventExplanation(event);
          const date = new Date(event.occurredAtUnixMs);
          const highlighted = !unavailable && visible && pulse?.events.includes(event.id);
          return <li className={`ember-stream-row ember-stream-row--${event.severity}`} key={event.id} data-event-id={event.id}>
            {highlighted && pulse && <span key={pulse.id} className="journal-feedback" data-tone={event.kind.type === "resultsRejected" ? "notice" : "accepted"} style={style} aria-hidden="true" />}
            <time title={Number.isNaN(date.getTime()) ? undefined : date.toLocaleString()} dateTime={Number.isNaN(date.getTime()) ? undefined : date.toISOString()}>{formatEmberEventTime(event.occurredAtUnixMs)}</time>
            <span className="ember-stream-marker">{showVerbose ? presentation.marker : event.category === "pool" ? "Connection" : event.category === "result" ? "Results" : "System"}</span>
            <Icon className="ember-stream-icon" weight="regular" aria-hidden="true" />
            <div className="stream-event-body"><span className="ember-stream-message">{presentation.message}</span><span className="stream-severity">{event.severity === "informational" ? "Info" : event.severity}</span>
              {!showVerbose && !compact && explanation && <p className="stream-explanation">{explanation}</p>}
              {showVerbose && <span className="stream-source"><span>{event.source}</span><span>{event.kind.type}</span></span>}
              {event.category === "result" && <span className="stream-destination">{event.destination === "userWallet" ? "Your wallet" : event.destination === "developerContribution" ? "Developer contribution" : "Destination unconfirmed"}</span>}
              {!preview && <details className="stream-event-detail" onToggle={() => { if (following.current && viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight; rememberPosition(); }}><summary aria-label={`Technical detail: ${presentation.message}`}>{showVerbose ? "Technical detail" : "Details"}</summary><EventDetail event={event} /></details>}
            </div>
          </li>;
        })}
      </ol>}
    </div>
    <footer className="stream-footer" hidden={collapsed}><span>{preview && recent.length > displayed.length ? `${displayed.length} of ` : ""}{recent.length} buffered {recent.length === 1 ? "event" : "events"} · this app run only</span><span className="stream-follow-state" hidden={preview}>{away ? "Reading older events" : "Following latest"}</span><span role="status" aria-live="polite">{away && <button className="text-action" type="button" onClick={returnToLatest}>{unread > 0 ? `${unread} new · ` : ""}Return to latest ↓</button>}</span></footer>
    <span id={helpId} className="sr-only" hidden={preview}>Use arrow keys to scroll. Home reads oldest buffered events; End returns to latest. History is limited to 256 events in this app run.</span>
  </section>;
}

function EventDetail({ event }: { event: EmberEvent }) {
  const [copied, setCopied] = useState("");
  const context = eventContext(event);
  return <><dl className="stream-technical"><div><dt>Source</dt><dd>{event.source} · {event.category} · {event.kind.type}</dd></div>{Object.entries(context).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{String(value ?? "Unavailable")}</dd></div>)}<div><dt>Event</dt><dd>{event.id}</dd></div></dl><button className="text-action stream-copy" type="button" onClick={async () => {
    try { await navigator.clipboard.writeText(JSON.stringify({ time: Number.isFinite(event.occurredAtUnixMs) && !Number.isNaN(new Date(event.occurredAtUnixMs).getTime()) ? new Date(event.occurredAtUnixMs).toISOString() : null, category: presentEmberEvent(event).marker, source: event.source, kind: event.kind.type, context }, null, 2)); setCopied("Copied"); }
    catch { setCopied("Copy unavailable"); }
  }}>Copy event</button><span className="stream-copy-result" role="status">{copied}</span></>;
}
