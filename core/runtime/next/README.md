# runtime/next

Runtime brand layer for engines whose UI is a Next.js App Router app. The engine's codemod copies `src/` into the upstream UI and rewrites brand text to call `brandName()`.

How the brand reaches the page:

1. `brand.server.ts` reads `brand.json` from `RB_BRAND_DIR` (default `/data/brand`) on the server, cached for a few seconds. A missing or broken file falls back to a neutral default.
2. The root layout puts the brand on `<html data-rb-brand="…">` and renders `<RbHead />` (CSS variables) before anything else, so the first paint already shows the brand.
3. `brand.ts` is safe to import anywhere. On the server it reads the brand loaded in step 1; in the browser it reads `data-rb-brand` from `<html>`, which exists before any script runs.
4. `/rb-assets/logo`, `/rb-assets/logo-dark`, `/rb-assets/mark` and `/rb-assets/favicon` serve uploaded files from `RB_BRAND_DIR`, or generate an SVG from the brand name and color when nothing was uploaded.

5. `RbHead` writes the brand color and the owner's `theme` overrides (`theme.ts`) as CSS variables that beat the look's own, then links `/rb-assets/custom.css` when the admin saved one.

Changing `brand.json` changes the UI on the next page load. No rebuild.

Other parts:

- `looks/`: one folder per look (see its README). `build.mjs` writes `src/rb/looks.css`, `elements.css`, `looks.gen.ts` and `brand.schema.ts` into the UI when the codemod runs; they are not in this folder.
- `src/rb/pages.ts`: applies the owner's page settings (`brand.nav`: order, names, hidden pages) to an engine's page list. Engines pass their own list; locked pages never hide.
- `src/rb/screens/`: the Branding, Pages and Design screens, shared by every engine. Each engine re-exports them from its page files and supplies `src/components/rb/host.ts` (its page list and how to call the brand API); see `screens/README.md`. `src/rb/navPreview.ts` holds the unsaved page settings the Pages screen shows in the navigation.
- `src/rb/schema.ts`: the brand validator. It reads `core/brand/schema.json` and nothing else decides what a valid brand is.
- `test/`: `npm test` runs these with Node's own test runner; Node strips the TypeScript types itself.
