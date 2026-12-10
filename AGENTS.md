# Ember development policy

For ordinary development milestones, prioritise implementation and proportionate verification:

- Inspect relevant files and implement directly; avoid lengthy preliminary audits.
- Run focused tests for changed behaviour and one appropriate production build/type check.
- Do not automatically run full frontend, Rust, asset or integration suites for cosmetic changes. Run native checks when native behaviour changes.
- Do not generate screenshots, videos or evidence collections, or use Computer Use/browser automation for routine visual acceptance. The owner supplies recordings. Do not retry unavailable tools repeatedly.
- Reserve comprehensive regression, accessibility, actual zoom, DPI, packaged and release qualification for dedicated milestones.
- Keep existing documentation/roadmap updates concise and completion responses short; do not create lengthy milestone reports unless requested.
- Preserve security verification, explicit consent, mining safety, authoritative data semantics and unrelated local changes. Never start real mining for automated checks.
- Do not change `website/`, commit, push or publish unless explicitly authorised.

The owner's explicit instructions for a task take precedence over this default policy.

## Persistent milestone efficiency and acceptance

- Minimise tokens and reuse existing inventories, manifests, previews and tests. Do not reread unchanged files, reanalyse unchanged artwork, inspect every frame, or generate redundant contact sheets/reports.
- Do not expand development tooling without a demonstrated implementation blocker; prioritise meaningful product changes.
- Do not use Computer Use by default. Screenshots are permitted only when necessary to investigate a specific visual defect, using the minimum representative evidence. Obtain owner authorisation before extensive Computer Use or screenshot testing.
- Avoid repeated app launches/navigation, captures after minor changes, state/viewport/frame matrices and exhaustive native testing during intermediate milestones.
- Prefer deterministic asset/manifest/geometry checks, targeted DOM and animation/lifecycle tests, TypeScript and production builds. Run focused checks during development and one appropriate completion regression pass; do not repeat expensive suites after trivial edits.
- The owner performs subjective visual acceptance in the existing development preview. Provide the exact launch command, URL and a short inspection list; clearly separate passed automated checks from pending owner acceptance.
- Reserve comprehensive Windows, accessibility, zoom/DPI, packaged performance and release qualification for the final release milestone unless a specific earlier issue requires investigation.
- These efficiency constraints never waive essential functional, security, consent or mining lifecycle verification. Never start real mining for automated checks.
- For Living Workshop milestones, do not use Computer Use or screenshots; obtain owner authorisation before any exception, including essential visual defect investigation.
- Personalisation work must reuse validated assets and existing manifests, process only required artwork, and keep unapproved themes or unregistered accessories unequippable. Do not manually review every frame or process the entire library; retain preview simulation isolation and local cosmetic ownership boundaries.
