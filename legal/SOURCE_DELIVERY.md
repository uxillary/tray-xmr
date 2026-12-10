# Ember source and notices

Ember remains MIT (copyright 2025 adamski); see `EMBER-MIT.txt` in the installed legal resources or root `LICENSE` in source. Third-party components retain their licences. This package is supplied without warranty under those texts. Personal modification and reverse engineering to debug library modifications are permitted. No Ember licence change is made.

## What accompanies a release

The installer must include the complete generated `notices/` tree (Tauri maps it to `legal/`). Deliver the matching materials archive alongside the executable/installer, at no extra charge, with a clearly labelled source link beside the binary download. Maintain equivalent access for the applicable licence period; do not rely solely on a mutable upstream repository link. The source archive contains:

- `source/`: exact Ember preferred source, manifests, lockfiles, build scripts, processed assets, original legal texts and the notice resources needed by Tauri.
- `third-party-source/`: exact LGPL and MPL Windows dependency sources, including their source headers, manifests and available original notices. Other pinned dependencies can be obtained using the supplied locks. Build tools/system SDKs and npm's registry require normal installation/network access; this is not a fully offline SDK.
- `notices/`: original copyright/licence/NOTICE/AUTHORS files, recursively including bundled native-code notices; `dependencies.json` identifies package versions, registry checksums, available VCS revisions and supplied source. Build-only dependencies are conservatively included.
- `manifest.json`: base Git revision, whether the source was dirty, per-file SHA-256, locks/toolchain and source snapshot. A dirty development snapshot is accurately recorded but rejected by the public release gate. Source is delivered as a complete snapshot, so Ember's uncommitted modifications are included without needing a patch against an inaccessible base.
- `artifacts.json`, when prepared later: final signed binary hashes associated with the materials-manifest hash. Association is not a claim of bit-for-bit reproducible binaries. Build and sign the exact snapshot, then bind it; do not bind unrelated/pre-existing binaries.

The LGPL delivery implementation uses Library GPL v2 §6(a)/(c): complete library source plus the complete rebuildable application source. Sequoia 2.4.1 (`0b0c8c7f038b829de2da0d28a822941d8600f3ee`, `openpgp/`) and buffered-reader 1.4.1 (`46d2adce3d88313a419b6a3d414909535c79e4aa`, `buffered-reader/`) are LGPL-2.0-or-later. Their original licence texts accompany them. Static linking does not remove these duties. MPL source is supplied under MPL-2.0; see its text and per-file notices. Supplemental upstream licence texts missing from crate packages are version/revision referenced in `dependency-supplements.json`. No upstream source patch is applied in the official build; preparation checks supplied copyleft sources against Cargo's original file checksums.

## Rebuild / modify the libraries (Windows x64)

Use the recorded Node/npm and Rust MSVC toolchain, Microsoft C++ Build Tools/Windows SDK and WebView2 prerequisites from the README. Extract all materials together. From `source/`:

```powershell
npm ci
npm run build
cargo build --manifest-path src-tauri/Cargo.toml --locked --release --target x86_64-pc-windows-msvc
```

This compiles Ember; it does not start Ember or XMRig. The bundled notice resources already exist under `source/.release/materials/notices`. For a new installer, use `npm run tauri build` after the prerequisites; this does not grant distribution permission.

To replace either LGPL library, copy its entire directory from `third-party-source/` to a writable directory, edit it, and append this to `source/src-tauri/Cargo.toml`, adjusting paths to the copied libraries:

```toml
[patch.crates-io]
sequoia-openpgp = { path = "../../third-party-source/sequoia-openpgp-2.4.1" }
buffered-reader = { path = "../../third-party-source/buffered-reader-1.4.1" }
```

If an offline path-patch rebuild re-resolves Sequoia's broad dependency ranges, pin its copied manifest to the original lock selections (`base64 =0.22.1`, `thiserror =2.0.21`) or make the newly selected versions available normally. Do not alter the official release locks or registry cache. RQ02 verified a native library link with modified local copies of both LGPL libraries and those original dependency selections; no mining or application launch occurred.

Then run `cargo build --manifest-path src-tauri/Cargo.toml --release --target x86_64-pc-windows-msvc` without `--locked` once to record the deliberate path replacements. Rebuild the frontend if modified. Do not edit registry caches/checksums to bypass Cargo verification. Signing credentials are not needed for a personal rebuild; the resulting program is a modified, independently built copy. An unsigned copy may face normal Windows trust restrictions. These instructions do not advise disabling protections.

## XMRig: separate acquisition, no bundled miner

The current app explicitly downloads the unmodified official **6.26.0 Windows x64** ZIP from upstream. Exact source revision: `b2ca72480c58d197e18c885d9fc1a0c8d517e60a`; archive SHA-256: `bba8097cb37d9b458a1cb1137876b27cde6740d17fe4ccbc086ba07d87d9e147`; upstream fingerprint: `9AC4CEA8E66E35A5C7CDDC1B446A53638BE94409`. Source and release: [exact revision](https://github.com/xmrig/xmrig/tree/b2ca72480c58d197e18c885d9fc1a0c8d517e60a), [official release](https://github.com/xmrig/xmrig/releases/tag/v6.26.0). GPL-3.0-or-later text is included. No donation-removal patch is applied.

The current delivery implementation does **not** convey an XMRig binary or claim to supply complete source for that upstream binary. Qualified review of whether this acquisition/integration flow creates additional conveying/combined-work obligations remains required. If Ember hosts, mirrors, bundles or modifies XMRig, stop: archive its exact complete Corresponding Source, patches, configuration/build scripts and non-system dependency sources, provide the applicable GPL notices/source access, and review aggregation/combined-work terms. A GitHub tag ZIP alone does not establish complete source for the official Windows build. The preparation check compares engine pins with `release-policy.json`; upgrades/model changes require a renewed source/notice review. A qualified review is recorded as `{ "evidence": "review reference", "metadataSha256": "engineIdentity hash" }` in release-policy.json; the gate hashes model/version/revision/archive/digest/fingerprint/modification state and rejects a review bound to different metadata.

XMRig's separate 1% upstream donation and Ember's disclosed 19:1 user/developer active-time schedule are distinct. Slot restarts/reconnection and pool variance affect rewards; neither statement promises an exact payout percentage. Cosmetics have no financial value and do not alter mining.

## Maintainer commands and publication gate

```powershell
npm run release:prepare
npm run release:check
# Local, explicitly unsigned development packaging only:
npm run release:package:dev
# After building/signing the exact snapshot, associate final artifacts:
node scripts/release-materials.mjs bind .release/materials src-tauri/target/release/ember.exe PATH_TO_INSTALLER
npm run release:gate
```

Preparation uses local installed/locked dependencies and writes only `.release/materials`; it refuses to overwrite output. Preserve old candidates or use an explicit fresh output directory. Source preparation does not download, mine, publish or automatically delete. Check rejects changed/missing/added materials, source drift and engine-pin drift, and reports missing notices/decisions; the stricter gate rejects these unresolved decisions, dirty snapshots, unqualified/unsigned artifacts and absent final app/installer association. RQ03's development packaging invokes production compilation and the existing Tauri NSIS bundler; it does not launch the output. It writes labelled local artifacts, source archive, hashes, release notes and manifest under `.release/artifacts/`. Packaging requires the default materials location so notice resources cannot point at a different candidate. See `docs/DISTRIBUTION.md` for signing, commands, updates and owner decisions. Actual installed resources and public source-download presentation remain later qualification.

**Currently withheld from public distribution:** qualified XMRig acquisition review; authoritative `cx448 0.1.1` terms/notices; publisher/support/territories; final installer/signing/native acceptance and publication approval. The owner confirmed artwork/app-mark/EA08 redistribution rights in the RQ02 chat on 2026-12-10. This is an owner representation, not independent chain-of-title or legal certification. The project does not invent missing upstream copyright/licence terms.
