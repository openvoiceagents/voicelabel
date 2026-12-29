# guard

Runs after an engine's codemod: `npm run guard -- <id>`. Scans the rebranded UI (source, `public/`, CSS) and the backend's user-facing strings for the patterns in the engine's `rules.json` `guard.patterns`. Any hit not on `guard.allow` (each with a reason) fails the run, and allowlist entries that no longer match are reported as stale, so upstream changes break loudly instead of leaking the old brand.
