# Windows release preparation

RQ03 foundation, 2026-12-10. **Local unsigned artifacts are not for distribution.** XMRig acquisition review, cx448 terms/remedy, publisher/support/territories and signing approval remain open. This workflow never publishes, purchases, starts Ember/XMRig or changes Windows security settings. See [readiness](RELEASE_READINESS.md) for acceptance status and [source delivery](../legal/SOURCE_DELIVERY.md) for licensing materials.

## Installer contract

One NSIS installer, Windows x64 MSVC; recommended qualification target is supported Windows 11 x64, subject to owner confirmation/RQ04. No ARM64/x86/Windows 7 support claim is made. Product/title is Ember, stable identifier `com.ember.desktop`, existing PNG/ICO branding, root MIT copyright unchanged. Cargo placeholder author/description are removed. No publisher, website, contact or territory is invented in permanent metadata.

Per-user installation requests normal user execution. Tauri's pinned default location is `%LOCALAPPDATA%\Ember`; Start Menu is `Programs\Ember\Ember.lnk`. Keep product/identifier/publisher and install scope stable for later upgrades. No startup entry, service, autostart mining or bundled miner is added. The installer shows Ember's existing MIT licence; generated third-party/source/privacy notices install in `legal/`. The engine is acquired separately only through the existing explicit verified setup/repair action.

WebView2 uses Microsoft's downloaded Evergreen bootstrapper when needed; setup needs internet for a missing runtime, and engine setup separately needs upstream availability. Bootstrapper execution is not mining. Do not claim an offline installer or add an unreviewed fixed runtime. Check actual dependency/install failure behaviour in RQ04.

The pinned Tauri NSIS template removes its own installed files, shortcuts and registry entries, not arbitrary contents of the installation tree. Its app-data deletion checkbox is not selected by default; explicit selection removes associated roaming/local `com.ember.desktop` data (including WebView storage/preferences). Separately managed `Ember\setup-v1.json` and `Ember\miners` are not covered by that checkbox; describe their retention/removal honestly. Default per-user installation shares the Ember root with that managed data, so do not introduce recursive whole-directory removal. Quit Ember before upgrade/uninstall. Framework running-app handling and Job Object crash cleanup are not a substitute for the later integrated acceptance check.

This is source/configuration evidence, not proof of installed behaviour: [pinned Tauri NSIS template](https://github.com/tauri-apps/tauri/blob/tauri-cli-v2.12.0/crates/tauri-bundler/src/bundle/windows/nsis/installer.nsi), [Tauri Windows installer guide](https://v2.tauri.app/distribute/windows-installer/).

## Local build and artifact commands

Use installed locked dependencies (`npm ci` on a fresh workspace), Rust MSVC and Microsoft C++/Windows SDK prerequisites. The existing NSIS toolchain may be downloaded by Tauri if absent; no application/installer is run by the commands below. The workflow checks package/npm-lock/Cargo-package/Cargo-lock/Tauri version consistency and one-installer/miner/updater boundaries before preparation/build.

```powershell
npm run release:test
npm run release:prepare
npm run release:check
npm run release:package:dev
# Use the candidate directory printed by the previous command:
npm run release:artifacts:check -- .release/artifacts/CANDIDATE_DIRECTORY
npm run release:gate
```

`release:prepare` still refuses to overwrite `.release/materials`. Archive that exact directory under a different name within `.release/` before regenerating after source changes; do not delete unrelated files. A nondefault materials output is supported for source preparation, but packaging deliberately requires the default so its Tauri legal resources cannot accidentally point to another candidate's notices.

`release:package:dev` runs **one production frontend/native build and NSIS generation**, with `--no-sign`, on an x64 MSVC host. It rechecks source/material integrity after compilation. The transient build config uses the owner's publisher if supplied; otherwise it explicitly labels the publisher **Publisher pending - UNQUALIFIED DEVELOPMENT ONLY**. This is a development status placeholder, never a claimed legal identity. Do not qualify upgrades from this placeholder identity to a future publisher; use the final fixed identity for acceptance.

Output under `.release/artifacts/<version>-<materials-hash>-unsigned-development/` contains clearly named unsigned app/installer, the complete matching source/notices `.tgz`, build-config overlay, release notes, warning, SHA-256 checksums and artifact manifest. The manifest records source revision/dirty state/toolchain, effective publisher, dependency inventory, existing artwork approval/provenance hashes, Windows executable metadata and Authenticode state. Hashes associate artifacts with the source snapshot and overlay; they do not promise bit-identical/reproducible compiler output or publisher authentication. The source archive and overlay are sufficient inputs to repeat this process with the documented toolchain/prerequisites.

`release:artifacts:check` checks payload hashes/source association. `release:gate` intentionally rejects development classification, unsigned or unapproved signatures, missing final app/installer association, dirty snapshots and open policy/licensing decisions. A successful technical gate would still require RQ04/RQ05 owner acceptance and separate publication authorisation. Bare `npm run tauri build` output is also unqualified; use the wrapper to record source and artifact identities.

If compilation/NSIS generation succeeded but local postprocessing failed, preserve the old materials and candidate, prepare fresh materials after the tooling fix, then use `node scripts/release-materials.mjs finish-dev .release/materials PREVIOUS_MATERIALS PREVIOUS_CANDIDATE`. This recovery never builds or launches binaries. It verifies the previous materials, unchanged compiled source/configuration/dependencies, identical overlay and existing copied binary hashes; only this packaging script, its tests and this workflow document may differ. It records the earlier compilation manifest/hash explicitly. Other input changes require a new build.

## Signing decision (USD planning figures, checked 2026-12-10)

| Mechanism | Budget / eligibility | Fit |
| --- | --- | --- |
| Microsoft Azure Artifact Signing Public Trust | Basic **US$9.99/month**, 5,000 signatures, then US$0.005/signature. Azure subscription, identity validation and RBAC required. Public Trust supports UK organisations; individual developers currently must be in the US/Canada. Do not infer eligibility from the owner's timezone. | Preferred low-cost managed option **if the eventual publisher is eligible**; HSM-backed service, no exported private key. Pricing/regions/validation may change. [Microsoft pricing](https://learn.microsoft.com/en-us/azure/artifact-signing/how-to-change-sku), [eligibility](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart). |
| Conventional OV code-signing certificate with token/cloud HSM | Microsoft gives a planning range of **US$150–300/year**, provider/validation/storage fees and taxes vary; obtain an actual quote. Validated identity and protected key storage are required. EV is roughly **US$400+/year** and does not buy instant SmartScreen reputation. | Alternative for an ineligible publisher; a UK individual must find a CA product that actually accepts individuals rather than assume organisation-only OV eligibility. [Microsoft comparison](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options). |
| SignPath Foundation | Free for approved open-source projects, subject to review, release/OSS conditions and no malware/PUA. Mining software acceptance and publisher identity are not guaranteed. | Optional application after rights are clear; not a dependency of this first-release plan. No application sent. [Foundation terms](https://signpath.org/terms). |

No certificate/service was purchased, registered or configured. Self-signing is not public publisher trust; leave development output explicitly unsigned. Trusted signing also does not eliminate SmartScreen/Defender scrutiny or sign upstream XMRig on Ember's behalf.

Sign both the final Ember executable and NSIS installer with SHA-256 and a trusted RFC3161 timestamp. Tauri supports certificate-store signing (`certificateThumbprint`, `digestAlgorithm`, `timestampUrl`, `tsp`) or a structured custom `signCommand` for a managed/HSM service. Use an owner-approved local overlay after selection, not credentials in repository JSON or shell command strings. Keep keys in the provider/token; prefer short-lived workload identity/least-privilege signing roles, protect audit logs and restrict signing to approved artifacts. Never commit a PFX/password, service secret or personal validation document. See [Tauri signing](https://v2.tauri.app/distribute/sign/windows/).

After signing/packaging finishes, verify **both files** with `Get-AuthenticodeSignature` (Valid, exact approved signer subject/thumbprint, timestamp present) and Windows SDK `signtool verify /pa /all /tw`. The existing `bind` command enforces those checks; `EMBER_SIGNTOOL_PATH` must identify the approved SDK tool. Record owner-approved public signing identity/method/thumbprints/timestamp service in `legal/release-policy.json` first. Then bind application and installer, in that order, against fresh matching materials:

```powershell
node scripts/release-materials.mjs bind .release/materials PATH_TO_SIGNED_EMBER_EXE PATH_TO_SIGNED_NSIS_EXE
npm run release:gate
```

These are future commands, currently blocked by unresolved legal/publisher/signing decisions. Select the actual provider overlay and validate the signed packaging path only after approval; do not reuse the `package:dev` no-sign command for a release candidate. Recompute checksums/manifest/source association after any binary patch or signing step. Tauri can sign the uninstaller during NSIS generation; final RQ04 qualification must also verify the installed uninstaller's signature.

## Updates, rollback and remaining acceptance

No updater plugin, automatic-update mechanism or live endpoint is implemented. First release uses a manually obtained, hash-checked **trusted signed full installer**, explicit user execution and stable per-user identity. Neither install, upgrade nor recovery may start mining. Keep local setup/consent/progress as documented; do not broaden consent silently.

`allowDowngrades: false` prevents casual rollback to older schemas/binaries. Preserve the prior approved installer/source/checksums and back up the dedicated application data while Ember is quit. A rollback is a separately reviewed recovery operation requiring demonstrated schema compatibility, not an automatic downgrade or protection bypass. Define patch/support cadence and pinned upstream-key response before publication.

RQ04/RQ05 must qualify clean standard-user install/WebView2 failure, shortcut paths, final publisher/signatures/notices, upgrade/reinstall/retention, explicit optional data removal, no owned miner after Quit/uninstall, Defender/SmartScreen, native accessibility/DPI/performance and recovery. No such native acceptance is performed by RQ03. Legal/source gates remain open regardless of installer compilation success.

## cx448 feasibility — no dependency change authorised

Reuse [RQ02A](RQ02A_LICENSING_DECISIONS.md): pinned key/manifest verification needs RSA, not Ed448/X448. Sequoia 2.4.1's selected `crypto-cng` feature explicitly pulls cx448 and its backend references the crate; there is no supported per-algorithm CNG switch. `default-features = false` is already used, and `crypto-rust` also pulls cx448. Linker stripping or excluding its source from notices does not establish safe removal.

An upstream-supported **backend selection** exists: `crypto-openssl` enables `ossl`, `ctor` and `openssl-sys`, not cx448, and its asymmetric backend implements RSA without cx448 references. This is a credible supported alternative to evaluate, not a verified drop-in Windows package: determine OpenSSL build/link/DLL handling, exact licences/source, maintenance and full target graph first. No upstream-supported CNG-specific removal flag or newer compatible CNG fix has been established. The cached original source and its feature definitions are authoritative for this conclusion; no dependency edit or additional build was made to prove a different graph.

Recommendation under RQ03's supported-configuration preference: retain CNG and the cx448 release gate now; seek rights clearance/upstream correction first. If an engineering remedy is approved, evaluate the supported OpenSSL backend before owning a cryptographic fork. A narrowly reviewed CNG patch returning Unsupported for unused Ed448/X448 remains a fallback if native OpenSSL deployment is unacceptable. Do not stub crypto, bypass signatures, use a fuzz backend or drop RSA. Any changed signer algorithm requires renewed review.

Before declaring cx448 absent, a separately authorised change must prove the Windows production feature/dependency graph and final link/runtime dependency closure exclude it, regenerate materials without its source, preserve signature policy and verify valid/tampered/wrong-key/wrong-manifest/unsupported cases plus provisioning/repair failure paths. A backend switch adds native dependency/version support work; a fork adds patch rebasing and modified-LGPL-source notices. Neither exclusion nor binary absence is claimed by this milestone. No qualified XMRig licensing gate is cleared by changing the verifier.
