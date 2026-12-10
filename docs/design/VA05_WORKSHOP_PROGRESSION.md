# VA05 — Local cosmetic workshop progression

Implemented locally; wheel and cosmetic presentation await owner review. VA04 is accepted. Mining behaviour, XMRig, contribution scheduling and financial telemetry are unchanged.

## Wheel correction

The owner-supplied recording was inspected using one decoded frame; no desktop capture or Computer Use was performed. The original rotating patch was centred at (47,76), off the painted wheel's hub. The correction uses (37,82), retains the rim/housing and central four-pixel hub, and rotates only an inner 14px spoke annulus through 12 poses. Every frame is checked against the approved room outside that annulus and inside the hub; frame zero is identical to the static room patch.

One corrected 32px-cell PNG and its source/settings/output hashes live in a separate runtime-library correction directory. The active renderer graph totals 295,317 bytes, within the existing 300,000-byte budget. The original approved composition and original source artwork remain untouched. `repair-workshop-wheel.py --check` verifies the active correction. No unrelated asset packs were processed.

## Progression and evidence

The four cosmetic stage names are **The Spark → The Workshop → The Foundry → The Core**. The collection contains:

| Collectible | Requirement |
| --- | --- |
| First light | First eligible observation span totalling at least 1 second |
| The Workshop | 15 minutes of observed active time |
| The Foundry | 2 hours of observed active time |
| The Core | 8 hours of observed active time |

The Spark is the default stage, not a claim of completed activity. Collected milestones add small static brass marks to the approved room. Background environments are not automatically replaced with unapproved stage artwork. These are local cosmetics with no financial value, mining-speed effect, currencies, streaks, penalties or time-limited rewards.

The App-owned observer consumes the existing Rust-normalised status stream; it adds no polling or timer. Eligibility requires fresh (≤5s), positive-rate, unpaused Mining with process/session attribution, a live process ID, reliable counters and `userWallet` destination. Credit is the smaller of sample elapsed time and engine-uptime increase, only for matching adjacent observations ≤15s apart whose clocks agree within 1.5s. This is explicitly an observation-based tally, not complete mining history or continuous proof of hashing. Starting, stopped/paused, zero, missing/stale/unavailable data, developer-contribution intervals, long gaps, scope changes and implausible clocks earn nothing.

First/reconnected samples establish baselines; duplicate/out-of-order samples cannot replay. A saved high-water checkpoint prevents replay after reload. An uptime regression blocks that process until a new process identity appears. Gaps and closed-app time are never caught up. Native counters, accepted results and `sessionDurationSeconds` are not reinterpreted as complete lifetime activity.

## Persistence and controls

Version-1 `ember.workshopProgress` stores only an aggregate duration, up to four milestone timestamps and one opaque process/session checkpoint in this installation's WebView local storage. There is no account/cloud synchronisation or per-session archive. Milestones save immediately; ordinary observations checkpoint at most every 15 source seconds, with flushes on Stop, page hiding and unmount. A forced termination can lose the latest uncheckpointed duration; storage failures are surfaced as **not saved**. Stopping/navigation/workshop hiding never remove collected milestones. Application-preference reset uses a separate key. Clearing application/site data removes this local record.

Unknown versions, damaged JSON or inconsistent milestones are preserved and never automatically overwritten. Progress can continue in memory with an explicit saving error. No anti-tamper or financial-accounting guarantee is claimed for editable local cosmetic data. Future migration/backup work belongs with M11 history; this implements the bounded local P01/P02/P03 foundation without claiming full lifetime statistics.

A compact stage/collection button shares the workshop caption row. Its non-modal panel explains provenance and thresholds while preserving access to Stop. The room plaque is static, does not change work lighting or animation cadence, and survives stopped/error scenes. Existing telemetry, visibility and reduced-motion gates remain intact.

## Review and checks

```cmd
npm --prefix "C:\Users\trigg\Documents\GitHub\tray-xmr" run workshop:preview
```

The launcher opens <http://127.0.0.1:1420/__living-core> or prints another available port. Expand **Workshop review · VA05 progression**. Check the wheel in simulated Mining, then use **Simulated cosmetics** to inspect all four plaque stages without mining. The Home collection button opens its provenance/milestone panel. Injected development/test telemetry uses an isolated in-memory ledger and never reads or writes real saved progress.

Focused checks: `npm run workshop:progress:test` and `npm run workshop:check`. Completion regression: **53 workshop/progression/dashboard tests plus reference integration**, asset registration checks and TypeScript/production build pass. Coverage includes fresh-span validation, scope changes, gaps/replay, uptime regression, persistence, corrupted/quota-failed storage, Stop/remount, simulation isolation, non-modal controls, static cosmetics and all existing lifecycle/animation safeguards. The original 17-asset reference dataset still rebuilds identically.

No real mining, native UI testing, new screenshots, website edits, commits or publishing. Next: **VA06 — Personalisation**, after owner acceptance of VA05. Additional stage environments, themes and collectible artwork require their own approval; no unapproved sheets were forced into the runtime.
