# VA03 — Living Workshop compositing

**Owner approved and activated.** Amberlit Foundry is selected by `workshopScene.json`, with hash-bound approval/promotion records in the runtime library. The previous scene and artwork remain available for rollback and failure fallback. Original source artwork is unchanged. See [VA04 activation, recovery and review notes](VA04_LIVING_SQUISH.md).

## Review

```powershell
cd C:\Users\trigg\Documents\GitHub\tray-xmr
npm run workshop:preview
```

The command finds Python 3.10+ with Pillow, prepares the candidate and opens the browser preview automatically. It works in Command Prompt or PowerShell without configuring the pyenv shim. Expand **VA03 · Workshop composition comparison**. The usual URL is <http://127.0.0.1:1420/__living-core>; if occupied, the launcher prints the next available port. This is the browser review interface, not the native Tauri window. The command reuses the cached VA01 plate; if missing, only the required source is processed through the existing pipeline. `npm run workshop:preview -- --check` verifies preparation without opening a server or browser; `--no-open` starts the server without opening a browser.

Inspect the current/candidate pair at **1× native size** first, then 2×/3× if useful. Toggle guides off to judge the room. Use simulated Mining + Animate to inspect walking and work; choose home/cabinet/cradle and held walk/tend frames for contact alignment. Check Stale/Stopped and reduced motion for quiet states. Layer visibility can isolate the crystal, wheel, reflections, dust, foreground and character. Both sides use the actual renderer/player; this is not a separate animation implementation. No real mining occurs.

## Composition and geometry

Selected **Pixel-Art Amberlit Crystal Workshop-1.png** from the existing nine processed plates: its clear floor, warm copper palette, left flywheel, workbench and right cradle form a coherent room at 320×144. Other scenes were not extracted or processed. All new artwork remains unapproved preview material.

Seven small RGBA PNGs plus a four-frame dust SVG provide shaded architecture, dormant/lit crystal facets, a six-position flywheel, stepped local reflections, foreground stone occlusion and a neutral fallback. Existing approved 32px character clips are shared without re-extraction. The wheel rotates within the room's own housing; all pixels outside its moving disc match the background. Ambient lanterns remain baked into the plate, with no duplicate lamp or fan overlay.

The 320×144 world, 32×32 character and Y=118 floor are retained. Candidate configuration specifies X=70–226 walking bounds, home=78, shelf=100, inspection=143 and work/cradle=223; hand contact is at X=234, Y≈104. Shadow, held inspection and behaviour movement use those definitions. The current room retains its original X=70–212 bounds and equipment anchors.

[`scripts/workshop-compositions.json`](../../scripts/workshop-compositions.json) owns the source, authored masks, rotor registration and anchors. The deterministic builder consumes existing VA01 output and emits a full scene manifest/catalog. The shared renderer accepts a composition, optional layer visibility and inspection controls; existing callers retain the active scene. Behaviour receives scene geometry without adding activities, timers or mining logic. Future environments can reuse this structure without introducing progression or theme selection.

## Verification and limits

- `npm run workshop:prepare` / `npm run workshop:check`: dimensions, alpha, floor corridor, contact registration, wheel housing and a 300,000-byte budget including shared characters. Unchanged scene output is reused by hash.
- Completion regression: **38 Living Core tests + 5 geometry/dashboard tests passed**, including both scenes' decode gating, stale/zero suppression, single timers, visibility/reduced motion, held alignment, layer visibility, bounded return and fallback. Existing intake validation confirms 22 untouched source hashes and 17 unchanged active assets. Production TypeScript/Vite build passes.
- No screenshots, Computer Use, native app launches, real mining, website edits, commits, pushes or publishing.

The source remains flattened: props, cradle and ambient spill cannot all be independently relit. Crystal/recess masks are declared scene-specific regions, not recovered source layers. Small nearest-neighbour rotor rotation and existing character tools have optical limits. Native-size readability, facet masking, wheel appearance and artistic hand/cradle contact require owner judgement.

VA03 owner approval is recorded; VA04 is implemented locally and awaits character-motion acceptance. Use the updated [review instructions](VA04_LIVING_SQUISH.md). Persistent development/testing constraints are recorded in `AGENTS.md`.
