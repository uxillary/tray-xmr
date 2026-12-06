# D04C — Application flow, navigation and visual hierarchy

Implemented locally, 2026-12-05. **Rendered visual review and owner acceptance remain pending.** No commit, push, merge, deployment, release build or real mining run was performed.

## Baseline and new structure

The working tree was clean at the start. Read D03C, D03D, D03E, D04A and D04B implementation records and inspected the existing setup/controller, telemetry, history, workshop, journal, diagnostics and Windows process paths. D04B functionality is retained.

The stable sidebar now has **Home, Statistics, Activity, Mining setup and Settings**, with Phosphor icons, a stronger selected state and browser Back/Forward support. Legacy Overview/Mining URLs resolve to Home; Activity and Statistics have their own destinations. `#/setup` and `#/mining-setup` open setup. Navigation focuses the page heading; a skip link focuses content without changing the route. Narrow layouts retain the sidebar as an icon rail with accessible names and tooltips. A page-level lifecycle label remains available when the device footer is hidden.

`App` still owns session polling and the single memory-only history hook. One serial event poller now runs independently of the destination, feeding one continuously mounted journal. Navigation does not invoke Start/Stop, recreate polling effects, clear history or reload saved setup. The existing `MiningSetup` owner retains Start/Stop handlers, pending-action state, errors and setup drafts across destinations.

## First run and setup

- First-run Home presents a welcome, the unchanged miniature workshop, a short next action and **Set up Ember**. There are no visible setup forms, empty plots, analytics controls or empty journal on this screen.
- Mining setup owns the full **Wallet → Pool → Power → Review** flow. It selects the earliest incomplete stage on initial entry, shows saved/current stages, meaningful icons, Previous/Continue controls and step count. Successful saves advance to the next stage. Stage changes focus their heading; destination changes focus the page heading.
- Wallet help asks for the public Monero receiving address and explains Receive/Copy in the wallet. It explicitly excludes recovery phrases, private keys and wallet passwords.
- Pool fields are immediately available, with the original host, port, optional worker and TLS controls. There are no placeholder pool suggestions or new default destinations. All updates still use backend validation.
- Quiet/Balanced/Performance show the backend-provided thread allocations with allocation bars. They remain static profiles, not adaptive Smart Mining.
- Review preserves the complete risks, security, 5% active-time developer contribution, fixed developer-wallet disclosure, XMRig's separate 1% donation and revision-bound explicit acknowledgement. Nothing automatically checks consent or starts mining. A successful review offers **Back to Home**.
- Saved selections remain editable. Unfinished input, selected stage and explicit review checkbox state survive ordinary destination navigation in memory. Reloading/quitting does not persist drafts. Changes during mining, pending Start/Stop or unconfirmed status are blocked; backend restrictions remain authoritative.

## Home by lifecycle

| State | Composition |
| --- | --- |
| First run | Welcome, calm workshop, four-stage orientation, Set up Ember. |
| Ready | Ready status, Start mining, workshop, selected profile/threads/pool and Review setup link. No redundant forms or empty metric rail. |
| Starting / active / paused | Lifecycle and Stop first; workshop and large current/last-reported rate; compact plot once observations exist; pool/allocation/time/results; contribution status; recent journal and links to Statistics/Activity. Startup diagnostics remain accessible. |
| Stopped | Session stopped, Start again when backend readiness/consent allow, explicitly historical rate/results/time and retained observations. |
| Error / unavailable | Prominent real error or status-recovery notice, diagnostics, setup/retry access and owned Stop even after polling failure. Historical measurements do not confirm current work. |

## Statistics and Activity

Statistics gives the chart its own full-width destination, current or last-observed rate, 2/5/15-minute selection, observed mean/peak and optional mean line. Coverage, configured CPU allocation, result proportions and connection/signal/engine health are expanded below it. Technical context and contribution accounting are contained disclosures. A deliberate empty state replaces unused instruments before observations exist.

Home and Statistics read the same App-owned history. Retention remains **15 minutes / 1,024 readings**, in memory only, with one retained confirmed snapshot. Gaps, zero values, per-observation means, conservative process boundaries including contribution switches, and partial-session attribution limitations are unchanged. No earnings or complete-session average is implied.

Activity has a larger terminal-inspired journal, with friendly Activity and readable monospace Verbose modes. Home uses the same component at compact height. The single instance preserves mode, technical expansion, following/older-reading state and anchors across navigation; hidden resizes do not erase the anchor. Backend order, 256-event retention, safe allowlisted copying, severity, Home/End keyboard handling and Return to latest are retained. No synthetic events or additional event store were introduced.

## Settings and composition

Settings groups Application, expandable Device information, Advanced/Diagnostics and About Ember. It links to Mining setup instead of embedding its forms. Diagnostics mode and the existing controlled integration diagnostic remain functional, with mining restrictions and sanitized report access preserved. No decorative preferences were added.

The graphite/warm Ember identity now has consistent destination headers, content widths, typography, higher-contrast secondary text, 44–48px primary actions, inputs/focus states and deliberate section spacing. Home emphasizes state/action/rate; Statistics emphasizes performance/evidence; setup emphasizes one stage; Activity emphasizes the journal. Container and viewport rules recompose columns, setup controls and the sidebar without enlarging Squish. Workshop assets, 32px character, behavior, intensity calibration, freshness, visibility, reduced-motion and timer safeguards were not edited.

## Visible-terminal investigation

Source inspection found:

| Launch path | Existing behavior |
| --- | --- |
| `npm run dev` | Vite command-line development server; the terminal is developer output. It is not the native application. |
| `npm run tauri dev` | npm/Tauri build output and a debug native executable. `main.rs` only selects the Windows GUI subsystem for release builds; debug development may have a console. |
| Release `ember.exe` | `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]` already selects the GUI subsystem. |
| XMRig | `process.rs` creates the process with `CREATE_NO_WINDOW`, `CREATE_SUSPENDED` and the existing restricted handle/Job Object path. |
| Permissions/setup helpers | `whoami` and `icacls` go through bounded, captured `run_bounded_output`, which applies `CREATE_NO_WINDOW`. Verification/provisioning and integration diagnostics reuse existing Rust/process paths rather than launching a new shell. |

There is **no identified unintended production console defect** in these paths. The reviewed recording itself was not supplied, so the observed window's actual provenance cannot be confirmed. Development launch is a plausible explanation, not a proven recording diagnosis. No native correction was made. Job Object ownership/cleanup, authenticated loopback API, output capture, sanitized diagnostics and developer output are unchanged. Packaged launch/setup/Start/Stop/Quit console behavior was **not tested**.

## Verification

| Check | Result |
| --- | --- |
| TypeScript | `npx tsc --noEmit` passed. |
| Production frontend | `npm run build` passed. |
| Full frontend tests | `npm test`: **83/83 passed**. Includes existing pure/component coverage plus direct incomplete-stage routing, Statistics empty/populated composition, consent-gated Home and actual React DOM flow. |
| React interaction harness | **30 D04C checks + 11 D04B Insights checks** passed under jsdom: setup/drafts/consent/stages, all destinations and active navigation, heading/skip-link focus, ready/active/stopped/error, shared history/ranges/mean line, journal mode retention, owned Start/Stop, no navigation-triggered polling and cleanup after unmount. Native commands are replaced with in-memory fixtures. |
| Assets | `npm run assets:check` passed for v1/v2/v3 with installed Python 3.10.9 prepended to PATH. No global Python configuration changed. |
| Whitespace and scope | `git diff --check` passed. No Rust, `website/`, artwork, history reducer/hook or mining-contract changes. |
| Production fixture isolation | Built JavaScript excludes the development route, test commands/data and interaction harness markers. |
| Native checks | No Rust source changed, so Rust checks were not required or run. No XMRig, integration diagnostic or real mining was started. |

`jsdom` is a new **development-only** dependency with a lockfile update, used to make the interaction harness part of `npm test`. Tested on Node 26.14.0; jsdom 31 requires Node ^22.22.2, ^24.15.0 or >=26.0.0. jsdom does not establish actual layout, visual quality or assistive-technology behavior.

## Visual review and remaining limitations

The in-app browser timed out connecting to local Vite. The single local Opera fallback was stopped by Computer Use because it could not establish the active browser URL confidently enough to enforce policy. UI automation ended immediately; it was not retried. No new rendered screenshots or native visual evidence are claimed.

First-run Home, all setup stages, Ready/Active Home, Statistics, Activity and Settings still need rendered owner review at representative desktop and minimum native width (820px). Narrow/short reflow, keyboard browsing, actual 200% zoom, packaged DPI, full assistive-technology/High Contrast operation and native console behavior remain unverified. CSS composition was reviewed in source and compiled successfully; that is not responsive visual acceptance. The existing browser lifecycle/scrolling/diagnostic harnesses remain available in the simulated preview, but were not run in an actual browser during D04C.

## Exact launch instructions

From PowerShell in the repository:

```powershell
Set-Location 'C:\Users\trigg\Documents\GitHub\tray-xmr'
npm ci
```

**Native development review:** run `npm run tauri dev`. Close any separately running Vite process on port 1420 first. Rust/MSVC/WebView2 prerequisites from README apply. The launch terminal is expected developer output; closing it can stop the development app. Mining still requires saved setup, explicit review and Start.

**Standalone native review:** run `npm run tauri build -- --no-bundle`, then close the build terminal and double-click `C:\Users\trigg\Documents\GitHub\tray-xmr\src-tauri\target\release\ember.exe` in Explorer. This builds the release GUI-subsystem executable without an installer. An older executable does not contain D04C. Building and launching this release was not performed here; console-free acceptance remains an owner check.

**Simulated browser review:** run `npm run dev`, then open:

- `http://localhost:1420/__living-core?state=notConfigured#/home` — first run; choose Set up Ember.
- `http://localhost:1420/__living-core?state=ready#/home` — Ready; fixture Start/Stop are simulated.
- `http://localhost:1420/__living-core?state=longSeries#/home` — active workspace.
- `http://localhost:1420/__living-core?state=longSeries#/statistics` — 14 minutes of simulated observations; inspect ranges/mean/coverage.
- `http://localhost:1420/__living-core?state=longSeries#/activity` — enable Test-only event buffer, then compare Activity/Verbose.
- `http://localhost:1420/__living-core?state=ready#/settings` — application/device/diagnostic organization.
- `http://localhost:1420/__living-core?state=retained#/home` or `?state=error#/home` — retained stopped or error presentation.

The preview toolbar can change/replay states, enable fixture events, request reduced motion and run the development interaction/lifecycle checks. Preview commands never start XMRig. Use the native GUI for the owner's next explicitly controlled wallet/pool test after visual acceptance.
