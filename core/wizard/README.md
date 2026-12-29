# wizard

A 74 MB image (Python standard library only) that starts in a second while the engine's images download.

Steps: platform name → logo, dark logo, favicon → brand color and look → admin email and password (and an optional support email) → domain (optional). AI provider keys are not asked here; the platform's own Models page asks for them after sign-in.

## Access

The installer prints `https://<host>/?t=<token>`. The first visit swaps the token for an HttpOnly, SameSite=Strict cookie and removes it from the address bar. Without the cookie the page only says where to find the link (`state/setup-url`, root only). Submissions also check the Origin header. Pages are served with a strict Content-Security-Policy.

## What it does on submit

Validates everything server-side (images by type and 1 MB each), waits until the installer reports the platform ready, then runs the engine's hooks:

- `apply-brand` writes `brand.json` and the images to the shared brand volume.
- `create-admin` creates the first account through the platform's own API and records it as the brand admin.

The password is dropped from memory after use. The wizard writes `state/setup.json`; the installer's background half does the rest (domain, closing signup, switching the proxy). The page polls `/setup/status` and moves to the sign-in page once the proxy serves the platform.
