# D04B — Session insights & visual analytics

Implemented 2026-12-05. Owner design and native acceptance remain pending.

## Baseline and composition

The clean working tree contained D04A as documented: 120 seconds / 128 genuine timestamped 10-second averages; deduplication, five-second stale/gap protection, App-owned retention across navigation, conservative lifecycle/PID resets, frozen stopped history, no joinable status session ID and no persistence. Inspected the existing reducer/hook, graph, Home/setup controls, telemetry/Details, Activity/Verbose, Diagnostics, tests and Rust normalization/status/contribution semantics. No Rust changes were needed.

Insights is a contained, keyboard-accessible disclosure within Home, below the facts rail. This fits the unified workspace without adding a second monitoring destination. The graph stays on Home with selectable ranges; the optional panel explains the same observations through a coverage strip, prominent numbers, segmented CPU capacity and a result proportion. Flat sections and restrained amber/sage accents replace a grid of bordered metric cards. Existing setup, Start/Stop ownership, miniature workshop, Activity/Verbose, Details and Diagnostics remain intact. No workshop artwork, animation, intensity, reduced-motion or lifecycle code changed.

## Sampling, bounds and statistics

| Measurement | Definition / scope |
| --- | --- |
| Current rate | Existing Rust-normalized XMRig 10-second average. Stale readings remain last reported, never live. |
| Retention | At most 900,000ms and 1,024 actual observations, inclusive time boundary. Memory only, discarded on app exit. No disk persistence or new poller. |
| Viewing ranges | 2, 5 and 15 minutes, filtered from one shared App-owned history. Empty portions remain blank. Normal approximately one-second status cadence fits in the count bound; faster sampling may hit it earlier. |
| Mean / peak / minimum / count | Valid observations inside the selected window. Mean is arithmetic and per observation, including genuine zero; not time-weighted or a complete-session average. |
| Observation span | First-to-last timestamp, including gaps. A lone reading has zero span. |
| Connected intervals / coverage | Sum of intervals inside each uninterrupted stretch, divided by the selected window for percentage. No duration is assigned to isolated readings. This describes observation support, not invented measurements between samples. Minimum-width timeline marks aid visibility only. |
| Retained-process statistics | All currently retained readings from the observed process segment, explicitly distinguished in measurement notes from selected-window values. Still bounded and potentially partial. |
| Result quality | Accepted / (accepted + rejected); both must be nonnegative safe integers, sum positive and safe. Missing counts and 0/0 remain unavailable. Genuine 0% and 100% are supported. Backend process counters, independent of chart range. |
| Backend active time | Existing status counter, potentially accumulated across contribution slots and explicit starts. Last-confirmed value after Stop is labelled historical; never derived from chart duration. |
| CPU allocation | Readiness profile, configured threads and logical processor capacity. At most 32 representative lanes, with grouped-capacity wording above that. Not measured utilisation; active thread count is not exposed. |
| Health | Separate reported pool state/endpoint/ping, signal freshness/last rate and snapshot timestamps, engine version and Huge Pages. No invented combined score, temperature, wattage or efficiency. |

The existing timestamp, ordering, zero/missing, stale/failed-request and five-second gap rules remain. SVG paths and their subtle area fills split at every gap. The optional dashed mean reference is a statistic, not another observation path. Keyboard arrows/Home/End/Escape and pointer inspection select actual timestamped observations. Units remain explicit; controls have pressed states and focus styling. The plot is taller, with larger statistics, stable wrapping and narrow-container layouts.

One detached normalized telemetry snapshot is retained with its timestamp, backend duration and reported contribution destination. It uses the same confirmed Mining/fresh/timestamp guards but does not require a rate, allowing real result evidence when rate is missing. Duplicates never replace it. Stop can retain its historical counters even if backend telemetry clears. This single bounded record is cleared with the series at the next boundary. Freshness and last-reported wording prevent cached pool connectivity from claiming a live connection. Errors remain above the graph; interruptions and disconnects have warning treatment.

## Attribution and contribution

The Rust status contract still has no reliable session ID joinable to separately polled Ember Stream events. Starting, terminal-to-active transitions and changed known PID clear observations and metadata; a watermark rejects cached readings at or before the old segment's latest confirmed timestamp, even if its rate was missing. No aggregation crosses ambiguous boundaries. Missing PID alone proves nothing; a fully missed restart with PID reuse remains undetectable.

Contribution scheduling restarts XMRig between saved-wallet and developer slots. Those are process boundaries, not necessarily new user sessions. Counters are engine submission responses, never wallet earnings; destination wording reports the retained status field only and does not allocate counters to a wallet. The existing 5% active-time target, upstream donation, consent, scheduling and disclosures are unchanged. A future focused milestone needs authoritative user-session/process-segment identifiers, counter semantics and event joins before offering complete session reports.

## Development preview and interaction checks

The existing isolated route retains its explicit **Simulated preview data** label and mock command boundary. Added 14-minute history, partial coverage, zero submissions and a process reset after six seconds to existing Ready/Starting/accumulating/gaps/stale/zero/missing/stopped/error fixtures. Reduced motion remains available. Production tree shaking excludes the fixture route, shaped data and check harnesses.

`Run lifecycle checks` also includes `checkInsights.tsx`: actual React range selection, disclosure, mean line, zero denominator, Home → Settings → Home retention, retained Stop, cleared-backend stopped summary and new-Start reset. These checks inject commands and cannot start native mining. They supplement the existing performance/workshop/Stream/Diagnostics browser checks; **this run did not execute browser suites**, because the browser tool timed out reaching the local server. No repeated native automation, screenshot campaign or recording was attempted.

## Verification

| Check | Result |
| --- | --- |
| TypeScript | `npx tsc --noEmit` passes. |
| Production build | `npm run build` passes. |
| Full frontend tests | `npm test`: 79/79 pass, including all preserved tests and new retention/range/statistics/coverage/ratio/metadata/stopped-presentation/fresh-snapshot-with-missing-rate coverage. |
| Assets | `npm run assets:check` passes (v1/v2/v3) with the installed Python 3.10.9 directory prepended to this check's PATH. The default shim has no selected version; Python 3.13 lacks Pillow. No global Python settings changed. |
| Whitespace | `git diff --check` passes. |
| Production isolation | Built JS/CSS exclude development preview/check markers. |
| Browser / native / visual | Browser tool timed out reaching loopback. New interaction harness, desktop/narrow visual checks, actual 200% zoom, packaged DPI, assistive technology, native performance and owner design approval remain pending. Passing tests do not imply visual acceptance. |

No mining was launched. No Rust, mining lifecycle/control semantics, validation, contribution, licensing, dependency/lockfile, assets or website changes. No commit, push, merge, deployment, publication or release package was created.

## Launch and owner acceptance

From PowerShell:

```powershell
Set-Location 'C:\Users\trigg\Documents\GitHub\tray-xmr'
npm ci
npm run tauri dev
```

This builds and launches the updated native development app; it does not start mining automatically. An existing release executable will still show its previous build. Close the Vite-only preview terminal first if port 1420 is already occupied. Native prerequisites remain those in the repository README (Rust/MSVC/WebView2).

For the isolated, simulated browser preview instead:

```powershell
Set-Location 'C:\Users\trigg\Documents\GitHub\tray-xmr'
npm run dev
```

Open `http://localhost:1420/__living-core?state=longSeries`. Select 15 min, open Insights and optionally Mean line. Use `series` for partial coverage, `gaps`, `zero`, `missingRate`, `zeroResults`, `retained`, `processReset`, or `ready` in the state query. Add `&reduced=1` for static reduced-motion presentation. The toolbar also switches/replays fixtures and runs browser checks.

Owner checklist: review normal desktop and narrow/short windows; inspect a real observation with keyboard; compare all ranges/coverage and empty/zero/missing/interrupted/stopped/new-process states; verify fixture Start/Stop and navigation retention; compare Activity/Verbose and technical disclosures; then provide the planned native screen recording. Actual 200% zoom, Windows scaling, packaged DPI/performance, screen-reader/High Contrast operation and final design acceptance remain explicit owner checks.
