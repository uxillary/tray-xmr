# LW02A — Original artwork intake

## LW03 personality and activity plans (2026-12-09)

Extends the existing controller without changing the approved scene. Small anchor/activity tables define home (78), shelf (94), cabinet (193) and cradle (209), with anticipation, bounded travel, an anchored action, recovery and a quiet pause. Session-local seeded selection varies durations and choices; production players get a random seed, while tests can replay exact seeds. Only two recent selections and seven cooldown counters are retained. Discretionary activities avoid recent repeats; quiet rest/observation may repeat when appropriate.

Ready alternates long quiet holds, shelf curiosity, occasional stretching and sleeping/waking. Mining stays near the cradle/cabinet, choosing tending, inspection and watchful observation; it never selects idle sleep or wanders home. Idle rest lasts 10–20s, sleep 16–30s, tending 6–12s and inspection 3–7s, with additional 4–10s quiet pauses. Stretch has a 45s cooldown, curiosity/inspection 25s, sleep 120s. These counters advance only on visible character ticks, never while suspended. Stopping/Stopped withdraws, returns, settles, then holds sleep without scheduling further activity. Starting interrupts sleep with a waking/notice hold. Error/stale/unavailable still cut work immediately and cancel activity scheduling.

Existing clips supply the gestures: idle for observation/recovery, notice for anticipation/wake, sleeping hold for sleep, and authored tend/inspect/stretch/walk frames. Wake and settling are staged pose changes, not newly invented articulated frames. The one 4–6Hz timer and independent 4Hz character cadence remain; renderer/player share the same bounded wind-down predicate. No telemetry, progression, persistence, currencies, mining controls or artwork changes.

Focused verification: **37/37 Living Core tests passed**, including long multi-seed activity runs, cooldowns, replay, quiet-time dominance, equipment anchors, sleep interruption, return completion, stale overrides and existing visibility/reduced-motion/cleanup checks. Intake asset checks and production TypeScript/Vite build passed. Owner native acceptance remains open.

Additional art is optional for smoother articulation, not required to run the activities. Exact generation/export brief: preserve the approved Squish identity and orange palette; horizontal **32×32 RGBA** cells, no gutters, pivot **(16,32)**, feet baseline **32**, hard alpha 0/255, nearest-neighbour pixels, no interpolation/matte, body translation, shadows, particles, lettering or scenery. Match `squish-idle.png` palette/scale. First/last cells must connect to existing neutral/closed-eye holds.

| Sheet | Strip | Intended sequence |
| --- | --- | --- |
| Contact-matched tend | 6 cells, **192×32**, 4fps | Observe → reach → contact → adjust → withdraw → watch. Face right; hand/tool contact **local (27,18)** on contact/adjust cells, corresponding to world **(220,104)** from root **(209,118)**. No reward gesture. |
| Rest awake | 4 cells, **128×32**, 1fps loop | Relaxed posture, slow breath and blink, fixed feet. |
| Sleep | 4 cells, **128×32**, 1fps loop | Closed eyes, tiny flame sway and breathing, fixed feet; cell 0 safe as an indefinite hold. |
| Settle | 6 cells, **192×32**, 4fps one-shot | Neutral → release shoulders → relaxed → eyelids lower → eyes close → sleep-loop cell 0. |
| Wake | 6 cells, **192×32**, 4fps one-shot | Sleep-loop cell 0 → eyes part → blink → head lifts → attentive → existing neutral idle. No jump or scale change. |

No additional essential poses are needed for curiosity/inspection: existing authored frames remain suitable. Fine tool orientation and the single sleeping hold remain the visual limits pending these optional sheets.

## LW02 environmental polish (2026-12-09)

Preserves the approved room and 32px clips. Gear/fan animation now rotates the room's own pixel rotors inside their original housings; pixel comparisons verify every frame matches the room outside the moving discs. Removed the extra piston overlay over the painted service cabinet. Native-room strips replace the mismatched prop housings, retaining six stepped frames and the existing machine phase/visibility/freshness gates.

Squish retains fixed (16,32) pivots and feet at world y=118. A smaller stepped three-row contact shadow follows his exact x anchor and narrows while walking. Palette-matched shading on the lowest seven sprite rows grounds his orange body without a runtime tint/filter. Tending now stands at x=209, reaching the cradle lip at x=220; inspection stands at x=193 alongside the service cabinet. The contact accent is at cradle height rather than floating beside the crystal's upper facets. Existing return/settling remains bounded.

Added faint stepped crystal light pools and cabinet/cradle reflections on the existing work-only illumination plates. Foreground edge masks follow the original rock ledges while leaving the central footpath clear. Four restrained dust flecks now sit below the actual room lanterns; no steam, blur, extra timer or global glow. Original source files remain untouched.

Verification: **34/34 Living Core tests passed**, intake asset checks passed (including roots, palettes, alpha, source hashes and housing registration), and production TypeScript/Vite build passed. Native art/motion acceptance remains with the owner; no screenshots, mining or browser automation.

LW03 needs: a consistent **32×32 six-frame right-facing tending sheet**, pivot **(16,32)**, hand/tool contact at world **(220,104)** from actor root **(209,118)**; a **32×32 four-frame settled-rest loop**; and separate **320×144 room/cradle/unlit crystal/reflection masks** for relighting. Supply hard-alpha RGBA, nearest-neighbour pixels and current palette families. Existing poses still have small optical/tool variations, the tiny rotor rotation is stepped, and ambient lantern/ore lighting remains baked into the approved room.

Integrated locally; owner native visual acceptance pending. Original files in `artwork/` are unchanged. No dashboard layout, native mining, telemetry, contribution or website changes. Existing unrelated local edits are preserved.

## Intake and source → runtime mapping

| Original | Intake assessment | Runtime use |
| --- | --- | --- |
| `ember-workshop.png` — 1870×841 RGB, opaque, ~171k colours | Complete original cave workshop; aspect ratio nearly matches 320×144. Suitable after nearest-neighbour reduction, palette normalization and separation of work lighting/foreground. | `lw02a-workshop.png`, `lw02a-foreground.png`, `lw02a-crystal-dormant.png`, `lw02a-crystal-lit.png`; composed `lw02a-fallback.png`. |
| `chibi-spritesheet.png` — 1536×1024 RGBA, alpha 0–254, ~334k RGBA combinations | 43 irregularly spaced poses, including idle/walk/run/expressions/tools. Semi-transparent orange glow contaminates empty space. Selected consistent poses are production candidates after extraction. | Eight `squish-*.png` clips below. Fast running/jumping and unused expression poses remain references. |
| `ember-spritesheet2.png` — 1536×1024 RGBA, alpha 0–254, ~328k RGBA combinations | 31 alternate poses, with larger facial proportions and different flame/body timing. Reference only to avoid mixing character models. | None; never copied to `public/` or bundled. |
| `steampunk-spritesheet.png` — 1536×1024 RGBA, alpha 0–254, ~545k RGBA combinations | Irregular multi-family sheet: gears, fans, pistons, crystals, conveyors, carts, pipes, lamps and indicators. Six-pose gear/fan/piston families are suitable after extraction and housing stabilization. | `lw02a-machinery.png`, `lw02a-fan.png`, `lw02a-piston.png`. Other props remain references, including the alternate bright crystal family. |

Dimensions, exact source crop rectangles, output geometry and SHA-256 source hashes are recorded in [lw02a-assets.json](lw02a-assets.json). All generated files live in `public/living-core/v3/`; only the normalized assets are referenced by the renderer.

## Processing and supported sequences

`scripts/prepare-workshop-intake.py` uses the existing Pillow toolchain. Explicit crop regions handle irregular spacing. Alpha ≥220 isolates opaque artwork; connected-component extraction removes detached character glow/sparks. Export alpha is binary, except registered illumination accents using flat alpha 32/64/128/192. One shared **1/5 character scale**, nearest-neighbour sampling and bottom-centre **(16,32)** alignment keep every sprite within **32×32**, with feet at **y=32**. No interpolation, blur or per-frame body stretching. Character and environment/machinery families share **32- and 64-colour palettes** respectively; these retain supplied shading rather than forcing the earlier proposed 16-colour environment palette.

| Clip | Unique cells → strip size | Playback |
| --- | --- | --- |
| Idle | 5 × 32×32 → 160×32 | 2fps with held flame/breath poses. |
| Walk | 8 × 32×32 → 256×32 | 4fps articulated steps; mirrored for leftward return. |
| Tend | 6 × 32×32 → 192×32 | 4fps with look/reach/tool/withdraw holds; contact accent registered to cells 2–4. Decorative gestures only during confirmed work. |
| Inspect | 3 × 32×32 → 96×32 | 2fps, neutral/considering/questioning sequence. |
| Notice | 2 × 32×32 → 64×32 | 4fps held attention poses for preparation. |
| Stretch | 3 × 32×32 → 96×32 | 4fps occasional contextual variation. |
| Rest / quiet | One 32×32 cell each | Sleeping Stopped/Paused hold; calm questioning stale/error/unavailable hold. No invented breathing frames. |

The room, foreground, dormant/lit masks and fallback are each **320×144**. Gear: **6 × 40×40 → 240×40**, world **(239,33)**. Fan: **6 × 30×30 → 180×30**, **(198,1)**. Piston: **6 × 26×32 → 156×32**, **(170,80)**. Their first housings remain fixed; only wheel/blade/piston regions change. Each strip samples the existing continuous machinery phase at its actual six-frame count; fan/piston have phase offsets. This avoids stretching six poses into the old eight-frame indexing.

`src/workshopScene.json` owns asset overrides, clip sequences, per-state static poses and registration. Character clips are predecoded before atomic reveal. The LW01 scheduler, paths, intensity adapter and pause gates are preserved. Authored walking replaces the old procedural foot bob; lifecycle-specific static poses select sleeping or concerned artwork correctly. Crystal facets are split into dormant/lit masks; only fresh confirmed work enables their lit overlay and the four-frame **1280×144** registered light strip. LW01's sparse dust and small state signals remain functional supplemental effects. No CSS animation loops or new dependencies.

If replacement assets fail, the composed owner-art fallback is used, followed by the original `scene-fallback.png`, then the existing compact core. Original v3 assets and manifests remain intact.

## Compromises and remaining artwork

- Generated source spacing/proportions are imperfect. Normalization stabilizes roots and housings but cannot remove every optical difference between faces/handheld tools; fine tool details compress at 32px. The eight-frame walk faces three-quarter right, with a mirrored left version rather than bespoke left art.
- Room reduction is not an integer scale; nearest-neighbour export keeps crisp runtime pixels but discards some high-resolution texture. Foreground rock edges are separated as an occluding plane; the room is not a fully independently painted tile kit.
- Lanterns, distant ore and some warm spill are baked ambient scenery. The main crystal's facets are separately dimmed/illuminated, but this is not a fully relightable environment. None of the ambient scenery reports hashrate or results.
- Still useful: a dedicated **32×32 six-frame tending sequence** with consistent tool/body orientation; a **32×32 four-frame settled-rest loop** (currently one supplied sleeping hold); and a clean **320×144 background/foreground/cradle/unlit-crystal/light-mask layer pack** matching this composition. Keep bottom-centre (16,32), transparent hard pixels and the current shared palettes. Existing functional holds remain until these are supplied.

## Verification

- Intake `--check`: **passed** — all four source hashes unchanged; 17 compact RGBA assets, exact strip geometry, fixed roots, distinct character frames, hard alpha, palette and size bounds. Total new runtime files: **233,363 bytes**; sources: **8,920,863 bytes**.
- Existing `prepare-workshop.py --check`: **passed** — original v3 raster fallback contract retained.
- `npm run test:living-core`: **34/34 passed**, including real React idle/walk/tend selection, all eight walk frames, all six machinery frames, stale/zero/unavailable cutoff, reduced motion, focus/visibility suspension, decode gating, fallback chain and disposal.
- `node --test src/operationalWorkspace.test.mjs`: **4/4 passed**, including 46 operational interactions and the existing 15 preference interactions using mock IPC.
- `npm run build`: **passed** (TypeScript + production Vite). No high-resolution source artwork is packaged. Whitespace check passed.

Rebuild: `python scripts/prepare-workshop-intake.py`; verify: append `--check`. This workstation's unconfigured pyenv shim requires the installed Python executable at `C:/Users/trigg/.pyenv/pyenv-win/versions/3.10.9/python.exe`. No real mining, browser automation, screenshots, Computer Use, commits, pushes or publishing were performed.
