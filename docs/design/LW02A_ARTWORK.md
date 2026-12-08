# LW02A — Original artwork intake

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
