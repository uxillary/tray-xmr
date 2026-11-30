# M13G — Consolidated release readiness

30 November 2026. **CONDITIONAL — local preparation complete; owner release authorization required.** Scope: `website/` only. No remote resources, DNS changes, submissions, commits, pushes, merges or deployments were made.

## Repository and release gates

- Repository: `uxillary/tray-xmr`; clean starting tree, `main`, HEAD `abadb7eb9d4123f3565f7acfb7dfa50dc0df1567`, matching the local `origin/main` tracking ref. No remote fetch was performed, so remote freshness is not asserted. No separate website development branch exists locally; continued the existing checkout.
- Website milestones are committed: M13A `ae9e806`, M13B/C `5b1302e`, M13D `5fb1d6d`, M13E `a68f0f4`, M13F `abadb7e`. M13G changes remain unstaged/uncommitted. No unrelated starting changes, desktop edits or observed local integration conflicts.
- Verified baseline: **21 published routes**, **71 passing tests**, four standalone tools, two enhanced article/reference resources, **15 diagnostic entries / five categories**, XMRig **6.26.0** scope. M13G adds one regression test: **72 now pass**.
- **Required owner decisions:** confirm the canonical HTTPS origin (including apex versus www), Cloudflare Pages account/project (existing or new), production branch (`main` recommended), and authorize release separately. No confirmed domain, hosting project or public deployment is established by this checkout. These prevent final production configuration and live verification.
- **Outstanding acceptance gates:** inherited native zoom/text scaling, actual screen reader, Firefox/Safari, physical mobile and owner visual acceptance remain open; see checklist below. These are uncompleted acceptance, not confirmed source defects or waived requirements.
- Confirmed source defects found in this review are corrected below. No unresolved confirmed source defect remains in the checks performed. Future analytics, new resources, specialist security certification and field performance measurement are not prerequisites introduced by M13G.

## Corrections and preservation

1. Development could inherit `SITE_INDEXING=index` with a public origin. `astro.config.mjs` now passes build context to the existing origin helper; development always returns `noindex`, while invalid settings still fail and release builds retain explicit indexing opt-in. Added one regression test and checked the actual imported development configuration with inherited production variables.
2. `ProductJourney.astro` incorrectly called Ember Contribution inactive. Current `src-tauri/src/mining/contribution.rs` defines 19-minute user / one-minute developer slots; `src-tauri/src/lib.rs` starts the schedule after successful startup. The journey now agrees with the existing trust disclosure: 5% mining time, separate upstream donation, no guaranteed reward percentage. Desktop source was read only to resolve this contradiction.
3. Updated README deployment reference/count and the existing Search Console onboarding inventory from 17 pages / three tools to 21 / four. Historical milestone reports retain their dated evidence; this document is the current launch contract. Updated the central roadmap.

Models, parsers, decoder rules, M13F controllers, inventory, dependencies/lockfiles and desktop files remain unchanged. No feature or layout expansion. Existing M13E/F visual and browser evidence is reused, rather than regenerating screenshots or responsive matrices.

## Exact Cloudflare Pages settings (owner must confirm)

| Setting | Value |
| --- | --- |
| Repository / framework | GitHub `uxillary/tray-xmr`; Astro static, no Functions/Worker/SSR adapter |
| Production branch | `main`, subject to owner confirmation; branch selection is not an instruction to merge |
| Root directory | `website` |
| Build command | `npm ci && npm test && npm run check && npm run check:links && npm run verify:production-origin` |
| Output directory | `dist` relative to root directory |
| Build system | Pages v3; set `NODE_VERSION=24.21.0` in Production and Preview |
| Installation | `SKIP_DEPENDENCY_INSTALL=1` in both environments; command performs locked `npm ci` |
| Production origin | `SITE_URL` = exact owner-confirmed canonical HTTPS origin; no credentials, path, query or fragment |
| Production indexing | `SITE_INDEXING=index` only for authorized launch; explicit `noindex` during prelaunch |
| Preview origin | Same confirmed production `SITE_URL`; before confirmation, `https://ember-m12b0-audit.invalid` is permitted for protected review only |
| Preview indexing | Explicit `SITE_INDEXING=noindex`; do not inherit Production's index setting |
| Optional injected features | Leave Web Analytics, beacons and other client tracking disabled |

Local runtime verified: Node **24.21.0**, npm **11.19.0**; installed Astro requires Node >=22.12.0, npm >=9.6.5. No root desktop install/build is needed. `check:links` already performs the build; do not add another routine build.

Settings rechecked against official [build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/) and [build image/version and install overrides](https://developers.cloudflare.com/pages/configuration/build-image/) on 30 November 2026. No provider configuration was applied. Confirm any existing dashboard-only project before connecting Git: project connection can itself deploy.

After authorization, associate the chosen domain in Pages Custom domains before DNS changes. Apex requires a Cloudflare zone/nameservers; an external-DNS subdomain can use the Pages CNAME. Wait for valid HTTPS. Redirect HTTP, the alternate apex/www hostname and production `pages.dev` alias to the canonical HTTPS host, preserving paths/query strings and avoiding loops; retain preview hosts for review. [Custom-domain requirements](https://developers.cloudflare.com/pages/configuration/custom-domains/).

Static nested `index.html` routes, root assets and top-level `404.html` match [Pages serving behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/). The error document prevents default SPA fallback and stays noindex/outside the sitemap. Verify live 200/404 statuses, `/tools` and `/tools/index.html` convergence to `/tools/`, asset MIME types and HTTPS redirects after deployment. These are hosting acceptance checks, not locally proved behavior.

## Build, indexing and security contract

- `npm run dev`: localhost origin by default; now always HTML noindex even with inherited production indexing variables.
- `npm run check:links`: release build; explicit `SITE_URL` required. Unset `SITE_INDEXING` defaults to `noindex`; invalid values fail. HTTPS origins reject example.com/net/org (including subdomains/trailing DNS dots), localhost and IP literals. Indexable output additionally rejects reserved synthetic suffixes. A confirmed domain must be supplied; no domain was invented.
- `npm run preview`: serves the existing `dist`; it does **not** rebuild or apply Pages `_headers`. Changing preview environment variables cannot protect an already indexable artifact. Build with `noindex` first. Production indexing requires the explicit pair of confirmed origin and `SITE_INDEXING=index`.
- Preview deployments must explicitly use noindex: HTML plus generated `dist/_headers` for every static asset. Cloudflare also supplies preview protection, but inspect actual hash/branch responses. Noindex is not access control; use Access if reviews must be private. [Preview behavior](https://developers.cloudflare.com/pages/configuration/preview-deployments/).
- Canonical, OG, social image, structured-data and sitemap URLs derive from the same configured origin. Robots permits crawling so crawlers can observe noindex and advertises that origin's sitemap. The static 404 always retains HTML noindex.
- Existing `_headers` implements indexing protection only; no custom CSP, frame or referrer policy is currently configured. This is not a newly demonstrated release blocker. A future strict CSP must account for Astro's inline reference enhancement and JSON-LD; do not deploy an untested blanket script ban. Pages applies these rules to static responses, not Functions. [Header compatibility](https://developers.cloudflare.com/pages/configuration/headers/).
- Focused source/public-asset inspection found no embedded credential/private-key patterns, remote resource loaders, fetch/XHR/beacon/WebSocket calls, cookies, analytics, storage persistence or input URL transmission in tool/education controllers. Inputs/logs/search stay browser-local; output uses safe DOM text operations. Links navigate only when followed, with existing `noreferrer`/external attributes; no `target=_blank` links found. Hosts still receive ordinary requests and may retain operational logs; local processing is not a promise of anonymous hosting.
- Public content retains no-download/in-development status, unavailable Smart Mining, thread-profile limits, versioned XMRig scope, synthetic examples and profitability caveats. No public desktop distribution evidence was found or release claim added. Existing trust/security caveats remain, including unverified Stop/Quit and clean-machine acceptance.

## Verification results

| Check | Result |
| --- | --- |
| `npm test` | 72/72 pass (71 baseline plus development indexing regression) |
| `npm run check` | 72 files; zero errors, warnings or hints |
| `npm run check:links` | Pass; includes build, 21 routes, ten articles, unique titles/descriptions/canonicals, social/schema consistency, local links/fragments, draft exclusions, sitemap and static discovery |
| `npm run verify:production-origin` | Pass against explicit synthetic audit origin with `noindex`; 21 canonical/OG/schema/sitemap URLs, robots, header file, image and protected 404 |
| Actual development configuration | Import with `SITE_URL=https://github.com`, `SITE_INDEXING=index` returns noindex; hostname is a validation fixture, not Ember's origin |
| `git diff --check` | Pass |
| Preservation | 15 reference entries retained; models, decoder and M13F source unchanged; tests pass; no dependencies or desktop edits |

Reproduce the protected build checks from `website/` in PowerShell:

```powershell
$env:SITE_URL = 'https://ember-m12b0-audit.invalid'
$env:SITE_INDEXING = 'noindex'
npm test
npm run check
npm run check:links
npm run verify:production-origin
```

For release, replace the audit origin with the owner's confirmed HTTPS origin and set `SITE_INDEXING=index`, then run the same build/check sequence. Never promote this synthetic-origin artifact to production. Local success establishes neither live hosting correctness nor Google inclusion/ranking. No fresh full M13F browser run was needed: controllers/layouts are unchanged; its [recorded interaction acceptance](m13f-interactive-reference-education.md) and current model/controller tests cover preservation within their stated bounds.

## Outstanding owner acceptance

Native app discovery and browser accessibility capture succeeded, but the first browser action was stopped by Computer Use because it could not confidently determine the current URL for policy enforcement. No further native input was attempted, no zoom acceptance completed, no screenshots generated. Firefox/NVDA were absent from app inventory and standard checked install paths; Safari and physical devices are not available in this Windows environment. Actual assistive speech is unverified. Retain [M12B.4's detailed acceptance requirements](m12b4-final-acceptance.md#remaining-gates-and-owner-checklist), extended to the newer resources:

- Record named browser/version, desktop window size and visible **100/200/400% native zoom**; check navigation, code/tables, all four tools and both enhanced resources in valid/invalid/empty states, focus visibility and fragment clearance. Separately test 200% text scaling where supported.
- With an actual supported screen-reader/browser pairing, record versions and check landmarks, contents, table headers, errors, decoder Analyze/Clear, reference counts/reset/hidden-anchor reveal and teaching summaries/slider/reset. Confirm useful, non-stale announcements.
- In Firefox and Safari, check representative hubs/articles/code/tables, four tools and two enhancements. On a physical phone record device/OS/browser, portrait/landscape, touch scrolling, virtual keyboard and fragment clearance. Complete inherited owner visual review using existing M13C–F evidence as a starting point.

Record results and resolve any confirmed defect before release. These requirements have not been silently accepted or substituted with Chromium viewport resizing.

## Integration and authorized deployment sequence

1. Owner reviews this bounded M13G diff and acceptance outcomes. All prior website milestones are already in local `main`; no milestone cherry-picks or merge are currently needed. Obtain fresh remote state before integration; resolve any new website conflicts against the origin helper/config/tests and roadmap, then rerun affected checks.
2. On separate commit authorization, stage only the reviewed M13G website paths and commit the consolidated fix/documentation. Do not stage root/desktop files or generated `.astro`/`dist` output. If owner workflow requires another branch, decide that before committing; none was created here. Push/PR/merge each require authorization; do not merge `main` into itself.
3. Close owner acceptance, confirm domain/project/branch and grant separate release authorization. Configure explicit Production/Preview variables **before** the first deployment. A noindex review deployment with the real canonical origin can precede launch if separately authorized.
4. Rebuild the approved source with the confirmed origin and intended indexing mode. Never reuse audit or preview output for indexed production. After authorized deployment, verify live host behavior and preview noindex before search submission. If verification fails, retain/revert to protected prelaunch configuration while correcting it.

## Post-launch checklist

Reuse [M13A onboarding](m13a-search-console-onboarding.md) and its [measurement framework](m13a-organic-growth-framework.md); this document supplies the current 21-page/four-tool inventory.

1. Verify the chosen production domain and record deployed SHA/ID and verification time.
2. Confirm certificate, HTTPS/hostname/path redirects, nested assets and genuine unknown-route 404.
3. Inspect production page source and response headers: intended origin, no accidental noindex on published pages; 404 and previews remain noindex. Ensure no beacon was injected.
4. Fetch the live robots/sitemap: exactly **21** canonical production locations, no drafts/error document.
5. Establish Google Search Console ownership with the owner's real DNS/file/meta method.
6. Submit the verified production sitemap and check fetch/parse status.
7. Establish Bing Webmaster Tools ownership and submit the sitemap; do not enable Clarity/analytics as a side effect.
8. Inspect home, tools hub, calculators, decoder, reference, lesson and representative guides/troubleshooting URLs; distinguish live inspection from indexed canonical decisions.
9. Start dated actual impression/query/click exports; record unavailable data honestly. Anchor Day 0/30/60/90 reviews to verified public launch. No client analytics required and no indexing/ranking guarantee.
