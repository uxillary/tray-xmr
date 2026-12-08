# LW01 — Living Workshop V3

Implemented locally; owner visual acceptance pending. The world stays **320×144 at 1:1**, with **32×32 Squish**, ground at **y=118** and the original layout/controls. No native mining, consent, contribution or telemetry contract changes.

Added authored pixel SVG architecture (cool clerestory, pinned sketch, task lamp, resting stool/cup and copper feeds), stepped light pools, foreground crates/tools/cable and floor-edge occlusion. An eight-position eccentric flywheel/piston, four illumination plates and five sparse dust motes supply depth without filters, gradients or CSS animation loops. Existing Squish artwork is preserved; new movement pauses, integer arrival easing, shelf looks and occasional stretches improve its four-pose staging. This is an interim art pass, not a claim of final indie-game character animation.

## Complete experience direction (2026-12-08)

The miniature workshop belongs within Ember's premium operational dashboard. Long-term presentation should connect genuine activity to character personality, persistent achievements/records, workshop XP and levels, cosmetic inventory, environmental progression, meaningful session completion and optional original sound. Rusty's Retirement, Factorio, Dave the Diver and idle-management progression are conceptual inspiration only; do not reproduce their assets or interfaces. Preserve the owner-approved compact composition and operational readability.

Use reusable feedback and presentation components as extension points, while keeping lifecycle/freshness, transient acknowledgements and future persistent accomplishments distinct. T03 coordinates genuine observed increases through a shared controller and a caption-only workshop acknowledgement; it does not add XP, rewards, sound, new V3 actor states or speculative backend architecture. Future [P01–P07](../ROADMAP.md#m08--progression--rewards) work must coordinate V3 with retained/persistent session history, Smart Mining and electricity economics before claiming milestones.

Reactions must use trustworthy, explicitly scoped records. Cosmetics cannot change mining performance or imply financial value. Preserve earned progress when stopping; keep Stop straightforward. Avoid fabricated output/progress, urgency, loss penalties, mandatory streaks and incentives beyond user-defined resource limits. Optional sound needs mute controls and visual equivalents; decorative progression must not displace essential telemetry.

## Runtime and evidence

`workshopBehaviour.mjs` owns one cancellable **4–6Hz** heartbeat. Character movement advances at a separate **4Hz** cadence; machinery and illumination integrate their own phases, while dust advances every **1.8s**, independently of hashrate. Clock phases stay bounded; suspension causes no catch-up. Rate changes preserve the pending deadline and phase. Starting notices/approaches, Mining tends/inspects, Stopping withdraws/returns and Stopped completes its return then stops scheduling. Ready has contextual idle variations. Error, stale and unavailable evidence freeze work immediately, including between character ticks. Distinct pixel signal patterns distinguish ready/starting/working/stopping/stopped/stale/waiting/error.

The existing session/configuration baseline still needs ≥12 distinct stable samples over ≥30s, with five-second evidence expiry, deduplication, smoothing, hysteresis and dwell. Only genuinely fresh positive Mining enables work. Motion now follows the **continuous smoothed relative ratio** rather than jumping at label thresholds: 4–6Hz and 2.4–4.8s cycles, with gradual illumination energy. A missing baseline uses a steady pace. A loss of evidence cuts work light and machinery immediately; ambient architectural lighting is independent of mining. Neither particles nor gestures represent individual hashes, accepted results, earnings or block discovery.

All layers and registered character clips decode before atomic reveal behind the existing neutral fallback. Invalid geometry/load/decode failure selects the fallback. Offscreen, hidden document, window blur (including minimisation) and reduced-motion gates stop the single timer; unmount disposes it. An unfocused visible window also holds still to save resources. Reduced motion retains a composed static scene and truthful work lighting. No engine, new dependencies, continuous canvas loop or new polling.

## Replaceable artwork contract

`src/workshopScene.json` is the runtime art manifest, separate from lifecycle/telemetry. Existing raster assets remain in `livingCoreManifest.json`; new vector plates live in `public/living-core/v3/`. Rebuild only the supplemental SVGs with `python scripts/prepare-workshop-detail.py` (on this workstation use the installed Python executable if the pyenv shim has no selected version). PNG replacements need only a manifest filename change with identical cell geometry; no animation code changes.

Every strip runs **left to right**, without gutters or atlas trimming. Pixel coordinates use the top-left origin. Do not resize the world, character or artwork during export. Deliver **sRGB, RGBA PNG**, nearest-neighbour hard pixels, no matte, antialiasing, baked blur, lettering, UI or telemetry. Geometry/sprite plates use alpha 0/255; lighting/dust may use flat alpha 32/64/128/192/255. Avoid saturated edge halos. Source layered artwork should accompany exports.

Environment palette (16 colours): `#151515 #211e1b #30251b #463526 #62462c #80603c #9c7542 #b18a50 #d1a05a #edbf70 #ffe2a0 #17292e #30494b #4e6460 #7e8a70 #b49c70`. Character palette and proportions must match **Ember the Squish Character Sheet.png** and the existing `character.png`; preserve flame silhouette, face, orange/yellow body and tiny feet. Environment may use the listed colours at flat alpha; no global glow pass.

Dedicated art priority: **true character articulation first**, then cohesive painterly pixel clusters/refined machinery over the procedural supplemental plates. Inspiration is the density, light and specificity of Eastward/Moonlighter/Dave the Diver/Factorio; do not reproduce their characters or artwork.

| Export | Cell / frames → strip size | Alignment / pivot | Animation intent |
| --- | --- | --- | --- |
| `squish-walk.png` | 32×32 / 8 → 256×32 | bottom-centre (16,32); feet y=32 in each cell | Two complete footfalls, weight shift and flame drag; 4fps. Face right; runtime mirrors left. No baked translation/shadow. |
| `squish-idle.png` | 32×32 / 6 → 192×32 | (16,32), fixed feet | Breathe, blink, tiny flame sway; 2fps. Calm, no tool/work gesture. |
| `squish-tend.png` | 32×32 / 8 → 256×32 | (16,32), fixed feet | Observe → reach → hold → adjust → withdraw → watch; 4fps. Reach right to the station, no sparks/results. |
| `squish-inspect.png` | 32×32 / 6 → 192×32 | (16,32), fixed feet | Lean/look up, glance at conduit, consider, recover; 2fps. No body rescaling. |
| `squish-rest.png` | 32×32 / 4 → 128×32 | (16,32), fixed feet | Settle and relaxed face; 1fps when played. First cell must read clearly when held indefinitely in Stopped/reduced motion. |
| `squish-notice.png` | 32×32 / 4 → 128×32 | (16,32), fixed feet | Head/flame notice, attentive hold; 4fps. No powered machinery. |
| `architecture.png` | 320×144 / 1 → 320×144 | top-left (0,0), z=1 | Transparent supplemental wall/props, behind actor. Keep path x=70–204 at y=118 clear. Retain window/lamp warm–cool composition. |
| `foreground.png` | 320×144 / 1 → 320×144 | (0,0), z=5 | Transparent edge clutter/occlusion; keep central actor readable. No built-in actor or crystal. |
| `machinery.png` | 32×40 / 8 → 256×40 | top-left world (244,39), z=2; wheel hub local (16,15) | Eight stepped wheel/weight positions and piston; seamless 2.4–4.8s revolution. Frame 0 reads as parked. No light baked into work state. |
| `illumination.png` | 320×144 / 4 → 1280×144 | world (0,0), z=2 | Crystal facets, copper-feed lamps and small floor reflections only; separate 0.73× machinery period. No ambient window/lamp pixels. Controlled opacity, not additive bloom. |
| `atmosphere.png` | 320×144 / 4 → 1280×144 | world (0,0), z=4 | Five restrained 1px dust flecks in existing light shafts; seamless drift, one cell/1.8s. No steam implying engine activity. |

For a new character clip, add its file/cell geometry, `frames`, `sequence`, `pivot`, `mode: "cycle"` and `frameMs` to `character.clips` in `workshopScene.json`; point the relevant `character.behaviours` entry at it. Use frameMs 250/500/1000 for the 4/2/1fps clips above. Sequences can hold or repeat individual frames. Set `contactFrames: [2, 3, 4]` on the dedicated tending clip to align the contact accent with its reach/hold/adjust poses; use `[]` elsewhere. `mode: "pose"` retains the existing four-pose adapter and its procedural one-pixel lean. Map `walk`, `rest`, `tend`, `inspect`, `look`, `stretch`, `notice`, `prepare`, `turn`, `return`, `settle`, `still`, `paused`, `withdraw` as appropriate; `defaultClip` handles unmapped phases. The controller owns path translation, facing, contact accent and foot shadow; do not bake these into sprites. Phase entry resets clip timing. First frames must be safe static holds.

## Verification

- `npm run test:living-core`: **34/34 passed**. Covers independent cadence/phases, continuous intensity, bounded scheduling/no catch-up, telemetry expiry/quiet states, contextual idles, return/settling, actual React asset decoding/reveal, load fallback, visibility/focus/reduced-motion gates, disposal and SVG strip geometry/external-content checks.
- `node --test src/operationalWorkspace.test.mjs`: **5/5 passed**, including **46 mock-IPC/DOM interaction checks** and the updated layered-art decoding fixture. No native mining commands execute.
- `npm run build`: **passed** (TypeScript + production Vite). `git diff --check`: **passed**.

No real mining or screenshots/browser automation. Owner supplies normal-size motion/art acceptance; packaged CPU/GPU/minimised-window profiling and dedicated final artwork remain open. No website changes, commits, pushes or publishing.
