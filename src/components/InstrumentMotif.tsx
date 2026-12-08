export type InstrumentKind = "engine" | "wallet" | "pool" | "power" | "review";

/** Etched outlines, inset faces and amber contacts shared with the engine module. */
export function InstrumentMotif({ kind, diagram = false }: { kind: InstrumentKind; diagram?: boolean }) {
  return <svg className={`instrument-motif instrument-motif--${kind}${diagram ? " is-diagram" : ""}`} viewBox={diagram ? "-56 -24 160 96" : "0 0 48 48"} fill="none" aria-hidden="true" focusable="false">
    {diagram && <g className="motif-traces"><path d="M-52 0h25l16 16H0M-52 48h25l16-16H0M100 0H75L59 16H48M100 48H75L59 32H48M-36 24H0M48 24h36" /><circle cx="-40" cy="24" r="2" /><circle cx="88" cy="24" r="2" /><path d="M-50 64h20m-20 4h10M78-16h20m-10 4h10" /></g>}
    {kind === "engine" && <><rect className="motif-face" x="8" y="8" width="32" height="32" rx="7" /><rect className="motif-inset" x="15" y="15" width="18" height="18" rx="3" /><path d="M16 3v5m8-5v5m8-5v5M16 40v5m8-5v5m8-5v5M3 16h5m-5 8h5m-5 8h5m32-16h5m-5 8h5m-5 8h5" /><path className="motif-accent" d="m25 18-6 8h6l-2 5 7-9h-6z" /></>}
    {kind === "wallet" && <><rect className="motif-face" x="5" y="10" width="38" height="29" rx="6" /><path d="M10 10V7h25v3M11 17h24M11 32h8m3 0h4" /><path className="motif-inset" d="M33 21h10v11H33a4 4 0 0 1-4-4v-3a4 4 0 0 1 4-4Z" /><circle className="motif-accent" cx="35" cy="26.5" r="1.5" /></>}
    {kind === "pool" && <><rect className="motif-face" x="12" y="4" width="24" height="13" rx="3" /><rect className="motif-face" x="3" y="32" width="17" height="12" rx="3" /><rect className="motif-face" x="28" y="32" width="17" height="12" rx="3" /><path d="M24 17v8H11v7m13-7h13v7M17 10h8M8 38h4m21 0h4" /><path className="motif-accent" d="M29 10h2M15 38h1m24 0h1" /></>}
    {kind === "power" && <><rect className="motif-face" x="7" y="5" width="34" height="38" rx="6" /><path d="M13 12h4m-4 6h4m-4 6h4m-4 6h4m-4 6h4M32 12h3m-3 24h3" /><path className="motif-accent motif-inset" d="m27 11-9 15h8l-3 11 11-17h-9z" /></>}
    {kind === "review" && <><path className="motif-face" d="M13 5h22a4 4 0 0 1 4 4v31a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4Z" /><rect className="motif-inset" x="17" y="3" width="14" height="6" rx="2" /><path d="M16 16h16M16 21h10M16 36h16" /><path className="motif-accent" d="m19 28 4 4 8-8" /></>}
  </svg>;
}

/** A bounded visual of a reported percentage, never an inferred reading. */
export function SegmentedMeter({ value, label }: { value: number | null | undefined; label: string }) {
  const known = typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
  return <span className={`segmented-meter${known ? "" : " is-unavailable"}`} role={known ? "meter" : "img"} aria-label={known ? label : `${label} unavailable`} aria-valuemin={known ? 0 : undefined} aria-valuemax={known ? 100 : undefined} aria-valuenow={known ? value : undefined}>
    {Array.from({ length: 20 }, (_, index) => <i key={index} className={known && value > index * 5 ? "is-filled" : undefined} aria-hidden="true" />)}
  </span>;
}
