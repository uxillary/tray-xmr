# IP01 — Intellectual property and repository separation

**Decision milestone · 10 December 2026 · owner review pending.** Baseline: `main`, `664dda59a60b8bfa4c9cd74be48325de26bedff7`. Read-only investigation apart from this report. No implementation, licence changes, remote mutations, publication, deployment, mining or release-gate changes are authorised by this document.

## Recommendation

Keep **`uxillary/tray-xmr` public at its existing address** as the discovery, community, historical-source and release home. Freeze its development line at an owner-approved cutoff. Create a separate private development repository only in a subsequent authorised milestone. Publish reviewed content and exact release materials through a one-way, explicit file allowlist; never mirror the private Git repository.

This protects **future unpublished development**, internal planning and production assets that are not needed for distribution. It cannot make current Ember development private retrospectively. Every one of the **1,027 tracked files** at the audited HEAD has an identical blob in the live public GitHub tree. Workshop code, character sheets, original artwork, asset infrastructure, design documents, tests and release tooling are already exposed.

Adopt **private development with source-accompanied releases first**. The current RQ02 compliance route supplies complete rebuildable Ember source for its statically linked LGPL dependencies. Repository privacy and release-source availability are separate decisions. A binary-only proprietary release or narrowly open core is **not ready under the current delivery contract**. Evaluate that as a later licensing/architecture task, without weakening RQ02–RQ06.

## 1. Repository exposure audit

### Evidence and limits

Local evidence: `git status`, `branch -avv`, `log --all`, `rev-list`, `ls-files`, `ls-tree`, manifests/configuration, existing legal materials and release inventories. Starting tracked/untracked status was clean. Live GitHub evidence was read through the connected GitHub API; public `main` and local HEAD matched. All 1,027 local blob IDs were compared with the remote recursive tree; **zero differences**, remote tree not truncated. Local ignored files were inventoried by category, not recursively copied or treated as public.

This is an exposure and separation audit, **not** a forensic secret scan, chain-of-title certification, installed-package qualification or exhaustive security assessment. No artwork frames were re-reviewed. PR-only/unadvertised refs, caches, external clones, historical Actions logs, deleted remote artifacts and dashboard-only hosting settings are not proven absent. No binary was downloaded or launched. Existing local `dist` was inspected only for file types/maps; final installer extraction and symbol inspection remain pending.

| Surface | Observed state / exposure |
| --- | --- |
| Repository | Public `uxillary/tray-xmr`, created 7 April 2025; default `main`; MIT recognised by GitHub. Metadata still describes the old tray utility; homepage unset and topics empty. |
| History | 89 commits reachable locally across all refs, also 89 from `main`; no branch-only commits. Initial commit `e01ff21` includes `LICENSE`. 1,115 distinct historical paths, including 88 absent from today's tree. Deletion/relocation did not remove their historical exposure. |
| Branches | One local branch, `main`; six live remote branches matching local tracking refs. GitHub reports each branch `protected: false`; rulesets were not assessed, so this does not prove absence of all repository protections. |
| Tags / releases | No local tags; remote tag-ref namespace returned 404, consistent with no tag refs; live releases collection returned `[]`. No current release assets observed. This does not prove releases or tags never existed. |
| Actions | No tracked `.github/` workflow files in HEAD or the local reachable path history. HEAD's phrase “release packaging workflow” describes local tooling, **not an Actions YAML workflow**. One visible completed successful dependency-graph run, at `4db0389`; Actions artifact collection: zero current artifacts. Workflow-list endpoint was unsupported by the connector; workflow settings/log contents were not inspected. |
| Community | At inspection: 0 stars, 0 forks, 1 subscriber, 0 open issues; issues/wiki enabled, Discussions disabled. Counts can change and do not measure downloads, clones or caches. |
| Hosting | GitHub metadata says `has_pages: false`. Website M13G says canonical domain, Cloudflare account/project and release authorisation remain unconfirmed. No live Cloudflare deployment or SEO/indexing state is established by this audit. |
| Local changes | No unpublished tracked changes or untracked nonignored files at start. Local generated/ignored material exists; this report is a new local deliverable. A file's local existence alone does not establish whether another copy was previously shared. |

Live evidence: [repository metadata](https://api.github.com/repos/uxillary/tray-xmr), [branches](https://api.github.com/repos/uxillary/tray-xmr/branches?per_page=100), [release collection](https://api.github.com/repos/uxillary/tray-xmr/releases?per_page=100), [exact public tree](https://api.github.com/repos/uxillary/tray-xmr/git/trees/664dda59a60b8bfa4c9cd74be48325de26bedff7?recursive=1), [Actions runs](https://api.github.com/repos/uxillary/tray-xmr/actions/runs?per_page=100), [current artifacts](https://api.github.com/repos/uxillary/tray-xmr/actions/artifacts?per_page=100). These observations are dated, not permanent guarantees.

| Live branch | Tip |
| --- | --- |
| `main` | `664dda5` |
| `codex/add-tests-for-load_config-and-fetch_tooltip` | `f3138ca` |
| `codex/find-and-fix-a-bug` | `ad2d26b` |
| `codex/fix-hashrate-display-and-improve-start-mining-feedback` | `0770bd1` |
| `codex/update-comment-in-xmr_balance_check.py` | `fee30d6` |
| `codex/update-regex-to-match-integer-and-decimal-rates` | `6db1994` |

### Component inventory

Counts below partition the 1,027 tracked paths at HEAD. Use `git ls-tree -r --name-only 664dda59a60b8bfa4c9cd74be48325de26bedff7` for the exact versioned inventory rather than maintaining another copied file list.

| Component | Files | Contents and significance |
| --- | ---: | --- |
| `src/` | 127 | React/TypeScript UI, telemetry, state, animation, workshop progression/personalisation, manifests, CSS and tests. |
| `src-tauri/` | 29 | Rust supervised mining/acquisition/config/wallet/contribution code, preferences/device observation, Cargo locks, NSIS/Tauri config, capabilities, tests and icons. |
| `public/` | 80 | Ember mark and processed living-core assets/library/compositions. Public-directory contents are distributed by the frontend build, even if unused by a screen. |
| `artwork/` | 22 | Original/reference artwork and sprite atlases. Already public, not automatically necessary for each binary release. |
| `ember-squish/` | 9 | Character/sprite sheets and UI concept boards. Already public. |
| `scripts/` | 21 | Asset service/pipeline, adapter/profiles/compositions, previews, release materials and tests. Reusable development IP is already public. |
| `docs/` | 104 | Architecture/product/security/roadmap, RQ decisions, design specifications, manifests, historical visual evidence and release preparation. |
| `legal/` | 11 | Privacy/source-delivery contract, release policy, GPL/MPL texts and versioned notice supplements. |
| `legacy/` | 28 | Earlier Python applications/tests/config examples, scripts and images. Retain licence/provenance; do not ship as current Ember. |
| `website/` | 585 | Astro marketing/docs/tools, assets, tests and hosting/SEO plans. Read-only throughout IP01. |
| Root files | 11 | Licence, README, AGENTS, Git settings, npm manifests/lock, HTML and TS/Vite configuration. |

The historical-only paths include old PyInstaller executables, `.pkg`/`.pyz`/`.pyc`, analysis tables, cross-reference HTML, configs and renamed Python/assets. Treat their strings, embedded resources, local paths and any historic configuration as potentially recoverable. No historical binary decompilation or credential certification was performed. Commit author names/email metadata are also public; multiple author identities do not prove multiple people or complete rights ownership.

Current legacy config field names include receiving-address/pool settings and an XMRig path. They are already public blobs; their values were not reproduced in this report. Review whether they are examples or personal information before reusing them. A targeted tracked-filename check found those configs and the website's `.env.example`, without establishing absence of embedded secrets elsewhere.

Local-only observed categories: `.release/` source/notices/relink snapshots and unsigned development installers; `.asset-pipeline/` previews/cache; `dist/`, `website/dist/`, native build/generated output; npm caches/dependencies; test/build logs; ignored `docs/XMRinfo.txt`. Exclude these by default. Do not print or publish personal mining notes/configurations. `.gitignore` is not a confidentiality boundary: release scripts, `legal/release-policy.json` and several readiness/design files are tracked and public despite ignore entries.

### Dependencies and existing inventories

Runtime npm declarations: React/React DOM, Tauri API and Phosphor icons; tooling includes Vite/TypeScript, Tauri CLI and jsdom. Root npm lock contains 161 package entries excluding the project. Rust uses Tauri, reqwest/rustls, Sequoia CNG, ZIP, Windows APIs, sysinfo and crypto/serialization crates. Python asset tooling has a versioned requirements file; the website has separate npm manifests/lock. Legacy Python is a separate historical surface, not the current production dependency graph.

Reuse `.release/materials/notices/dependencies.json`: **478 records (377 Cargo, 101 installed npm)**, conservatively including build dependencies. These are existing local preparation records, not proof of the final linked graph; absent optional platform npm packages explain why this differs from lock-entry count. Source is included there for Sequoia, buffered-reader, five MPL crates (`cssparser`, `cssparser-macros`, `dtoa-short`, `option-ext`, `selectors`) and unresolved cx448. Other licence families include MIT/Apache/BSD/ISC/Zlib/Unicode/BSL; `caniuse-lite` declares CC-BY-4.0. Preserve original per-package and nested notices rather than flattening everything to MIT. Website/legacy dependency review must follow their actual distributed bytes separately.

The existing materials manifest identifies `052f864...`, **dirty: true**, missing cx448 notices and open release gaps. It is neither a qualified snapshot of current HEAD nor an approved publication payload. Do not upload `.release/` wholesale or reuse a development package as an RC.

## 2. Public/private classification matrix

These are **future destinations**, not claims that public material can now be withdrawn. “Release-only” means approved release payload, outside the public development tree; recipients still receive it and may have redistribution rights. Legal delivery requirements override confidentiality preferences.

| Material | Classification | Rule / owner action |
| --- | --- | --- |
| Existing published commits, legacy code, old branches and MIT notices | **Public** | Retain historical access and accurate cutoff notice; no promise of recovery or retroactive exclusivity. |
| Product README, installation/security/privacy/contribution explanations, changelog/support | **Public** | Curated and accurate for the shipped version; do not advertise all Ember source as private or all future code as open. |
| Issues/discussions and public API/architecture documentation | **Public** | Sanitise examples; route sensitive vulnerability reports privately through the later approved contact. |
| Website marketing, guides/tools and intended public media | **Public** | Preserve existing hosting gates; choose curated source versus static output later. Neither needs private app checkout. |
| Future unreleased app changes, experiments, tests, design decisions, internal audits/roadmaps | **Private** | Default for new work; required release build/test scripts or source migrate to the release payload when necessary. |
| Future master artwork, drafts, rejected/unapproved themes, prompts and production pipeline | **Private** | Exclude unless required preferred source/build input; maintain provenance. Current published copies remain exposed. |
| Current shipped Ember preferred source, locks, build/install scripts and rebuild assets | **Legally required source or notices** | Current RQ02 selected delivery includes complete application source; exact scope follows qualified licence review. Do not omit it to satisfy an IP allowlist. |
| LGPL/MPL source, changes and original third-party notices | **Legally required source or notices** | Version matched, accessible with directions; preserve modification/relink rights and notice inheritance. |
| XMRig source/notices | **Legally required source or notices** | GPL text/source directions today; additional complete Corresponding Source if review or a delivery-model change requires it. Never mirror/bundle by accident. |
| cx448 source or binaries incorporating it | **Owner decision required** | Distribution blocked until authoritative terms/notices clearance or separately authorised verified remedy. A private repo does not cure this. |
| Signed installer/app, hashes, dependency inventory, provenance and approved source archive | **Release-only** | Publish only exact qualified bytes and version-bound materials after explicit approval. |
| Public logo/character images and shipped sprite/animation data | **Owner decision required** | Intentionally visible/extractable in use. Decide prospective asset/trademark permissions; do not promise secrecy or revoke prior grants. |
| Proprietary future features/packs or a separately open core | **Owner decision required** | Establish ownership, legal dependency boundary and delivery model before incorporating them into the app. |
| Source maps, PDBs, link maps, verbose crash symbols and intermediate build trees | **Private** | Retain controlled debug access; provide anything actually required for licence/relink compliance through its approved channel. |
| Wallet/pool/worker data, runtime tokens, diagnostics, personal notes, signing/private API keys | **Private** | Never a public release input. Public verification certificates and approved developer contribution destination are different and intentionally reviewable. |
| Signing/publication workflows and rules | **Owner decision required** | Publish useful policy/verification steps; keep credentials, internal operational data and unpublished implementation private. |

## 3. Licensing implications and unresolved questions

### MIT and ownership

Root `LICENSE` is MIT, copyright **2025 adamski**; Cargo and Tauri also declare MIT. MIT allows copying, modification and commercial redistribution subject to retaining its copyright/permission notice. Changing repository visibility or adding a future licence does not withdraw already granted permissions for copies received under MIT. Keep inherited notices in derivatives and mixed distributions. [MIT licence](https://opensource.org/license/mit).

For **new owner-controlled work**, a prospective separate licence, dual licensing or proprietary additions can be considered while respecting inherited rights and dependencies. Verify contributor/contractor assignments and upstream ownership; Git authorship is insufficient. A new copyright year/name does not resolve that. The root licence currently has no observed explicit carve-out for branding/art assets: treat the scope of existing grants as unresolved, **not** as automatically reserved artwork. A future asset notice must identify exact paths/versions and effective date and preserve earlier grants. Qualified review should settle this scope before any licence alteration.

Separate three questions: copyright in software/assets, trademark use that implies official origin, and contractual distribution terms. The MIT text contains no express trademark grant, but a brand policy cannot retract copyright permissions. Verify the Ember/Uxillary names/marks and rights in reference-derived or generated images; do not claim registration, exclusivity, patent rights or copyright in an abstract UX idea. AI-assisted artwork may require jurisdiction-specific copyright analysis. The RQ02 owner representation confirms redistribution permission for shipped artwork/app marks/EA08 references; it is not exclusive chain-of-title proof. Original tooling, animation implementation and authored UX expression can be valuable without assuming every underlying idea is protectable.

For future assets, consider a specific proprietary artwork licence allowing normal app use and necessary compliant modification/rebuild, with separate permission for press/community brand use. Alternatively choose a clear public asset licence. Avoid blanket reverse-engineering bans or artwork terms that frustrate applicable library/source rights. Unshipped editable masters may remain private only where they are not required source/build inputs.

### RQ02 and RQ02A carry forward unchanged

Read together: [RQ02 readiness and gates](RELEASE_READINESS.md), [RQ02A exact findings](RQ02A_LICENSING_DECISIONS.md), [source-delivery contract](../legal/SOURCE_DELIVERY.md), [release policy](../legal/release-policy.json), [RQ03 distribution](DISTRIBUTION.md).

- **LGPL:** Sequoia 2.4.1 and buffered-reader 1.4.1 are LGPL-2.0-or-later. The existing project route uses Library GPL v2 §6(a)/(c), delivering library source plus complete rebuildable application source. This does not itself relicense all Ember as LGPL. LGPL can permit proprietary applications, but static linking still requires a compliant way to modify/relink libraries and terms permitting modification for personal use and reverse engineering for debugging those modifications. A later object-code/relink approach needs demonstrated usable materials and qualified review; do not assume switching a flag or hiding source suffices. [Library GPL v2 §6](https://opensource.org/license/lgpl-2-0).
- **MPL:** retain source for covered files, changes and notices; new independent files in a larger work can have different terms. Maintain actual per-file scope rather than asserting the whole repository becomes MPL. [Mozilla FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/).
- **XMRig:** retain explicit unmodified direct-upstream acquisition of 6.26.0 at revision `b2ca72480c58d197e18c885d9fc1a0c8d517e60a`, pinned archive hash/key and fail-closed verification. No bundled miner. RQ02A's conveying and combined-work questions remain open despite separate processes/downloads. Bundling, mirroring or modifying requires renewed review and complete corresponding build/dependency source where applicable; a tag ZIP alone is insufficient. GPL distribution can require source access and notices, and device-specific Installation Information can require separate assessment. [GPLv3 §§5–6](https://opensource.org/license/gpl-3.0).
- **cx448:** 0.1.1 is selected through Sequoia CNG in production; author manifest declares BSD-3-Clause, but complete authoritative terms/inherited notices remain unresolved. Existing source snapshots themselves contain it. Rights clearance first; otherwise separately authorise the supported-backend/remedy investigation described by RQ03/RQ02A. Never bypass verification, invent a BSD notice, rely on stripping or merely remove it from the notice list.
- **Other packages:** retain complete original licence/NOTICE/AUTHORS materials, including nested native components, attribution and modified-file requirements where applicable. A top-level Ember asset/proprietary licence cannot supersede upstream terms.

### Distribution model comparison

| Model | Benefit | Constraint / recommendation |
| --- | --- | --- |
| Fully public development | Strongest ongoing peer inspection/community contribution | Exposes new implementation and production assets immediately; current baseline. |
| Private development + source-accompanied public releases | Protects unreleased work/history; preserves reproducible inspection and present compliance approach | Shipped source remains available under its terms. **Recommended first step.** No confidentiality promise for released implementation. |
| Open core + private extensions/assets | Can keep a clearly licensed inspectable mining/security core and monetise independently owned additions | Define real module/API and ownership boundaries; LGPL linking, XMRig integration and source delivery still apply. Packaging in a separate directory/process is not a legal conclusion. Rebuilds must work without secret tools/keys. |
| Closed-source app + required third-party materials | Greater potential source control for future code | Needs a reviewed compliant relink/delivery design or reviewed dependency changes, ownership clearance and trust plan; not enabled by a repository split alone. |

Keep mining acquisition, wallet/config validation, consent, process supervision, contribution routing and security policy inspectable at least in each released snapshot. Future proprietary workshop content is a more suitable first commercial boundary than concealed mining logic. Paid support/services, official signed builds or future independent content are possible business options, not a licence entitlement or product commitment. Do not call a restrictive source-available licence “open source”.

Owner/legal decisions before implementation: confirm recommended model/cutoff; choose future public core and asset terms; verify ownership/contributions; determine XMRig conveying/combined-work and source scope; resolve cx448; approve any alternative LGPL mechanism; identify publisher/support/territories/signing. IP01 settles none of those legal gates.

## 4. Recommended repository architecture and platform impact

```text
Private Ember development (future; name unchosen)
  code + tests + master assets + internal plans
       -> private build / existing RQ gates
       -> clean, enumerated export + release-source materials
       -> digest-bound owner approval
       -> narrowly privileged publisher
Public uxillary/tray-xmr (existing address/history retained)
  approved docs + community + release assets + matching source/notices
       -> separately approved website build/deployment
```

Do not push private branches/tags to the public remote. Keep its existing `main` history available. In a later approved implementation, a new **public-content branch** can hold only curated content and become the default after link/hosting review; preserve `main` as the labelled historical development cutoff. This avoids rewriting history or pretending old source disappeared. Branch creation/default changes are not authorised now. GitHub's automatic “Source code” ZIP/TAR for a release tag will describe the public-content tree, **not** private app source: attach and label the independently validated complete release materials explicitly.

| Surface | Impact and preservation plan |
| --- | --- |
| Stars/forks/community | Keeping the same public repository preserves continuity; a newly created public repo does not inherit stars/forks/issues automatically. Current zero counts do not justify destroying future continuity. |
| Making current repo private | GitHub documents erased stars/watchers, detached still-public forks and plan-dependent feature changes. This is not a way to recall public copies. **Not recommended.** [GitHub visibility consequences](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility). |
| Rename/transfer/replacement | Avoid initially. Transfers can preserve Git redirects, but Pages URLs do not follow repository redirects; reusing the old location can destroy redirects. Retain old branch/blob links and document any future paths. [GitHub transfer guidance](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository). |
| Releases/download URLs | Keep owner/repo and approved tag/asset names stable. Never replace bytes behind a versioned release URL silently; preserve old source/notices/checksums with the binary. No current release to migrate was observed. |
| Updater endpoints | No app updater/plugin or live endpoint implemented; Tauri has `createUpdaterArtifacts: false`. Do not invent an existing migration dependency. If introduced later, preserve endpoint compatibility, signing/key rotation and explicit trust policy independently of repository names. |
| GitHub Pages | Not enabled according to live metadata. If later selected, configure a curated public branch/output and validate path/base/domain/TLS. Do not change visibility or DNS as part of separation. |
| Cloudflare Pages | Existing provider project is unverified. Preserve M13G gates. Determine actual repo/branch/root/env/domain first. Keep existing repo connection if appropriate, or use an authorised curated website output; no private app access needed. |
| SEO | Preserve canonical domain, route slugs, trailing-slash policy, sitemap, structured data, redirects and security/download links. Current source plans describe 21 routes; no live indexing/ranking claim. Explicit preview `noindex`; it is not access control. Domain moves require their own redirect/Search Console plan. |

Cloudflare's Git integration can deploy on pushes and create branch previews. During a later authorised migration, pause production/preview auto-deploys before changing branch connections, validate an access-controlled review candidate and then cut over deliberately. Current docs describe disabling auto-deploys and using Wrangler with an existing Git-integrated project; this is not the same as converting its project type to Direct Upload. Inspect provider-supported source switching rather than assume arbitrary repository reconnection. [Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/), [deployment modes](https://developers.cloudflare.com/pages/get-started/git-integration/). No provider state was changed.

## 5. Proposed private-to-public release automation

**Design only; no workflows or credentials created.** Existing `release:prepare`, `release:check`, `release:gate` and artifact association remain mandatory. `release:package:dev` stays unsigned/local/unqualified. Source separation checks add restrictions; they never clear legal, native, signing or owner-approval gates.

1. **Private candidate:** protected reviewed revision, locked dependencies/toolchain and clean checkout; no fork PR publishing, `pull_request_target` execution of submitted code, untrusted dispatch payloads or caller-selected shell/path. Build in an isolated ephemeral runner. No real mining; use established deterministic fixtures. Preserve RQ04/RQ05 native/security/consent acceptance.
2. **Separate exports:** one manifest for public repository content, one for binary payloads, and one for required release source/notices. Generate a proposed exact path inventory privately, review it, and commit its approval before export. Future additions fail closed until listed. Do not reuse broad directory patterns as final authorisation.
3. **Validate from scratch:** create an empty staging directory and copy only approved regular files. Reject missing/unexpected paths, traversal, absolute paths, symlinks/reparse points, duplicate/case-colliding names and references escaping staging. Validate recursive archive contents as well as outer filenames. No `git push --mirror`, source repo clone upload, `git archive` of private HEAD or `upload-artifact: path: .`.
4. **Compliance and leakage gates:** ensure exact source/notices/build inputs are complete, source rebuild/relink is usable and contents correspond to the candidate. Scan for secrets/private paths, source maps, debug symbols, unapproved assets, personal configs and logs. Required source is intentionally disclosed; never remove it to make a leakage check pass. A conflict blocks publication for a new owner/legal decision.
5. **Final bytes:** apply approved signing mechanism with protected signing credentials; verify executable/installer/uninstaller signatures, publisher, timestamp and final hashes. Bind exact final app/installer to source/notices manifest through existing tooling. Run `release:gate` and approved artifact/native qualification. Retain the complete private evidence set and an independently reviewed public provenance summary; no claim of bit-for-bit reproducibility without proof.
6. **Owner approval:** present version, public target/tag, full export list, final SHA-256/manifest digest, licence gaps/status, qualification record and download text. Explicit approval is bound to those bytes and targets; any rebuild/signing/content change invalidates it. RQ05 candidate acceptance is **not** RQ06 publication permission. If protected-environment reviewers are unavailable on the account/plan, use an equivalent recorded manual authorisation bound to the digest; do not silently bypass it.
7. **Minimal publisher:** separate trusted job/workflow with no private source checkout, no build hooks and no execution of the downloaded payload. Use a short-lived GitHub App installation token restricted to the public target, with only necessary Contents/release permission; no organisation administration, Actions write or private development access. Private build `GITHUB_TOKEN` defaults to read-only and cannot publish cross-repository. Keep signing and publishing credentials separate, never expose them to PR jobs, pin actions to immutable reviewed SHAs, restrict allowed target/ref/version and serialise release publication.
8. **Controlled transfer/publication:** pass only digest-verified staging payloads through private storage with short retention and narrowly scoped read access. The publisher verifies approval/digests before any public commit/upload. Publish only under separately authorised RQ06, including required source beside binaries and clearly labelled notices. A public workflow has no private checkout credential. A draft is not treated as a safe place to upload unapproved material.
9. **Post-publication:** read back public asset names/lengths/hashes, notices/source access and website links; verify no unexpected paths/assets. Record receipt and retain exact approved payload/source. Publish a correction/security notice and suspend the channel if mismatch occurs; do not mutate an existing version silently.

### Explicit allowlist design

The following is a **manifest schema example**, not permission to publish these bytes or an implemented file:

```json
{
  "schema": 1,
  "targetRepository": "uxillary/tray-xmr",
  "version": "OWNER_APPROVED_VERSION",
  "files": [
    { "from": "reviewed/README.md", "to": "README.md", "sha256": "REQUIRED_DIGEST", "class": "Public" },
    { "from": "final/installer.exe", "to": "assets/APPROVED_FILENAME.exe", "sha256": "REQUIRED_DIGEST", "class": "Release-only" },
    { "from": "final/source-materials.zip", "to": "assets/APPROVED_SOURCE_FILENAME.zip", "sha256": "REQUIRED_DIGEST", "class": "Legally required source or notices", "memberManifest": "reviewed/source-members.json" }
  ]
}
```

Production entries must enumerate **every file**, with size/hash, provenance/licence and exact archive-member inventories. Repository files, release assets and static site exports need distinct destinations/validation rules. Explicitly prohibit `.git/`, local caches, environment files, credentials, personal mining notes, runtime directories and unapproved logs/symbols/maps. Deny rules are defence in depth; the positive list is authoritative.

Current `sourceFiles()` in `scripts/release-materials.mjs` selects entire `src/`, `public/`, `scripts/`, `legal/` and selected native/docs/root paths using Git tracked **and nonignored untracked** files. It preserves hashes and checks drift, but a future private file inside those directories can enter a newly prepared snapshot. `legal/` also copies wholesale into installed notices. Replace/augment that selection only in a separately authorised implementation, retaining complete legally required source. An exact allowlist can intentionally include proprietary release source if required; its label does not create a legal exemption.

## 6. Build/artifact exposure assessment

| Channel | Current evidence / risk | Proposed control and remaining proof |
| --- | --- | --- |
| JavaScript/CSS | Tauri embeds frontend output; minification does not make code secret. Vite config does not request source maps. Existing local `dist` has 83 files and no `.map`, TS/Rust/Python/PDB files by extension. | Explicitly disable public maps; inspect JS map comments, inline maps/`sourcesContent` and final package, not only extensions. Treat shipped client behaviour as inspectable. No final installer assurance established here. |
| Static assets | `public/` includes processed library/composition resources; current output includes `living-core/`. Unused/unapproved library material can still be copied to output. | Build a reviewed runtime asset subset; validate registry/theme approvals and archive inventory. Keep master/rejected/unregistered assets out. Preserve preview isolation and local cosmetic ownership boundaries. |
| Native executable | Release profile sets LTO and `strip = true`; strings/resources still reveal endpoints, contribution destination, paths and implementation clues. MSVC PDBs/link data may exist separately. | Retain symbols privately with access/retention policy, verify final package/debug-directory/path exposure. Stripping is not secrecy or a remedy for cx448. |
| Installed legal resources | Only `.release/materials/notices/` is configured as extra Tauri resources; no `externalBin` miner. Notices include copied `legal/` content. | Enumerate actual installer and installed resources; ensure no internal legal deliberations/personal metadata enter through whole-directory copying. Keep required notices/source directions. |
| Source archive | Intentionally exposes preferred application and dependency source under current contract, including scripts/manifests/tests selected by exporter. | Separate from GitHub auto-generated source ZIP, strip `.git`/private history and unrelated internal docs, retain all necessary build inputs. Validate it independently. |
| Workflow logs/artifacts | No current downloadable Actions artifacts observed; build commands/logs can disclose environment values, private paths, URLs or source snippets. Current run log bodies unreviewed. | Private builds/logs, minimal summaries, no env dumps/debug tracing, masked secrets, bounded retention; public publisher emits only approved filenames/hashes. Masking alone is insufficient. |
| Development/debug tools | Asset plugin is `apply: 'serve'` and opt-in, with loopback/origin/token checks. Runtime code and static resources still need a production inventory. | Verify dev endpoints, fixtures, preview pages and test-only content are absent/inert in released builds. Do not ship an authoring service or expose it remotely. |
| Metadata/caches | Historical Python build outputs and Git author metadata already public; local release manifests can reveal revisions/toolchains/dirty status. | Review public provenance fields deliberately. No private remote URLs, tokens, usernames/home paths or build logs; do not redact mandatory legal identity/notices. |

Source exclusion is not a security control for mining. Keep signature/key/hash pinning, bounded extraction, authenticated loopback telemetry, supervised owned process cleanup and consent enforceable regardless of repository access. No obfuscation, antivirus evasion, hidden contributions or weakened verification is proposed.

## 7. User trust contract

Publish an accurate versioned explanation of what is inspectable, what is proprietary, and why the repositories differ. Do not market a releases-only tree as the complete development repository. Provide exact release source/digests/notices and a plain explanation of the official build relationship; hashes establish identity, signing establishes publisher provenance, neither proves safety.

Preserve [security requirements](SECURITY.md) and [privacy disclosure](../legal/PRIVACY.md): mining only after explicit setup/review/Start, visible state and effective Stop/Quit; no mining on install, launch, update or recovery. No seed phrases/private keys; public wallet/pool/worker data remain privacy-sensitive and excluded from diagnostics/builds/releases. No app analytics uploader currently exists. Any future commercial service/remote feature needs its own explicit scope and consent, not an implied entitlement from the licence.

Keep the **19:1 user/developer scheduled active-time contribution**, fixed destination, restarts and separate upstream **1% XMRig donation** inspectable and disclosed. They are not guaranteed payout percentages. Cosmetic ownership/progression has no financial value and cannot secretly change mining, contribution routing or security controls. Keep verified upstream acquisition and fail-closed repair, redacted diagnostics and local ownership boundaries. Private development must not hide the facts users need to judge trust.

## 8. Migration and rollback plan — future authorisation required

| Phase | Action | Exit / rollback |
| --- | --- | --- |
| Inventory checkpoint | Record approved public cutoff refs, repo settings/rules, releases/assets, hosting settings, URLs and immutable backup. Review historical secrets separately without printing them; rotate any proven exposed secret. | Owner approves snapshot and scope. Backups contain public history and any private data under appropriate controls. |
| Private development setup | Create an independent private repository/import after authorisation; verify visibility, collaborators, integrations and branch protection. Disable mirror/push automation; use clearly named remotes and local push guards. Do not make it a public fork accidentally. | Test read/write boundaries. If unsuitable, stop new publication and keep work private/local; no public cleanup is needed. |
| Public front preparation | Retain old `main` history and URLs. Prepare curated content branch/default proposal and accurate cutoff/source links. Set public contribution expectations; review future contributor licensing/DCO/assignment requirements. | Review staged content before any push; preserve previous default and website settings for restoration. |
| Export rehearsal | Implement allowlists and credential isolation; run dry export privately, validate required source/rebuild and seeded exclusion tests, then review exact payload. | No public uploads during rehearsal. Fail closed on any new/unapproved file or legal conflict. |
| Hosting cutover | Only if separately authorised, pause auto deployments/previews, preserve production domain/routes/env and validate curated website output/source. | Repoint to previous approved branch/build or redeploy prior known-good static output. Preserve DNS/custom domain unless a separate domain migration is approved. |
| First separated release | Close existing legal/native/signing gates, approve exact bytes under RQ05, then obtain explicit RQ06 publication instruction. Verify source/binary association and public access. | Retain last approved release and source. If bad, suspend new distribution and issue an explicit notice; preserve licence access and incident evidence. |

Repository rollback means restoring known public content/default/workflow/hosting settings, **not** pushing private development history back. If leaked, stop the publisher and revoke/rotate implicated credentials, assess public copies and notify affected users as appropriate; deletion cannot guarantee recall. Any history cleanup or takedown requires its own authorisation and cannot revoke downstream licence grants.

Application rollback is separate: current `allowDowngrades: false` remains. Follow RQ03's reviewed schema-compatible recovery/backup plan, never silently downgrade or start mining. Preserve prior approved installers, matching source/notices and hashes for their applicable availability period. Reverting repository settings alone cannot undo downloaded bytes, published licences, detached forks or SEO effects.

## 9. Reusable Uxillary separation strategy

For each project, record six independent boundaries: **ownership**, **development visibility**, **runtime distribution**, **required source/notices**, **public communications**, and **publication authority**. A public/private folder name addresses only one of them.

Reuse this sequence: inventory public history and live endpoints; establish rights/dependency duties; classify future material; retain stable public identity; keep development private; define exact versioned export manifests; validate recursive payloads and source completeness; isolate build/sign/publish privileges; bind owner approval to final digests; preserve release/source retention and rollback. Default new files to private/unapproved until intentionally classified. Reassess when dependencies, miner acquisition, bundling, commercial features, contributors or hosting providers change.

Each Uxillary project needs its own licence/asset schedule, legal gates, source-delivery method, credential scope and URL inventory. Do not transplant Ember's LGPL/GPL conclusions to a different graph, or turn this audit into a generic permission to publish. Maintain a small decision register linked to existing release records rather than duplicating every inventory/report.

## 10. Phased implementation roadmap and owner review

| Milestone | Scope | Acceptance / dependency |
| --- | --- | --- |
| **IP01 — this audit** | Exposure evidence, classification, architecture/licensing options and workflow plan | Complete for owner review; no migration authorisation implied. |
| **IP02 — policy and rights decisions** | Approve cutoff/architecture, inspectable core, asset policy/ownership and future licensing; obtain qualified review | Resolve RQ02/RQ02A questions or define separately authorised remedies. No licence edits without explicit approval. |
| **IP03 — repository boundary** | Authorised private repo setup and curated public front, protections/remote guards, preserved history/URLs | Verified permissions and provider plan capabilities; no accidental deployments. Separate approval for remote creation/push/default/settings changes. |
| **IP04 — release export boundary** | Exact allowlists, private dry run, packaging/resource/map/symbol checks and restricted publisher | Negative tests with dummy secrets/unapproved files; complete matching source/relink test; preserve existing gates. No real credentials in fixtures or mining. |
| **IP05 — qualified release integration** | Apply RQ04 native acceptance and RQ05 final candidate approval to separated release | Same final bytes/source/notices/signatures; owner acceptance remains pending until performed. |
| **IP06 — authorised publication** | Execute RQ06, verify URLs/downloads/source and any separately approved hosting cutover | Explicit publication authorisation; retain recovery/source availability. |

Owner review requested on the **recommended private-development/source-accompanied-release model**, retaining the existing public repository and historical source, followed by a separately scoped decision on open core/future asset licensing. Existing XMRig, cx448, publisher/signing and RQ04–RQ06 gates remain open. **Stop after IP01.**

Verification for this milestone: read-only Git/API inventory and full HEAD blob comparison; targeted configuration/source/exporter inspection; reuse of existing dependency/materials records; local output file-type/map inventory; authoritative licence/platform references. No production code changed, so no build/test suite was run. No release qualification, subjective visual acceptance or legal clearance is claimed.
