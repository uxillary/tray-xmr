# D04D — Guided setup, reliability & visual cohesion

Implemented locally on 6 December 2026. Owner visual/native acceptance remains pending. D04C was present at HEAD `6da0c0d`; the working tree was clean at inspection. Existing application structure and functionality were preserved. No commit, push, publication or website change was made.

## Engine investigation

**The installation failure in the owner recording remains unexplained.** The old command discarded its underlying error, so neither the recording observations nor current source identifies its actual cause. No owner logs or security notifications were supplied. No cause is attributed to Defender, networking, signature verification or permissions without evidence.

Confirmed findings:

- The native `provision_xmrig` command reduced every provisioning error to one generic connection/storage message. The frontend then discarded even that message and could render an additional unrelated “couldn’t save” banner. These feedback defects are corrected.
- The official [v6.26.0 release](https://github.com/xmrig/xmrig/releases/tag/v6.26.0) and [asset listing](https://github.com/xmrig/xmrig/releases/expanded_assets/v6.26.0) list `SHA256SUMS`, `SHA256SUMS.sig` and `xmrig-6.26.0-windows-x64.zip`. The published archive SHA-256 matches the existing pinned `bba8097c…7d9e147`. This checks published metadata, not owner-machine download reachability or successful installation.
- Provisioning retains bounded HTTPS downloads, approved GitHub redirect hosts, the pinned public key/fingerprint, detached manifest signature validation, strict manifest parsing, pinned archive digest, safe ZIP layout/path/size/CRC handling, atomic promotion, verification metadata and fresh executable hashing. Repair rollback remains in place. No verification or security control was weakened.
- Files remain under `%LOCALAPPDATA%\Ember\miners\xmrig\6.26.0`, with sibling staging/repair directories. User configuration persistence stays in the existing separate setup service. Saved pool settings do not establish connectivity.
- Existing release Windows GUI subsystem, XMRig `CREATE_NO_WINDOW`, helper-process suppression, Job Object ownership, captured developer output and diagnostic boundaries remain unchanged. The latest owner observations report no separate terminal; packaged console behavior was not tested here.

## Provisioning feedback

The existing provisioning state enum now reaches React through a per-operation Tauri IPC channel. Preparing, Downloading, Verifying and Installing are emitted at actual Rust boundaries. Downloading/Verifying can recur because the signed manifest is checked before downloading and hashing the archive. Ready is emitted only after final installed verification. The initial command request is labeled as pending until Rust supplies a stage. No simulated production stages, percentage estimate, timer or additional poller was added.

Failures distinguish network/download, release HTTP availability, signature, integrity/source limits, extraction, local filesystem, installation verification records, unsupported devices, active-process guards and internal failures. Safe HTTP status and Windows file error numbers are retained where available. Only Windows errors 225/226 establish a security-software block; access denied and missing files alone do not. Configuration read/save failures retain their separate setup recovery treatment. There is one installation error presentation, explicit supported retry, expandable technical information, safe clipboard copying and a clear verified state.

Diagnostics contain fixed allowlisted messages, category, public pinned metadata and safe numeric codes. Raw error chains, usernames, paths, wallet addresses, configuration and authorization material are never copied. The latest native provisioning state is also appended to the existing `copy_diagnostics` report in memory for this app run. Nothing adds persistent analytics/log retention.

## Guided setup and visual hierarchy

- Five stages: Engine, Wallet, Pool, Power, Review. A missing/unverified engine is first; a verified engine is marked complete and returning users go directly to the next incomplete stage or Review. Installation success stays visible until Continue. No mining starts during installation or completion.
- The page introduction, current-stage navigation, focused stage content and action footer form one composition. At normal desktop heights the content scrolls inside the setup frame while navigation/actions remain available. At short/narrow/high-zoom viewports it switches to natural page scrolling and flowing actions. Stage headings receive focus; rejected fields receive focus and scroll into view. Actions outside the content area submit their associated forms. Actual layout/AT acceptance remains pending.
- Wallet leads with a prominent, wrapping public-address textarea, paste whitespace trimming and associated invalid feedback. Guidance explicitly excludes private keys, recovery phrases and passwords. Existing authoritative wallet validation remains in Rust.
- Pool retains host/IP, port, worker and TLS semantics. The example host is explicitly illustrative; no pool is selected and no connectivity claim is made.
- Power retains the three backend profiles, genuine thread counts/capacity and visual allocation bar, with consistent icons and selection states. Labels distinguish configured threads from measured CPU utilisation. Profile selection uses the existing save-and-advance behavior.
- Review groups engine, wallet, pool and power, followed by contribution/upstream donation and consent/readiness. A labeled 19:1 visual explains **active mining time**, not guaranteed reward share. Developer wallet, 5% time contribution, separate 1% XMRig donation, restart/reconnection implications, accounting lifetime and risk disclosures stay visible before consent, outside technical disclosures. Revision-bound acknowledgement remains authoritative. Finish setup routes to Home.
- Shared graphite/warm Ember tokens unify heading/body/label hierarchy, readable secondary text, primary/secondary/disabled buttons, inputs, errors, focus, icons and spacing. Amber stays selective. Settings groups Application, visible Device information, secondary Advanced diagnostics and About, with real device icons/measurements and a Mining setup route. Statistics controls/figures and Activity readability receive small consistency refinements.

The five destinations, state-specific Home, owned Start/Stop, workshop artwork/behavior, analytics definitions/history bounds, genuine event buffer, single existing polling sources, draft preservation, validation, explicit consent and contribution scheduling/accounting are preserved. No Smart Mining, earnings, new mining controls, metrics, retention or website work was introduced.

## Verification

| Check | Result |
| --- | --- |
| TypeScript | `npx.cmd tsc --noEmit` passed; also checked by production build. |
| Production build | `npm.cmd run build` passed. |
| Full frontend tests | **84/84 passed**. Includes failure categories/safe fallback, unsupported devices and existing component/history/event/workshop tests. |
| React DOM interactions | **27 D04D + 30 D04C + 11 Insights checks passed** with an in-memory command backend. Covers genuine stage callbacks, indeterminate pending state, failure/retry/success, current-stage focus, validation, paste/drafts, footer/form association, consent/completion, Home recovery, all destinations, Start/Stop, history and journal preservation. No native command was invoked. |
| Focused Rust | **12 provisioning tests passed**, including signature rejection, archive safety, tamper/provenance/readiness/repair contracts, sanitized category mapping, Windows security/error distinction and completed-engine handling without downloads. |
| Native compilation | `cargo check --manifest-path src-tauri/Cargo.toml --offline` passed. |
| Assets | `npm.cmd run assets:check` passed for unchanged v1/v2/v3 workshop assets. |
| Production isolation | Built JavaScript excludes preview route/fixture markers and D04C/D04D interaction harnesses. |
| Diff | `git diff --check` passed; no website, workshop artwork, mining supervisor or contribution scheduler edits. |

Checks used installed Node **26.14.0** from `C:\Program Files\nodejs` and Python **3.10.9**, with command-local PATH only. The default shell Node 22.2.0 cannot load the pre-existing jsdom 31 dependency; no global runtime/dependency changes were made. A temporary npm runtime lookup could not reach DNS and was stopped; the existing local Node 26 was used instead.

One in-app browser attempt to the running local preview returned `ERR_CONNECTION_TIMED_OUT`. It was not retried or replaced with native automation. No screenshots or rendered acceptance are claimed. DOM tests establish behavior and composition, not geometry, contrast quality, packaged behavior or actual mining performance. No real engine installation, integration diagnostic or mining was run.

## Owner test and shortest diagnostic procedure

Build the changed standalone release from PowerShell:

```powershell
Set-Location 'C:\Users\trigg\Documents\GitHub\tray-xmr'
$env:PATH = 'C:\Program Files\nodejs;' + $env:PATH
node --version
npm.cmd run tauri -- build --no-bundle
```

After a successful build, close the build terminal and double-click:

`C:\Users\trigg\Documents\GitHub\tray-xmr\src-tauri\target\release\ember.exe`

This is the standalone GUI executable, without an installer. An older executable does not contain D04D. For native development instead, run `npm.cmd run tauri -- dev`; its build terminal is expected developer output. Close any existing Vite listener on port 1420 before using Tauri dev. The release build and packaged launch were not performed here.

1. From Home choose **Set up Ember**, or open **Mining setup → Engine**. If already verified, check the completed Engine stage; do not delete an existing installation just to test first run.
2. Choose **Set up engine** or **Repair engine** once. Observe actual stage text. Installation does not mine and does not require a wallet.
3. **If it fails, before retrying or quitting:** open **Technical information & diagnostics → Copy engine diagnostics** and paste that short report into this chat. Include the displayed explanation and whether Windows showed a security notification. Do not send wallet secrets or raw configuration. This category/code evidence is the missing blocker to identifying the recorded failure; no speculative installation fix is claimed.
4. If needed, enable **Settings → Advanced / Diagnostics → Diagnostics mode**. On Activity, use the existing session diagnostic disclosure to copy the broader sanitized report when a session error/startup exists. The direct Engine copy above is the shortest path and works without starting a session or diagnostic test.
5. On success, check **Verified and ready**, then Continue through Wallet, Pool, Power and Review. Confirm the disclosures and choose **Finish setup** to return Home. Verify Start is available only when readiness permits. Do not choose Start until you intend a separate real mining test.

For an isolated browser review, run `npm.cmd run dev` and open `http://localhost:1420/__living-core?state=engineMissing#/setup` (simulated success) or `?state=engineFailure#/setup` (simulated signature failure). These development-only fixtures never call Tauri or download XMRig. Existing `notConfigured`, `ready`, `longSeries`, `retained` and `error` previews still cover the other destinations.

Pending owner checks: the next native recording of all stages/Settings and state-specific Home; desktop/minimum-width/short-height focus and footer geometry; actual 200% zoom; packaged DPI/High Contrast/assistive technology; release setup/Start/Stop/Quit console behavior; installation on the owner machine; active Statistics visual acceptance and actual mining performance. Final visual acceptance belongs to the owner.

## D04F follow-up

Reproduced a matching first-run defect: `repair_with → verify_install_location → reject_reparse(root)` called `symlink_metadata` on the absent Ember root and returned Windows error 2 before download. Missing components now pass location validation and are created by provisioning; existing components still reject reparse points, and provisioning validates before and after directory creation. The owner recording alone cannot prove it hit this operation; the regression reproduces the reported category/code on a fresh root without network access. Signature verification uses embedded-key Sequoia/CNG, not an external helper.

File failures now carry fixed operation and path-category labels, including extraction, hashing, verification-record writes, promotion and repair restoration. No absolute user paths cross IPC. Engine recovery separates the short next action from grouped technical evidence and offers direct diagnostic copying, with selectable evidence if clipboard access fails.

The design adds a circuit/Ember engine motif, address focal point, honest unconnected pool route, allocation instruments, clearer missing review requirements, pending controls and shared instrument typography/empty states. Existing workshop animation, telemetry, consent and contribution disclosures remain intact. Verification: 14 provisioning tests, 31 application + 37 guided-setup + 11 Insights DOM assertions, production TypeScript/Vite build and whitespace checks. No real engine download, native mining or visual automation was run; owner visual/native acceptance remains open.

To retry with the changed native code, quit the old Ember instance via its tray menu, then from this repository run `$env:PATH = 'C:\Program Files\nodejs;' + $env:PATH` followed by `npm.cmd run tauri -- dev`. Open **Mining setup → Engine → Set up engine** (or **Retry engine setup**). Installation never starts mining. If it fails, choose **Copy engine diagnostics** before retrying or quitting and send that report; **Technical information & diagnostics** groups the category, operation, path role and Windows error evidence. Existing standalone executables need rebuilding with the release command above to include D04F.
