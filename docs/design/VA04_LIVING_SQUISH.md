# VA04 — Living Squish

**Owner accepted VA04**, with a wheel defect reported separately. Amberlit Foundry remains active; the wheel correction and subsequent local cosmetic progression are documented in [VA05 notes](VA05_WORKSHOP_PROGRESSION.md).

## Activation and recovery

The established pipeline recorded artistic approval for the reviewed source plate and promoted it into `public/living-core/library/`. The exact reviewed composition's seven PNGs and dust SVG were hash-checked and copied into an immutable composition directory under that library. `src/workshopScene.json` now selects it; the library stores approval, source/composition keys and the reviewed/runtime manifest hashes.

The previous scene is preserved in `src/workshopScene.previous.json`; its original `public/living-core/v3/` files are untouched. Failed active artwork first uses the Amberlit neutral fallback, then the previous workshop fallback, then the compact core. For an explicit full rollback from the repository folder:

```powershell
& 'C:\Users\trigg\.pyenv\pyenv-win\versions\3.10.9\python.exe' scripts/prepare-workshop-compositions.py --restore
```

Preview preparation never activates or restores artwork. It now reuses the approved active definition without processing source images. Activation and rollback remain explicit project-script operations (`--activate` / `--restore`).

## Character changes

- Walking accelerates in bounded 2→4→6px steps, slows into arrivals, and faces travel in both idle and mining contexts. A stationary neutral turning hold precedes a direction change; no vertical bob or body rescaling was introduced.
- The scene defines stationary facing: right towards the cradle at X=223, left towards the workbench at X=143. The 320×144 room, Y=118 floor, (16,32) pivots, X=70–226 walking bounds, contact positions and shadows remain fixed.
- Turn, wake, withdrawal, looking and settling use one-shot sequences referencing existing approved strips. Stretch now finishes in neutral instead of continuously restarting. Idle breathing/flame holds have a longer, uneven sequence. Physical raster assets and frame counts are unchanged.
- Weighted activity choices, recent-choice penalties, cooldowns and variable rests reduce short deterministic cycles. Ready favours quiet rests with occasional curiosity/stretch/sleep. Confirmed work chooses tending, inspection and observation only. Validated gentle intensity favours longer station pauses; lively intensity modestly favours active work without frantic movement or performance claims.
- Stop withdraws, returns, relaxes and sleeps within a bounded **12-second decorative wind-down**, then schedules no further work. Native Stop remains immediate and independent. An initially stopped scene is already still. Stale/unavailable/error evidence cuts work and motion immediately; reduced motion, focus, visibility and offscreen gates are preserved.

No new source sheets were processed. The eight approved Squish clips plus the existing legacy static adapter are reused; five new clip bindings reuse those same PNGs. Dedicated side-on turns, articulated eyelid/wake/sit loops, waving, clumsy gestures and lever operation remain unsuitable or unavailable artwork, so no unsupported interaction was added. Existing sleeping art is a single hold. These are artistic limits rather than technical processing successes.

## Owner review

```powershell
npm --prefix "C:\Users\trigg\Documents\GitHub\tray-xmr" run workshop:preview
```

The launcher selects working Python/Pillow automatically and opens <http://127.0.0.1:1420/__living-core> (or prints another free port). Expand **VA03 / VA04 · Active workshop and Living Squish**. Compare the preserved room and active Foundry at native size. Enable Animate, then inspect Ready, Starting, simulated Mining and Stopping→Stopped. Check leftward facing, starts/stops, workbench/cradle orientation, neutral returns and the quieter activity rhythm. Held clip/anchor controls inspect the reused frames. No native mining commands are invoked by this preview.

## Verification

Completion pass: **45 workshop/geometry/dashboard tests**, **25 pipeline/service tests**, and the staged-reference integration check pass. Coverage includes actual renderer one-shot clamping, floor/contact alignment, per-scene facing, acceleration/deceleration, weighted quiet intervals, seeded long-duration eligibility/cooldowns, finite stopped scheduling, stale/zero cutoffs, suspension, reduced motion, fallback and operational Start/Stop ownership. Active/staged asset hash, geometry, alpha, housing and size validation passes; the original 17-asset reference rebuild still matches its source dataset. Production TypeScript/Vite build passes.

No screenshots, Computer Use, native app launches, real mining, backend/XMRig changes, website edits, commits or publishing. The stricter visual-testing constraints are persisted in `AGENTS.md`.

VA05 workshop progression is now implemented locally; see [the current review instructions](VA05_WORKSHOP_PROGRESSION.md).
