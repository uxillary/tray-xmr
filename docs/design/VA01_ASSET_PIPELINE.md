# VA01 — Automated artwork intake

Implemented 2026-12-09. VA01 stages artwork and technical diagnostics; it does not register new production artwork. No mining, telemetry, consent or behaviour changes.

VA02 now extends this foundation with a project profile, self-service configuration, playback, batch review and reversible inactive-library promotion. See [the current workflow](VA02_ASSET_WORKFLOW.md). The counts and approval/promotion limitations below record the original VA01 milestone.

## Run

Python 3.10+ and the existing Pillow dependency are sufficient. For a fresh environment:

```powershell
python -m pip install -r scripts/asset-requirements.txt
npm run assets:batch
npm run assets:preview
```

Open <http://127.0.0.1:1421>. Alternatively run `npm run dev`, open <http://localhost:1420/__living-core>, and expand **VA01 · staged artwork batch preview**. Reopen the panel after another batch to refresh discovery. The gallery lists every asset, including unconfigured sources, without per-asset React code. Animation previews are opt-in APNG links; contact sheets remain static.

The current workstation has an unselected pyenv shim. Use the existing Python/Pillow installation for npm commands in the current PowerShell session:

```powershell
$env:Path = 'C:\Users\trigg\.pyenv\pyenv-win\versions\3.10.9;' + $env:Path
npm run assets:batch
npm run assets:preview
```

The equivalent direct processing command is:

```powershell
& 'C:\Users\trigg\.pyenv\pyenv-win\versions\3.10.9\python.exe' scripts/asset_pipeline.py build
```

Batch and verification commands:

```powershell
npm run assets:batch -- --pack EA07
npm run assets:batch -- --pack EA07 --strict
npm run assets:test
npm run build
```

Normal intake exits successfully with flagged sources, so adding uncertain art does not break development. `--strict` returns 1 for flagged assets in the selected pack; invalid configuration returns 2. Output reports discovered, ready, flagged, newly processed and cached counts. A pack run inventories all sources but processes only that pack; the catalog retains current, validated output from other packs.

## Configuration and outputs

[`scripts/asset-pipeline.json`](../../scripts/asset-pipeline.json) defines recursive source roots, classification hints, explicit recipes and budgets. Current roots are `artwork/`, `ember-squish/` and `docs/design/d03c-sources/`. Runtime files and historical screenshots are not source intake. Supported raster formats are PNG, JPEG, WebP, GIF, BMP and TIFF; animated sources are inventoried and flagged rather than silently flattened.

Generated files stay in `.asset-pipeline/`, ignored by Git and outside `public/`. Vite serves them during development; production builds do not bundle the staging tree.

| File | Purpose |
| --- | --- |
| `inventory.json` | Dimensions, format, bytes, SHA-256, alpha summary, background candidates, exact/near duplicate candidates and classification confidence |
| `catalog.json` | Automatically discoverable current results and approval state |
| `diagnostics.json` | Detailed results and incremental statistics for the latest selected batch |
| `cache.json` | Source/config/tool/Pillow keys and output integrity hashes |
| `sources/` | Cached checkerboard overviews, including uncertain sheets |
| `assets/<hash>/` | Optimised RGBA PNG atlas, manifest, contact/native/4×/transparency/pivot previews, and APNG for multiple frames |
| `index.html` | Local gallery, exceptions and composition links |
| `approvals.json` | Explicit artistic approvals bound to processing and manifest hashes |

Complete 320×144 backgrounds receive a composition preview with the current ground corridor. Other layers receive one only when configuration declares a compatible `composition.position`. Old hash directories remain locally but are never rediscovered as current assets. No automatic deletion touches sources or runtime files.

## Adding artwork

1. Add files under a configured root and run `npm run assets:batch`. Original bytes are never modified. Unknown files receive inventory entries/source overviews and remain flagged until configured.
2. Add one verified recipe under `assets`, keyed by source-relative path. Filename rules only suggest packs; conflicts are uncertain. Explicit metadata takes precedence. EA labels for irregular sheets remain tentative until the owner confirms their role.
3. Re-run and review the results. Runtime strips are left-to-right RGBA PNG without gutters. Manifests include logical cells, frame count, sequence, duration, source boxes, alpha bounds, pivots and frame hashes.

Illustrative character recipe, **not** a verified recipe for a supplied irregular sheet:

```json
{
  "pack": "EA03",
  "layer": "character",
  "grid": { "counts": [8, 1], "margin": [0, 0], "spacing": [0, 0] },
  "cell": [32, 32],
  "pivot": [16, 32],
  "scale": 1,
  "frameMs": 250,
  "binaryAlpha": true
}
```

Use explicit `boxes: [[left, top, right, bottom], ...]` instead of `grid` for irregular cells. Boxes must be in bounds/nonoverlapping. Grid division must be exact; gutters must be empty after declared background removal. One common `scale` preserves relative character proportions. Character frames require 32×32 and pivot (16,32). Resampling is nearest-neighbour. `offset` supports non-character placement; only backgrounds support `fit: "stretch"` with strict aspect tolerance. Edge contact is an error unless enabled with `allowEdgeContact`.

Optional `backgroundRemoval` requires exact RGB `colors`, mode `solid` or `checker`, border coverage and a removal budget. Checker removal requires a tile size; `origin` defaults to [0,0]. Only matching pixels connected to the border are removed, preserving enclosed matching foreground colors. No automatic tolerance, alpha threshold, largest-component deletion or flattened-scene splitting is applied. Matching foreground touching the exterior may still be ambiguous and requires artistic review. Prefer original alpha or genuinely separate layer exports.

Empty, clipped, overlapping, duplicate, misaligned or missing sequence frames fail validation. Intentional repeated artwork requires `allowDuplicateFrames: true`; repeated sequence holds work normally. `binaryAlpha` rejects partial alpha. PNGs are decoded and compared pixel-for-pixel. Cached output and manifests are hash-checked; damaged/missing output is regenerated. Source, recipe, budget, tool or Pillow changes invalidate relevant caches. Unchanged images reuse analysis and processed artifacts.

Per-asset defaults: 64 frames, 8192 atlas pixels in width, 1,048,576 total atlas pixels, 256 KiB compressed runtime bytes and 100–10,000 ms/frame. Geometry compatibility does not automatically assign anchors, telemetry channels or gameplay meaning.

## Review and approval boundary

**Source → batch → validation → preview → explicit approval → separately reviewed runtime promotion.**

After artistic review, the owner can record individual, pack or batch approval:

```powershell
python scripts/asset_pipeline.py approve --id 'artwork/Pixel-Art Amberlit Crystal Workshop-1.png'
python scripts/asset_pipeline.py approve --pack EA07
python scripts/asset_pipeline.py approve --all-ready
```

No approvals were issued during VA01 implementation. Pack approval is atomic: if any selected asset is flagged, approve valid individual IDs instead. Approval refreshes processing and validates current files. Source/recipe/output changes invalidate approval. Manifests remain immutable processing records; the catalog joins external approvals. No command copies into `public/` or edits production manifests. VA03 promotion must verify matching approval before explicitly registering assets in `workshopScene.json`. VA02 owns richer playback/layer inspection and approval controls in the existing development UI.

## Initial batch and limitations

33 images: 22 in `artwork/`, 9 character/UI references in `ember-squish/`, and 2 existing source plates. Nine full background plates passed technical processing, including the existing room; 24 sheets/references are flagged. Only whole scenes have reliable new recipes: generated sheets have irregular spacing/partial alpha, and a known four-pose source touches its extraction boundaries. Bespoke legacy recipes perform additional image treatment and are not silently imported as safe generic recipes.

Two exact duplicate groups: the two **Steampunk Workshop Pixel Art Sprite Sheet** files, and **Steampunk Mining Workshop Sprite Atlas** / **steampunk-spritesheet**. Similarity uses a 64-bit difference hash at matching source dimensions: review hints only, never automatic merging. Baked-background detection also reports candidates rather than claiming every solid/checker-looking region is removable.

The nine flattened plates retain authored lighting and objects/machinery. They are scene candidates, not independent layers. Reduction to 320×144 is technically validated; readability/alignment remain owner decisions. Repository anchors are authoritative: ground Y=118, walking X=70–212, home=78, cabinet=193, cradle=209; machinery (239,33) at 40×40, fan (198,1) at 30×30, crystal art around X=224. Earlier approximate specifications do not override current values.

Verification: **15/15 focused tests pass**, covering grids/spacing, overlap, alpha, background removal, malformed frames, pivots/scales, sequence validation, duplicate/similarity discovery, incremental invalidation, damaged output/manifests, source immutability, budgets, pack filtering, removed sources and approvals. Production TypeScript/Vite build and whitespace checks pass. The second complete batch reports **0 processed / 33 cached**; strict EA07 processing passes. HTTP checks confirm Vite serves the catalog, gallery and preview module. All 33 source hashes match inventory and all 22 artwork hashes match existing provenance. No approvals were issued. No browser automation, screenshots, mining or native changes were required.

VA02 is now implemented locally, pending owner acceptance; see [VA02 workflow and verification](VA02_ASSET_WORKFLOW.md). VA03 workshop compositing is next.
