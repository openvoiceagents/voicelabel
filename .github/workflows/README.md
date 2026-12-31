# workflows

| Workflow | When | What |
|---|---|---|
| `build.yml` | Every pull request and push to `main` that changes more than docs; weekly without caches; by hand | First `npm test` (unit tests and the security scan, about ten seconds) and `npm audit` for high-severity advisories. Then, for each engine with a `build/build.sh`: clones the pinned upstream tag, runs the codemod (including the navigation drift check) and the guard, builds the images (the UI build checks types; its installed packages are kept between runs, and disk space is freed in the background meanwhile), frees ports 80 and 443 on the runner, installs the images with `install.sh`, completes the setup wizard with `core/installer/smoke.sh`, and runs the browser tests (`npm run test:ui`) against that install, keeping their report on failure. Then the upgrade test: it removes that install, installs the newest published release of the engine, adds owner data with `engines/<id>/test/upgrade_data.py seed`, re-runs `install.sh` with the new images (the owner's upgrade path) and runs `check`: data intact, brand on the sign-in page, no public sign-up. On an `upstream/*` branch a failure opens an issue. On `main` it then publishes the images to `ghcr.io/<owner>/<repo>`. |
| `watch-upstream.yml` | Mondays 06:00 UTC; by hand | For each engine, looks for an upstream release newer than `upstream.pinned_tag`. If the rebrand and guard pass on it and upstream's compose file (`upstream.compose_file`) has the same images, services and settings, opens a pull request that moves the pin and starts `build.yml` on it, whose upgrade test must also pass. If not, opens an issue with what broke. Nothing reaches owners until the pull request is merged. |

## Versions

An image tag is `<upstream version>-rb.<release>`, both from the engine's `engine.json`. A tag is published once and never overwritten: to ship a change to an engine, raise `release`. Moving the pin to a new upstream version resets `release` to 1. `install.sh` installs the tag its own copy of `engine.json` names, so re-running the one-line install picks up the newest published version.

## First publish

GitHub creates the image packages as private. After the first run on `main`, make each package public (package settings, "Change visibility") so servers can pull without signing in.
