# Ember website

Public website source for Ember. This directory retains the canonical website's current source, public assets, tests, dependency locks and Astro configuration byte for byte. Internal design/evidence archives and generated caches are not part of this distribution tree.

Use Node 24.21.0 (the existing M13G release contract). From this directory:

```powershell
npm ci
npm test
npm run check
npm run dev
```

The development URL is http://localhost:4321. A production build requires an explicit owner-confirmed HTTPS `SITE_URL`; set `SITE_INDEXING=noindex` for review and previews. The existing requested host is https://tray-xmr.pages.dev; local source is not proof of live hosting. Keep existing production/preview environment values unchanged unless separately approved.

Existing hosting layout: repository root `website`, output `dist`. Preserve the existing build/check command from the hosting provider. The local M13G contract is `npm ci && npm test && npm run check && npm run check:links && npm run verify:production-origin`. `check:links` already builds the site. Final hosting, accessibility and owner acceptance gates remain in the canonical development records.

The current source contains the ILC verification/RSL declaration and production-only GTM integration. Separation does not change those identifiers, terms, gating or site content. Preview noindex does not provide access control.

Make future source changes in the private canonical tree, then publish only a reviewed allowlist export. No desktop development environment or installer is included here.
