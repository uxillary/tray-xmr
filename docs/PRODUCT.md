# Ember Product Direction

**Status:** Durable product direction, updated 2026-10-07. Planned concepts are not claims of currently shipped features; see [Roadmap](ROADMAP.md) for sequencing.

## Desktop layout and density

On normal desktop layouts, keep the navigation sidebar stable while the main workspace scrolls independently. Keep Overview, Mining, Activity and Settings reachable without making long pages the default: prioritize the main state/action area, use compact visual state and progressive disclosure, and aim for important page content to fit a typical laptop viewport where practical. Layout must remain usable with short viewports, zoom and accessibility settings; fixed heights must not hide content.

The M04B direction is approved, with owner feedback for M04D: the interface remains somewhat card/text heavy; increase visual metaphor and representation, reduce unnecessary explanatory copy, avoid excessive nested rectangles, keep advanced information progressively disclosed, retain stable navigation, and manage content density to reduce unnecessary scrolling. M04D applies this through a dominant live-rate treatment, a compact pool route and configured-thread lanes. Do not use Ember Stream as a substitute for this experience work.

M04D review rules: Overview is a short operational snapshot (rate, pool, profile and duration); Mining is the detailed session view (state, rate, pool, configured CPU capacity, time, work counts and Stop). Keep rolling-window semantics, worker limitations and backend detail under Details. Start is prominent when setup is ready; Stop is a normal visible session control. The Ember Core reflects only known Ember lifecycle state, with restrained Starting/Mining motion and reduced-motion support. No share-pulse event is implied.

Ember Stream translates only meaningful observed transitions into product events. A periodic telemetry sample is not itself an event: rate fluctuation and unchanged counters do not add feed activity. The initial authenticated sample establishes a baseline rather than manufacturing historical pool/share events. Result deltas may be aggregated when multiple submissions occur between observations. The Stream is a curated product surface; raw XMRig output remains separate diagnostics.

## Vision

Ember aims to make cryptocurrency mining approachable for people with no mining experience while retaining a path to capable controls for experienced users. The working proposition is **“Put idle power to work.”** Ember should normally be available from the Windows system tray and make mining activity, resource use, earnings estimates, electricity estimates, and the Ember Contribution understandable.

The brand direction is premium, dark graphite with a warm Ember accent, confident, calm and technical, with a subtle cyber/crypto influence. Avoid neon cliché and casino-like presentation.

Ember's long-term experience combines that operational dashboard with a living miniature pixel-art workshop, satisfying feedback from genuine mining activity, persistent progression, collectable achievements, character personality, workshop customisation, meaningful session completion and optional original sound. It should feel alive while working, satisfying at verified milestones and rewarding to return to. Rusty's Retirement, Factorio, Dave the Diver and idle-management progression presentation are conceptual references only; Ember needs original assets and interfaces. The owner-approved compact dashboard remains the primary operational surface; decoration must preserve usability, telemetry accuracy and information density.

## Audiences and experience

- **Beginners:** guided explanations, sensible defaults, clear cost and resource implications, and no need to edit miner configuration by hand.
- **Experienced users:** a later path to pool, miner, resource, and diagnostic controls without making the default experience intimidating.

The eventual onboarding should explain what Ember and mining do, hardware and electricity implications, profitability uncertainty, wallet choices, public address entry, the initial profile, the 5% Ember Contribution, and what starting mining means. Mining should start only after the user has made an informed choice.

## Product principles

The intended beginner setup is **Wallet → Pool → Power → Review → Ready**, presented with progressive disclosure. Prefer a simple primary surface, then useful details, then advanced/raw information. Experienced users should retain access to technical detail without imposing mining jargon on beginners. Rust retains authoritative validation/readiness; actionable errors belong beside the relevant action.

The current Mining setup offers verified engine status/repair, public wallet management, explicit manual pool host/port/TLS, static Quiet/Balanced/Performance profiles, disclosure review and Rust-owned readiness. A review acknowledgement is not a start action; app launch never mines. Changes require a fresh review. Each explicit mining start applies the 19:1 active-time developer schedule and reports current destination plus cumulative time by destination during the app run. Switching restarts XMRig; the resulting share of pool rewards is approximate and counters are not persisted across app restarts. XMRig's separate 1% donation remains distinct.

1. **Beginner first, advanced always available:** explain simply by default and progressively disclose details, advanced controls and raw diagnostics.
2. **Visual before verbose:** use status objects, meters, compact diagrams, visual flows, activity states, progress and meaningful icons before long explanations. Text clarifies the interface rather than dominating it. Provide accessible text alternatives.
3. **Mining should feel alive, honestly:** let genuine state and events make the experience responsive and rewarding. Never invent shares, earnings, work, hashrate, pool events, profitability, contribution or progress as mining output.
4. **Explain automatic behavior:** users should understand why Ember starts, pauses, resumes, reduces resources, changes profile or responds to battery, activity or workload.
5. **XMRig is the engine, not the experience:** ordinary users should not need to edit XMRig JSON, launch it, understand its CLI, configure its API, manage its process or inspect raw logs. Advanced diagnostics may expose redacted raw information.
6. **Trust over extraction:** never obscure poor profitability, electricity/resource use, contribution, upstream donation, errors, pauses or rejected shares.
7. **Visible and controllable:** state and controls are explicit; Start, Stop, Pause, autostart and future remote control remain user-controlled.
8. **Non-custodial and local-first:** use only public receiving information; never request/store seeds or private keys. Core local use should not require an Ember account or cloud.
9. **Extensible without premature platforms:** begin with Windows, Monero and XMRig behind clear boundaries.
10. **Dashboard first:** make essential state, measurements and controls visible together. Prefer compact instrument rails, complementary columns, strong numerical hierarchy and meaningful visual evidence across Home, Statistics, Activity, Mining setup and Settings. Disclose secondary technical context; let narrow windows and increased zoom scroll naturally rather than shrinking text or clipping readings.

## Ember Stream

Ember Stream is a live operational feed, not a terminal emulator or raw XMRig stdout window. The Mining page presents concise local-time entries translated from genuine lifecycle, pool-transition and accepted/rejected-result events. The UI reads the bounded Rust event source; it does not generate events from telemetry samples. Advanced users may inspect **Raw XMRig** output separately. Neither view may expose secrets, and every Stream event derives from genuine observable state or an event.

## Progression and rewards

Future progression must use trustworthy, explicitly scoped records, distinguishing observed work, complete session records, personal records and user-wallet/developer-contribution destinations. Potential milestones include verified work, mining time, Smart Mining activity and efficient idle operation; eligibility must reflect the evidence actually retained. Never fabricate mining results, earnings or progress. XP, levels and cosmetic unlocks have no cryptocurrency or financial value, and cosmetics never alter mining performance.

Stopping remains straightforward and preserves earned progress. No artificial urgency, loss-of-progress penalties, mandatory streaks or incentives to exceed user-defined resource limits. Never reward unsafe temperatures, wasteful electricity use or maximum load for its own sake. Character reactions and achievements must respect these limits and must not obscure electricity costs, uncertainty or poor economics.

The [M08 / P-series roadmap](ROADMAP.md#m08--progression--rewards) coordinates progression with Living Workshop V3, T04 session completion, M11 persistent history, M06 Smart Mining and M07 electricity economics. T03 implements only genuine operational feedback and dashboard improvements. Its reusable feedback/presentation components can later support achievements, records, workshop XP/levels, cosmetic unlocks, character/environmental progression, completion summaries and optional sounds; persistence, reward rules and backend architecture remain future work.

## Ember Core and visual language

The Ember Core should become a meaningful visual object representing real app/mining state, with possible dormant/stopped, ready, starting, mining, accepted-share pulse, Smart Mining adjustment, paused/cooling, attention/warning and error states. It is not a game dashboard. Motion stays restrained and respects reduced-motion preferences; labels/text alternatives communicate state without colour alone.

Vary the GUI where a visual model explains state more quickly than another text card: CPU/profile lanes, Smart Mining state flow, a truthful PC → Ember → Pool relationship, understandable energy meters, and compact earnings hierarchy are possible directions. These are examples, not mandatory literal designs. Keep accessibility and text alternatives.

## Initial product boundary

**MVP direction, subject to refinement:** Windows desktop application; Monero as the first asset; XMRig as the expected initial engine; local configuration and statistics; beginner-oriented setup; visible mining controls and state; a Windows tray experience; transparent operating/resource information; and no account requirement for core use.

The precise MVP feature set and release acceptance criteria remain pending. Feature concepts described below are not promises that they will all ship in the first release.

## Smart Mining

Smart Mining is a core product direction. Candidate profiles are **Quiet**, **Balanced**, and **Performance**. Potential controls include CPU/resource limits, idle-only operation, schedules, response to active use or games, laptop/battery safeguards, and temperature-aware behavior where reliable telemetry is available. Changes of state should have plain explanations (for example, “Mining paused — running on battery”). Detection algorithms, supported signals, override rules, and profile defaults remain future design work.

## Tray, dashboard, and information

The tray is a primary interface, not an afterthought. Later design should consider concise state/hashrate/profile information, pause/resume, open, and quit actions, and clarify the difference between closing a window and quitting Ember. Exact lifecycle behavior remains an architecture decision.

The dashboard may eventually show current and average hashrate, accepted/rejected shares when available, uptime, mining state, profile, estimated earnings and fiat value, electricity and net estimates, reliable temperature readings, lifetime data, history, and contribution statistics. None of these figures may imply guaranteed earnings or profitability.

## Transparency and Ember Contribution

The approved model is a **5% developer fee** for a free-to-use Ember app (D-058). The app mines to the developer wallet for 1/20 of active mining time, with the user's wallet receiving the other 19/20 (D-059). The schedule, consent disclosure and app-run active-time reporting are implemented. This estimates work share; it does not guarantee an exact 5% reward share because of pool variance and switching overhead. The counters carry across explicit mining starts while Ember remains open, then reset at app launch; they are not lifetime history or pool-account payouts. Disclose the fee before mining and distinguish it from XMRig's upstream 1% donation. Never describe it as unavoidable or impossible to modify on a user-owned computer.

Electricity estimates should use a user-configured electricity rate. The conceptual calculation is gross mining value minus estimated electricity cost equals estimated net result. Power draw may be estimated rather than measured; the interface must say which. Exchange rate, pool data, tariff, measurement quality, and other assumptions must be visible enough to interpret the result.

## Feature horizons

### MVP direction

- Windows-first, local-first desktop experience.
- Monero and expected XMRig integration behind a mining-engine boundary.
- Guided, non-custodial wallet address setup; no key custody.
- Explicit mining consent, visible state, accessible pause/stop, and sensible resource controls.
- Clear disclosure of the 5% Ember Contribution.

### Planned direction

See [Roadmap](ROADMAP.md) for M04 onward: telemetry/control, Ember Stream, Smart Mining, economics, progression, contribution, visual experience, history, public-beta hardening and only later an explicitly enrolled Ember Network.

### Exploratory

- Community features, Ember Pool evaluation, and additional assets/engines.
- Any transferable token or financial instrument. No token is part of initial architecture; future progression should first be considered as non-transferable XP, achievements, contribution metrics, or reputation.

## Explicit initial non-goals

- A cryptocurrency wallet or custody of keys/seeds.
- Requiring an Ember account or cloud connection for core mining.
- Ember-owned pool dependency, a token, or a financial instrument.
- Remote control or backend infrastructure in the initial foundation.
- A general plugin system or broad cross-platform MVP.
- Hidden mining, deceptive persistence, security-tool evasion, or concealed resource use.
- Guaranteed profitability claims.

See [Architecture](ARCHITECTURE.md), [Security](SECURITY.md), [Roadmap](ROADMAP.md), and [Decisions](DECISIONS.md) for boundaries and open questions.
