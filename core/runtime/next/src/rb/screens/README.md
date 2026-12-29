# Shared settings screens

Branding, Pages and Design, the same for every engine. An engine shows one by
re-exporting it from its page file:

```ts
export { default } from "@/rb/screens/BrandingScreen";
```

The screens know nothing about the engine. What differs comes from the engine's
`src/components/rb/host.ts`, which must export:

| Export | What it is |
|---|---|
| `RB_NAV` | The engine's page list (`GroupBase[]` from `@/rb/pages`), for Settings > Pages |
| `useBrandRequest()` | `{ ready, headers }`: `ready` once the member is signed in, and `headers()` resolving to what a request to `/rb-api/brand` needs (a bearer token, or nothing when the session cookie is enough) |
