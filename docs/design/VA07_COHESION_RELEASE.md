# VA07 — Experience cohesion and release preparation

Implemented locally on 2026-12-10; owner visual acceptance and separate release authorisation remain pending.

## Product finish

- Shared compact headings, Settings/category navigation, selection/focus colours, preference controls, empty states and diagnostics surfaces follow the existing instrument palette. Home retains its graph, journal, instrument rail and 320×144 workshop geometry.
- Reviewed `artwork/Industrial Mining App Icon Sheet.png` (EA08). New outlined SVG workshop/chest/personalisation and four milestone symbols use a 24px grid and consistent strokes. Existing Phosphor navigation uses regular outlines; existing engine, wallet, pool, power and hardware diagrams remain. No raster sheet was sliced into icons.
- Collection has four distinctive milestone badges, collected/threshold labels and an observed-time meter; completed collections have no next objective. Preview and Equipped states differ explicitly. New observed unlocks receive a quiet screen-reader status message, without replaying saved unlocks on opening. No new rewards, accounting rules or timers.
- Non-modal collection focuses Close on opening and restores focus on Close/Escape while Stop remains reachable. Empty-state regions have unique heading references. Preview/apply/discard, persistence recovery and simulation ownership are preserved.

## Artwork decision

No new bitmap is activated. Cached EA07/EA09 room plates lack approved complete scene registrations. EA10 gear and EA06 props lack verified extraction/anchors; a static helmet would fail Squish's pose/direction compatibility. Existing isolated VA02 source/plate previews remain available. No library-wide reprocessing, new preview artifacts or approvals were needed. The approved room, wheel, actor and wall plaque artwork remain intact.

## Asset budget policy

Retain the **strictly below 300,000 bytes** production safeguard. `repair-workshop-wheel.py:check` deduplicates `baseAssets`, scene layers, character clip files and the active fallback, resolving relative paths against the scene and absolute public paths for shared artwork. This measures compressed dependencies, including dormant/conditional art; it does not measure simultaneous requests or resident memory. The composition check also validates the staged original. The intake adapter's separate 300,000-byte guard covers its accepted 17-PNG extraction dataset, rather than the current scene graph.

| Resource | Current measurement / meaning |
| --- | --- |
| Active scene dependency payload | **295,317 bytes / 17 files** (16 PNGs and SVG dust); 4,683 bytes below the limit. |
| Decoded PNG estimate | **1,843,200 bytes (1.76 MiB)** from whole atlas width × height × 4. SVG rasterisation, GPU copies, caches and compositor overhead are additional; not measured process memory. |
| Recovery fallback | Previous room: **82,919 bytes**, outside the active graph, requested on recovery. The final core also uses the existing Ember SVG. |
| Local runtime library | `public/living-core/library/`: **398,316 bytes / 15 files**, including reversible originals/metadata. Overlaps the active graph; totals are not additive. |
| Packaged frontend assets | `public/living-core/`: **1,568,078 bytes / 79 files**. Full `dist/`: **2,246,074 bytes / 83 files**, including code/styles/public files. Neither measures the native executable or installer. |
| Development source art | `artwork/`: **51,552,804 bytes**; `ember-squish/`: **12,085,816 bytes**. These roots and `.asset-pipeline/` are outside the frontend build output. |
| Scheduling | One existing bounded player per mounted workshop. Badges/meter are static. Opening collection adds a reduced-motion scene preview; closing unmounts it. |

Optional approved themes can stay local and load images only when selected/previewed: the registry stores manifests, not image objects. Thumbnails are lazy and category-scoped; the renderer preloads the chosen scene's clips for decode readiness. Preserve the per-scene dependency guard, account for recovery separately, and avoid global optional-image preloading. Browser caches may retain previously viewed themes, so switching cannot promise constant resident memory. Future artwork must also account for packaged size, decoded pixels and simultaneous previews. No budget increase or asset removal is justified here.

## Automated verification and limits

- **135/135** frontend regression tests (`npm test`) and **3/3** composition tests passed. Coverage includes telemetry/consent/navigation/Start/Stop mock IPC, progression evidence, storage corruption/quota recovery, preview isolation, plus new meter, badge differentiation, Preview/Equipped, Close/Escape focus and unique empty-state reference assertions.
- Existing renderer/player tests cover one pending timer, reduced motion, blur/hidden/offscreen suspension, no catch-up, atomic decoding, stale-work suppression, fallback and disposal using deterministic clocks/DOM fixtures.
- All five asset `--check` commands passed: living core, workshop, intake, compositions and corrected wheel. Used installed Python 3.10.9 with Pillow because the default Python shim is unconfigured. No artwork regenerated.
- `npm run build` passed TypeScript and Vite; dev previews are excluded from production JS. No native code changes or native tests, real mining, screenshots or Computer Use.
- Existing keyboard/label checks and added focus coverage do not establish comprehensive contrast, CSS reflow, assistive-technology, zoom/DPI or packaged-performance acceptance.

## Release gates

| Category | Required before public release |
| --- | --- |
| Functional / mining safety | Existing M04C owner Stop and tray Quit process-cleanup acceptance. Requalify packaged Start/Stop/Quit, crash recovery and consent; mock IPC is not native acceptance. |
| Security / distribution | Existing M03/M12 GPL/dependency notices and distribution review; pinned-key rotation/revocation and miner update/rollback/support policy. No new security assessment or legal approval is claimed. |
| Packaging / recovery | Bundling is enabled in `tauri.conf.json`; frontend build does not verify an installer. Define installer/update/signing path; qualify clean Windows/WebView2 installation, Defender/SmartScreen outcomes, helper windows, support recovery and clean uninstall. |
| Accessibility / performance | Native keyboard/screen-reader, contrast, zoom/DPI/resizing, reduced-motion and packaged idle/active resource qualification. These are missing release evidence, not confirmed failures. |
| Artistic acceptance | Owner VA05 wheel/plaque, VA06 personalisation and VA07 cohesion/readability review. Extra themes, wardrobe and props are optional, not release blockers. |

No native functional/security defect is asserted from this scoped frontend pass. These unresolved gates come from the existing roadmap/decision log and require separate release work and authorisation.

## Owner preview and next action

```powershell
cd C:\Users\trigg\Documents\GitHub\tray-xmr
npm run workshop:preview -- --no-open
```

Open <http://127.0.0.1:1420/__living-core> (use the printed alternate port if occupied). The App below the controls uses simulated IPC. Inspect compact Home/Stop, Statistics, Activity/verbose, setup, Settings and diagnostics. Expand **Workshop review · VA06 personalisation**, choose **Simulated cosmetics** stages, then open Collection: check badges, plaque readability, meter, preview/apply/discard, locked wardrobe and focus return. Simulated activity never earns real progress.

Unapproved source artwork is viewable in **VA02 · Artwork configuration and review** using `npm run assets:dev` at the same route; filter EA07/EA09 rooms or EA10 gear/EA06 props. Viewing never approves or equips candidates. Next: owner acceptance of VA07, then separately authorised M12 packaged release qualification. Nothing committed, pushed, published or released.
