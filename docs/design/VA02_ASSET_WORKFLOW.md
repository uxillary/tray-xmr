# VA02 — Self-service asset configuration and review

Implemented locally, pending owner acceptance. Extends VA01 inside the existing Living Core development preview. No active workshop, mining, telemetry, LW03, dashboard or website changes.

## Start and use

Python 3.10+ with `scripts/asset-requirements.txt` and the existing npm dependencies are sufficient. On this workstation, select the installed Python/Pillow environment for the current PowerShell session:

```powershell
$env:Path = 'C:\Users\trigg\.pyenv\pyenv-win\versions\3.10.9;' + $env:Path
npm run assets:dev
```

Open <http://localhost:1420/__living-core> and expand **VA02 · Artwork configuration and review**. Stop another Vite instance first if it already owns port 1420. Normal `npm run dev` and production builds do not enable processing endpoints. `EMBER_ASSET_PYTHON` can explicitly select a Python executable if PATH differs.

1. Add artwork under a profile source root and click **Refresh batch**. Inventory, previews, classification, suggestions and caches update locally.
2. Filter categories/states and select a source. Its original image and live grid share source coordinates. Confidence and reasons explain suggested rectangles or regular grids. Suggestions never silently become extraction recipes.
3. Choose a preset or suggested grid/rectangles. Adjust columns/rows, source cell dimensions, offsets, margins, spacing, logical cell, common scale and pivot. **Advanced** exposes row counts, excluded cells, custom rectangles, held playback sequences, contact frames, background removal and alpha settings. Zero-based cell indices run left to right, then down.
4. **Save configuration**, then **Process source**. Validation errors remain visible. Unsaved edits cannot be processed or approved. Apply a configuration to a checked batch only when source dimensions match; save exceptions individually. Background-removal and alpha-threshold changes are explicit artistic decisions with removal budgets, not automatic fixes.
5. Inspect static contact sheets or use Play/Pause, stepping, speed, loop, native/2×/4×/8× sizing, transparency and pivot/baseline guides. Playback starts only by request and stops on blur, hidden document, collapsed panel, processing or unmount. For character assets, **Workshop composition** positions the frame by its pivot on the profile floor and selected home/shelf/cabinet/cradle anchor against the accepted room. This checks spatial fit; tool-contact anatomy still needs artistic judgement.
6. Save a named reusable preset for another compatible source. Export configurations/presets using the links; all routine operations use controls rather than handwritten JSON. Mark concept art **reference** or unsuitable artwork **reject**; neither needs to become a runtime asset. Disposition changes retain previous extraction settings.
7. Check compatible assets for batch Process, Approve, Promote or Withdraw. Review actions require a confirmation; processing remains reversible staging work. No frame-by-frame approval is required.

States are unconfigured, needs-attention, reference, technically valid/awaiting approval, approved, promoted and rejected; the processing indicator is transient. Technically valid assets appear immediately, before artistic approval. Filters can show technical validity independently of approval. Ready does not mean an asset's intended animation/character identity is artistically correct.

## Architecture and readiness

VA01 had reusable inventory/extraction primitives but still hardcoded Ember character/scene dimensions and lacked a renderer/library adapter. VA02 moves those contracts into [`scripts/asset-profiles/ember.json`](../../scripts/asset-profiles/ember.json); [`asset_pipeline.py`](../../scripts/asset_pipeline.py) handles generic pixels, layouts, validation, caching and previews. `scripts/asset-pipeline.json` selects the profile by inheritance.

The Ember profile records the 320×144 scene, 32×32 character, (16,32) pivot, ground Y=118, X=70–212 corridor, home/shelf/cabinet/cradle anchors, machinery/fan mounting, RGBA PNG strips, nearest-neighbour resampling, hard character alpha, illumination alpha levels, timing presets and budgets. Runtime manifests remain authoritative for exact existing frame counts, held sequences, modes, contact frames, machinery channels and phase offsets. The adapter verifies these rather than substituting older design-brief counts.

`asset_service.py` exposes fixed local actions; `ember_asset_adapter.py` alone knows Ember's renderer/library conventions and existing intake script. The opt-in Vite middleware accepts loopback requests only, validates Host and same-origin browser context, requires a random per-session token for JSON actions, limits request sizes and serialises mutations. It starts one fixed Python service script without a shell or caller-provided command. Known inventory IDs, configured source roots, bounded staging paths and the fixed inactive library constrain filesystem access. Python runs with UTF-8 and hidden helper windows. No desktop runtime dependency was added.

Processing supports exact grids, explicit source cell sizes, offsets/margins/gutters, varying row counts, excluded cells, nonoverlapping custom boxes, shared scaling, preserve-offset export, declared solid/checker removal, optional explicit alpha threshold, horizontal atlases and machine-readable manifests. Project constraints cannot be bypassed by overriding a saved recipe. Atomic JSON saves and hash-bound caches preserve reproducibility. Source bytes, recipes, project preview geometry, processing code and Pillow changes invalidate relevant outputs/approvals. Component/row/grid suggestions are cached separately by source and analysis-code hash.

Suggestions analyse alpha at a bounded resolution, group connected opaque components into rows, check repeated spacing and look for compatible exact grids. Binary-alpha, regular layouts can receive high confidence; partial alpha, opaque/flattened plates, irregular spacing and detached details remain lower confidence. A component is not necessarily a complete character or object. No flattened source is automatically split into semantic layers, and no suggestion changes pixels or grants approval.

Local state remains under `.asset-pipeline/`: existing inventory/catalog/diagnostics/previews plus `overrides.json`, `presets.json`, `suggestions.json`, approvals and the reference bundle. These are ignored development artifacts; export presets/configuration if sharing them. The existing static `npm run assets:preview` gallery remains available for read-only inspection.

## Approval, inactive library and reversal

Approval binds the exact processing key and manifest hash. A batch with any invalid selection fails before recording approvals. Promotion checks current approval and output hashes again, copies only the approved atlas and a renderer-shaped manifest into `public/living-core/library/<processing-key>/`, and updates the library index after the batch is prepared. Library manifests retain the approval identity and the atlas integrity hash.

This directory is an **inactive runtime library**. Promotion never edits `workshopScene.json`, lifecycle/animation code or active files under `public/living-core/v3/`. **Withdraw** removes the selected source's versions from current library membership without deleting files; re-promotion restores membership after validation. Prior versions remain recoverable. Future VA03 activation is a separate explicit composition change. Public-library files are copied by Vite builds, so retired versions can add package size even though they do not execute; no automated cleanup deletes owner assets.

## Ember reference validation

```powershell
npm run assets:reference
npm run assets:test
npm run assets:test:integration
npm run assets:check
npm run assets:batch
npm run build
```

`assets:reference` redirects the **existing** `prepare-workshop-intake.py` output/provenance into `.asset-pipeline/reference/source-rebuild/`. All 17 accepted assets rebuild from original sources with identical pixels and alpha. This reuses the established character alpha/component treatment, shared palettes, room masks, rotor registration, reflections and fallback composition; those authored Ember decisions remain in the project adapter's existing builder instead of being guessed by the generic processor.

The generic preserve-offset path also round-trips all 17 accepted strips. A complete staged renderer graph and report live in `.asset-pipeline/reference/`. Integration checks compare clip geometry, sequences/holds, contact timing, poses, layer channels/phases and file dimensions to the current renderer. Current accepted intake is **232,852 bytes** (17 PNGs), within its 300,000-byte budget. SVG dust and legacy fallback dependencies are staged as part of the renderer graph, not mislabeled as new raster extraction.

Representative temporary-project workflows cover character, machinery, background and reference categories; save/preset/process/approve/promote/withdraw; cache reuse; changed source/config approval invalidation; incompatible batches; and path/action rejection. UI DOM checks exercise suggested grids, save-before-process and explicit review confirmation. Endpoint tests cover disabled APIs, hostile origins, missing/wrong tokens, unknown actions and oversized payloads. Promotion tests write only to temporary libraries, never the owner's actual library.

Verification: 25 Python processing/service tests, 3 endpoint/renderer/UI integration tests and 2 existing Living Workshop renderer tests pass. Existing asset validators and the production TypeScript/Vite build pass. Real loopback HTTP processing returns the expected catalog; a second batch reports **0 processed / 33 cached**. The production bundle retains the same file hashes as before VA02.

## Another project's profile

Define source roots, `.asset-pipeline/<name>` output, budgets, classification patterns, reference patterns, layer defaults/constraints, presets and optional scene canvas/guide coordinates in your own JSON. Cells and pivots need not be Ember-sized: tests exercise 16×16 characters and a 40×18 scene. Omit `runtime` when using only generic processing; another renderer should supply its own adapter rather than editing the processing core.

```powershell
python scripts/asset_pipeline.py build --root 'D:\MyProject' --profile 'art/profile.json'
```

Profiles must stay within their project and outputs within its `.asset-pipeline/` tree. A profile can `extends` another project-local profile; per-asset recipes override its layer defaults except mandatory project constraints. Shared presets and the exported machine-readable overrides can be reused without per-image code. The Ember web service intentionally uses this repository's default profile and adapter.

## Remaining judgement and next step

The current 33-image inventory contains **9 technically valid scene plates, 11 reference-only images and 13 unconfigured sheets**. No new source was manually configured or approved during VA02. The 11 references were previously included in VA01's 24 flagged sources; the new distinction does not claim 11 extraction repairs.

The owner still decides intended clip meaning, which detached components belong together, acceptable detail loss, palette/identity consistency and true layer separation/contact alignment. Generic new extraction does not reproduce Ember's special palette/mask/rotor treatments automatically; the accepted source rebuild is a separate, verified adapter operation. Owner acceptance of the development interface remains pending; no screenshots, browser automation, real mining, commits or publishing were performed.

Next: **VA03 — Workshop compositing**, selecting approved library assets and explicitly registering compatible layers/anchors while preserving telemetry and reduced-motion safeguards.
