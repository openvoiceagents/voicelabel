# Looks

A look is one folder here. The codemod picks up every folder on its next run
(`core/runtime/next/build.mjs` writes them into the UI). No other file lists the looks:
the wizard, the Branding page, the style guide and the validators all read these folders.

```
looks/
  shell.css          app shell parts every look shares (rail, page tabs, side panel handle)
  parts.css          UI parts every look shares
  <id>/look.json     name, summary, icon family, shell layout and tokens
  <id>/shell.css     this look's shell rules
  <id>/parts.css     this look's buttons, fields, cards, tables, menus...
```

## look.json

```json
{
  "name": "Glass",
  "summary": "Apple-style. Translucent layers, soft depth, floating sidebar.",
  "order": 1,
  "icons": "phosphor",
  "shell": { "nav": "sidebar", "sidebarVariant": "floating", "sidebarOpen": true, "defaultDark": false },
  "tokens": { "radius": "0.75rem", "background": "oklch(0.975 0.003 265)", "...": "..." },
  "dark": { "background": "oklch(0.15 0.004 265)", "...": "..." }
}
```

- `icons`: `phosphor`, `material` or `heroicons` (the columns of `../icons/iconmap.json`).
- `shell.nav`: `sidebar` (labels), `rail` (Material navigation rail with page tabs) or `top` (groups across the top).
- `tokens`: CSS custom properties without the leading `--`, in both modes. `dark` overrides them in dark mode.
  Use the shadcn names (`background`, `foreground`, `card`, `popover`, `secondary`, `muted`, `muted-foreground`,
  `accent`, `border`, `input`, `sidebar*`), plus `radius`, `rb-font`, `rb-shadow-1`, `rb-shadow-2` and any `rb-*` of your own.
  The brand color (`--primary`) comes from the brand, never from a look.

## Rules for the CSS

- Start every selector with `html[data-rb-look="<id>"]`, so a look never touches another.
- Style parts by their hooks: `[data-slot="button"]`, `[data-variant="outline"]`, `[data-size="sm"]`, `[data-slot="card"]`...
- Write corners as `var(--radius)` or `calc(var(--radius) * 0.5)`, so the owner's corner setting reaches them.
- Spacing that should follow the owner's density uses Tailwind's `--spacing`.

## Add a look

1. Copy a folder, rename it (lowercase, digits, dashes) and edit `look.json`.
2. `npm run rebrand -- dograh`, build the UI, pick the look in Settings > Branding.
3. Open Settings > Design to see every part in it.
4. `npm test` checks every look folder.

Styles for one engine's own markup (not the shared parts) go in that engine's
`codemod/overlay/ui/src/rb/upstream.css`.
