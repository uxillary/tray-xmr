# IP02 — Private development architecture

**10 December 2026 · owner approval pending.** IP01 is owner accepted and remains the authoritative exposure baseline. Local HEAD is now `e2ca68208715154242203e23981f9a3e70f27f64` (IP01 committed), matching local `origin/main`: 90 main commits, one local branch, five additional remote-tracking branches, no local tags, clean starting working tree. Remote freshness was not re-audited. This is a proposal; none of the migration commands below were executed.

## 1. Proposed architecture

Recommend **`uxillary/ember-private`** as an independent private repository and the canonical home for future desktop, website, artwork and tooling development. Its name clearly distinguishes development from the historical public identity. Availability is unverified; actual visibility/access, not its name, enforce privacy. Create it empty and independently, not by transferring or forking the public repository.

Keep **`uxillary/tray-xmr` public** with its identity, history, branches, URLs, stars, forks and releases intact. Stop ordinary development there at an approved cutoff. Future writes are reviewed public documentation, website exports and release distribution. Never merge private commits into it: even an innocuous final diff can expose private ancestors.

Keep one canonical source tree containing the existing `website/`, artwork and tooling. No new website/artwork repos, submodules, second development installation or publication service. A lightweight independent public checkout is an export destination only. Initially retain the public default branch and website layout. IP01's curated-default-branch option can wait until justified; it is not necessary to migrate development safely.

Versioned release source remains available under the current compliance approach; private Git history need not be public. No existing MIT rights are retrospectively restricted, and repository privacy does not enable closed-source distribution.

## 2. Directory ownership matrix

“Private” means future canonical authoring; previously published copies remain exposed. Required release source overrides confidentiality preferences.

| Paths/material | Canonical ownership | Public boundary |
| --- | --- | --- |
| `src/`, `src-tauri/`, root manifests/locks/build configuration | Private desktop development | Exact shipped source and necessary rebuild/relink inputs accompany releases under the selected RQ02 route. No branch sync. |
| `website/` source/tests/lock/config | Private website development in the same repo | Export approved site source/content/build inputs into public `website/`, preserving hosting layout; internal notes stay private. No IP02 website edits. |
| `artwork/`, `ember-squish/` | Private artwork authoring | Approved public/press media and required release build/preferred-source inputs only. Previously published grants remain intact. |
| `public/`, runtime manifests, native icons | Private runtime asset maintenance | Every packaged asset must be reviewed, including unused library files copied by Vite. Keep unapproved themes/accessories unequippable. |
| `scripts/` | Private development tooling | Only specifically approved public-site scripts or scripts required for compliant release rebuilding. No whole-directory publication. |
| `docs/` | Private plans, roadmap and decision history | Curated user/security/distribution docs and release notes; preserve milestone IDs and evidence internally. |
| `legal/`, `LICENSE` | Private maintenance; third parties retain rights | Required licences/notices/source directions public with releases. Internal legal notes must not enter wholesale copied notice paths. No licence change. |
| `legacy/` and inherited Git history | Retained in both histories | Historical provenance and MIT notices remain. Do not package as current Ember. |
| `AGENTS.md`, local project instructions | Private canonical development policy | Carry unchanged during migration; later approved separation rules can be added. Follow existing source-delivery inclusion where applicable. |
| `.release/`, `.asset-pipeline/`, targets, caches, `dist/`, logs | Local/private generated state | Never bulk-sync. Only approved final binary/source/notices/manifests/hashes leave this boundary. Unsigned development artifacts remain local. |
| Wallet/config/runtime data, personal notes, credentials | Owner/local machine | Never public inputs. Public verification certificates differ from private keys. |

Maintain distinct exact allowlists for public repository content, website export and release payload/archive members. Additions fail closed. `.gitignore` and directory exclusions cannot substitute for positive selection. A source-completeness/confidentiality conflict blocks publication for review; it does not justify omitting required source.

## 3. Exact origin and scope of the LGPL commitment

| Origin | Finding |
| --- | --- |
| `7a63211` | Introduced Sequoia for verified XMRig provisioning. Current Windows `crypto-cng` graph includes Sequoia 2.4.1 and buffered-reader 1.4.1; both original crate manifests declare LGPL-2.0-or-later. This is Ember's verifier, independent of XMRig GPL obligations. |
| RQ01, `1e5a264` | `docs/RELEASE_READINESS.md`, “Other dependencies and linking”, recommended exact library source plus complete buildable Ember source/locks/instructions and a modified-library rebuild demonstration. |
| RQ02, `2cc4d0c` | Introduced `legal/SOURCE_DELIVERY.md`, `legal/release-policy.json` and source-materials tooling. Policy selects Library GPL v2 §6(a)/(c), library source plus complete rebuildable application source, **without application relicensing**. RQ02 records modified-library linking evidence. |
| Current implementation | `sourceFiles()` selects application/native source, assets, scripts, legal and selected root/docs files. Dependency source is gathered separately; hashes/drift checks and final artifact association preserve correspondence. Tauri installs generated notices. |

**Licence requirement versus project choice:** Library GPL v2 §6(a) allows the application as **object code and/or source** sufficient for modifying the library and relinking; §6(c) allows equivalent download access to these materials. It does not require private Git history or all internal development documents. RQ02 chose complete rebuildable application source instead of maintaining a separate relinkable object-code distribution. Necessary build data/utilities still matter. [Library GPL v2 §6](https://opensource.org/license/lgpl-2-0).

Use the correct licence/version numbering: in **Library GPL v2**, the three-year written-offer alternative is §6(b), not §6(c). Preserve notices and personal modification/debugging reverse-engineering permissions. Another route needs qualified review and demonstrated usable relink materials; IP02 does not substitute one. This is a source-delivery constraint, not automatic LGPL relicensing of all Ember. [Exact text](https://opensource.org/license/lgpl-2-0).

The current project contract is therefore: matching application snapshot, LGPL/MPL source, necessary build/installation inputs, assets and notices with usable rebuild directions, accessible beside binaries. It does not automatically include unshipped masters, unrelated website development, private history or every plan. Determine required preferred-source/tool inputs before excluding them. The exporter currently over-includes broad directories and nonignored untracked files; IP04 may narrow selection only while proving completeness. See [source delivery](../legal/SOURCE_DELIVERY.md), [readiness](RELEASE_READINESS.md) and [IP01](IP01_REPOSITORY_SEPARATION_AUDIT.md).

Preserve all MIT copyright/permission notices, existing public grants, MPL covered-source duties and third-party notices. Keep **XMRig conveying/combined-work/source review** and **cx448 0.1.1 authoritative terms/notices** unresolved. Preserve the pinned, unmodified direct-upstream downloader and cryptographic verification. No repository operation clears these gates or authorises new asset/proprietary licences. Future open-core and artwork terms remain separate decisions.

## 4. Local workspace and Codex continuity

```text
C:\Users\trigg\Documents\GitHub\tray-xmr\
    existing checkout; future origin = uxillary/ember-private
    only development environment: desktop + website + art/tools
C:\Users\trigg\Documents\GitHub\ember-public\
    lightweight public export checkout, created only when needed
OWNER_SELECTED_PRIVATE_BACKUP_LOCATION\IP03-checkpoint\
    refs, Git bundle and complete working-state backup
```

Keep the existing local path initially despite its historical name. This avoids coupling migration to folder relocation or a new Codex project. Carry `AGENTS.md`, `.agents`/`.codex` instructions if present, roadmap/design records, environment files and ignored working assets in place. These are not all transferred by Git pushes. Credentials remain in secure credential storage, not repository files.

Retain the existing Codex project/chat association; do not delete/recreate chats or assume Git transports app-managed history/settings. During IP03 verify the existing project opens the same checkout, reads its instructions and sees the private remote before resuming work. App persistence across a remote rebind is not tested here. Label the public export checkout clearly PUBLIC and give it publication restrictions. No app/project settings change now.

Preserve milestone IDs, pending owner acceptance and existing commands. No dependency reinstall or build is needed solely to change remotes. Existing no-real-mining, consent/security and Living Workshop constraints continue. Additional worktrees are unnecessary; if later needed, follow the existing Codex worktree location/attachment rules.

## 5. Remote configuration and accidental-push prevention

Final development state: **only private `origin`**. No public remote remains after verified import. Use explicit private destination/refspec pushes; `push.default=nothing` rejects an unspecified refspec. Disable automatic tag-following/mirroring. Review effective configuration, including global/includes, URL rewrites, branch overrides, custom push refspecs, multiple push URLs, hooks and GUI clients. [Git configuration](https://git-scm.com/docs/git-config), [push semantics](https://git-scm.com/docs/git-push).

Use a credential scoped to **ember-private only**, such as a fine-grained token with required private Contents access stored through the secure helper. Enable repository-path credential matching. No tokens in URLs, commands, scripts or `.env`. A broad owner login, connector or GUI may retain independent public-write access; local Git safeguards cannot restrict those channels. Public publication later uses a separate scoped credential available only for the approved step. No extra GitHub App/service is necessary initially.

Install one small local `pre-push` guard during IP03: allow only the exact approved private push URL and reviewed destinations; reject unexpected targets/deletions/force operations. Check its hook path and test against a local fixture/invalid target, **never by attempting a real unwanted public push**. Hooks can be bypassed, so this is an accident guard alongside scoped credentials, not an access-control guarantee. Tracking a hook file does not install it.

The public export checkout has no private remote; disable default pushes and normally disable its push URL. Unlock it only for an explicitly approved export commit. Build new public commits from reviewed file contents on the public branch; never merge/cherry-pick private commits or copy `.git/`. Private ancestry must remain unreachable from public refs.

## 6. Exact migration procedure — future authorisation required

Do not execute until IP03 is explicitly authorised, including remote creation/import. Refresh refs/status before starting. Stop on mismatches; no force/mirror pushes, reset, automatic stash, cleanup or overwriting backups. Commands assume the existing checkout and an empty private target.

### A. Checkpoint and backup

1. Pause development/Git writers/auto-push, including linked worktrees. Record `git status --porcelain=v1 --untracked-files=all`, `git worktree list --porcelain`, `git for-each-ref`, `git stash list`, HEAD and remotes. Record push/helper/hook settings without printing credentials.
2. Make a private filesystem backup of the entire checkout, **including `.git`, index, working/untracked/ignored files, local instructions, stashes and reflogs**. Capture linked worktrees separately. Store outside repository/export roots with restricted access. Do not copy OS credential stores blindly.
3. Supplement with `git bundle create ABSOLUTE_PRIVATE_BACKUP_PATH/ember-before-IP03.bundle --all` and `git bundle verify ABSOLUTE_PRIVATE_BACKUP_PATH/ember-before-IP03.bundle`. The bundle does not capture dirty/index/untracked/ignored state, config/hooks or all reflog-only objects. Check restored refs/tree hashes locally before trusting the backup.
4. Preserve staged/unstaged/untracked work **in place**, including these documents if still uncommitted. Remote rebinding does not require a clean tree. Do not `git add .` or create a migration commit merely to move it. Uncommitted work reaches the private server only after a later approved private commit; the backup protects it meanwhile.

### B. Establish private origin

5. With explicit authorisation, create empty independent **private** `uxillary/ember-private`, without initial README/licence/gitignore. Verify owner, visibility, selected collaborators/integrations and empty refs through authenticated provider metadata; configure the scoped credential. Do not connect hosting/publication automation.
6. Run these **proposed local changes** in the existing checkout:

```powershell
git remote rename origin public-readonly
git config --local --replace-all remote.public-readonly.pushurl https://disabled.invalid/no-public-push
git remote add origin https://github.com/uxillary/ember-private.git
git config --local push.default nothing
git config --local remote.pushDefault origin
git config --local branch.main.pushRemote origin
git config --local push.followTags false
git config --local remote.origin.mirror false
git config --local credential.useHttpPath true
```

Verify `git remote get-url --push --all origin` and `public-readonly`, effective branch overrides and URL rewrites. Clear unexpected private-origin push refspecs/extra URLs only after recording them. Install/verify the private-only hook before any push. `.invalid` is a disabled destination, not a real service.

### C. Import enumerated refs without rewriting

7. Import the approved local main, retaining its commit IDs:

```powershell
git push origin refs/heads/main:refs/heads/main
```

Import each historical branch using this explicit mapping and its checkpoint OID:

```powershell
git push origin refs/remotes/public-readonly/codex/add-tests-for-load_config-and-fetch_tooltip:refs/heads/codex/add-tests-for-load_config-and-fetch_tooltip
```

Repeat the mapping for `codex/find-and-fix-a-bug`, `codex/fix-hashrate-display-and-improve-start-mining-feedback`, `codex/update-comment-in-xmr_balance_check.py` and `codex/update-regex-to-match-integer-and-decimal-rates`. Review any additional branches from the refreshed inventory individually. No checkout/merge/rewrite is needed. All historical tips were main ancestors at IP01; preserving names retains provenance.

8. No local tags exist now. If present at cutover, review/import each with `git push origin refs/tags/TAG_NAME:refs/tags/TAG_NAME`, preserving annotated/signed objects. Never retag another commit. GitHub Releases/issues/settings are not Git objects: keep them publicly in place, not recreated privately. Private candidate tags never auto-publish. Future public release tags target public distribution commits; a separate manifest maps them to private build revisions.
9. Compare every imported OID with the checkpoint using `git ls-remote --heads --tags origin`; verify private default `main`, visibility/access and main ancestry/object availability. Preserve local notes/stash/recovery refs locally unless explicitly selected for private import. Inspect `.gitattributes`, `.gitmodules` and local metadata for LFS/submodules; if used, verify their actual objects/access separately. Ordinary ref equality alone does not prove those payloads transferred.

### D. Finish cutover

```powershell
git fetch origin
git branch --set-upstream-to=origin/main main
git remote remove public-readonly
git remote -v
git status --short
```

10. Remove the temporary public remote only after every required branch is verified privately. This removes local tracking/configuration, **not public server branches**. Review other local branches' private upstream/push settings individually. Verify staged/unstaged/untracked/ignored files and stashes are unchanged; retain backups. Check Codex project/instructions/roadmap continuity. Public state must remain unchanged.
11. Create the lightweight public checkout only when export work needs it; no desktop tooling install. Verify private-only destination and that unqualified `git push` fails locally. Resume development after checks pass. Do not test safeguards through unwanted network writes.

Git supports independent history duplication; enumerated pushes here deliberately replace indiscriminate mirror-pushing. [GitHub duplication guidance](https://docs.github.com/en/repositories/creating-and-managing-repositories/duplicating-a-repository).

## 7. Website and release continuity

| Surface | Plan |
| --- | --- |
| Public GitHub | Same repository, historical refs/URLs/community/releases. Publish an accurate development-cutoff explanation only after explicit public-write approval. |
| Website | Private canonical `website/`; allowlisted intended site source/build inputs exported into existing public layout. Public fixes return to canonical private source before re-export. No second authoritative source tree. |
| GitHub Pages | Disabled at IP01; no migration needed now. If later selected, approve public branch/output/base paths/domain/HTTPS separately. |
| Cloudflare Pages | Actual project/domain settings remain unverified. Keep existing public repo/branch/root if connected. Check automatic production/preview deployment triggers before any public push, pausing/coordinating them only with authorisation. No provider migration required. |
| SEO | Preserve canonical origin, routes/slugs, trailing slashes, sitemap/schema, redirects and download links. Preview noindex is not confidentiality; protect private previews with access controls. |
| Releases | Keep public release URLs and existing assets unchanged. Explicitly export qualified binaries plus matching source/notices/hashes. GitHub's automatic tag ZIP is not the private application source snapshot. |
| Future updater | None exists; preserve manual verified installation and `createUpdaterArtifacts: false`. Any later endpoint/key rotation needs its own design, not a private GitHub URL or silent trust change. |

Cloudflare Git integration can build on pushes and create branch previews; even a documentation push may affect hosting. Confirm actual branch controls. [Cloudflare documentation](https://developers.cloudflare.com/pages/configuration/git-integration/). Preserve [M13G](../website/docs/m13g-release-readiness.md) gates; website code/config and production services remain unchanged.

Start with manual reviewed exports. Stage exact files, inspect archive members/maps/symbols/private data, bind owner approval to final hashes and publish only through the separate public checkout/credential. No private-to-public Git sync. Reuse IP01 automation design only when needed. Preserve `release:prepare`, `release:check`, `release:gate`, signing/source association and RQ04–RQ06; unsigned development packaging remains unpublishable.

## 8. Rollback plan

- **Before import:** stop and retain the original checkout/checkpoint. Restore recorded local settings if needed, keeping public pushes disabled. Public server state was never changed.
- **Partial import:** retain the private target; compare/fix missing refs with explicit ordinary private pushes. No deletion or mirror push is necessary.
- **After private work begins:** keep new work private/local. If the remote fails, back up or use an approved private replacement; never revert to public development pushes. Record newer work before restoring any checkpoint.
- **Working-state failure:** restore backups into a separate approved recovery directory, compare and reconcile; do not reset/overwrite unrelated work. Filesystem backup protects index/ignored/reflog state absent from the bundle.
- **Later public export/hosting failure:** with authorisation restore public content/settings or prior approved site output. Preserve versioned binary/source/notices access. Application downgrade remains separately controlled by RQ03 (`allowDowngrades: false`).
- **Exposure incident:** suspend publication, rotate implicated credentials and assess scope/users. Public cleanup requires separate approval; deletion cannot guarantee recall or revoke prior MIT grants.

## 9. Owner decision checklist

- [ ] Approve independent private `uxillary/ember-private`; verify availability/privacy at creation.
- [ ] Approve keeping the current local path and combined desktop/website/art/tooling source tree.
- [ ] Select exact cutoff/ref inventory and private backup location; capture all worktrees/dirty/ignored state.
- [ ] Approve private access/integrations, scoped credential/push guard and named public publisher.
- [ ] Retain public history/default/layout initially; no default-branch change needed to migrate.
- [ ] Confirm website provider/project/domain/production branch, or record “not deployed”; approve any deployment-affecting changes separately.
- [ ] Retain RQ02 source-accompanied delivery and prior MIT rights; scope future open-core/asset terms separately.
- [ ] Preserve XMRig/cx448, publisher/signing/native qualification and publication gates.
- [ ] Authorise IP03 implementation separately; IP02 acceptance alone does not permit creation/import/push.

## 10. Updated IP01–IP06 roadmap

| Milestone | Status / scope | Exit |
| --- | --- | --- |
| **IP01 — Exposure audit** | **Owner accepted.** Authoritative historical exposure baseline. | No retrospective privacy/licence claim. |
| **IP02 — Private architecture** | **This proposal; owner approval pending.** Single private canonical tree, migration/ownership/safeguards and exact LGPL scope. | Architecture/checklist approval; stop here. |
| **IP03 — Authorised migration** | Future: checkpoint, private creation/enumerated import, local remote rebind, credentials/guards and Codex continuity. | Matching refs/working state, verified privacy, no public changes required. |
| **IP04 — Allowlisted export** | Future: manual export first, exact inventories/leakage/completeness checks and necessary rights/boundary decisions. | Reviewed public payload and compliant source rehearsal; no publication implied. |
| **IP05 — Qualification integration** | Reuse RQ04/RQ05 for the resolved exact candidate. | Evidenced legal closure, native/signing/source association and owner RC acceptance. |
| **IP06 — Authorised publication** | RQ06 only on explicit instruction; hosting changes separately approved. | Verified public downloads/source/notices/URLs and retained recovery/availability. |

Verification: focused local Git/config/history and RQ02 source/policy/exporter inspection; authoritative Git/LGPL/Cloudflare references. IP01 inventories reused. Documentation only: no builds/runtime tests, mining, screenshots, Computer Use, remote writes, licence changes or production changes. **Stop after IP02 for owner approval.**
