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
