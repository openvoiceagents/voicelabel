// Replaces upstream's sign-in shell. One layout per look, all driven by the brand:
// name, logo, color, tagline and highlights come from brand.json, never from the upstream.
//   glass:    centered frosted panel over the brand-tinted backdrop
//   material: tonal hero panel with assist chips beside a plain form
//   swiss:    oversized headline on a ruled grid, numbered points, form in the right column
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/BrandLogo";
import { brandLook, getBrand } from "@/rb/brand";

export function AuthShell({ children }: { children: ReactNode; enterpriseSlot?: ReactNode }) {
  const look = brandLook();
  const brand = getBrand();
  const tagline = brand.tagline || "";
  const highlights = brand.highlights ?? [];
  const year = new Date().getFullYear();

  if (look === "material") {
    return (
      <div className="grid min-h-screen w-full gap-4 bg-background p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <aside className="hidden flex-col justify-between rounded-[28px] bg-[var(--rb-surface-3)] p-10 lg:flex xl:p-14">
          <div className="flex">
            <BrandLogo className="h-8" />
          </div>
          <div className="max-w-lg space-y-6">
            {tagline && <h1 className="text-[2.75rem] font-normal leading-[3.25rem] text-foreground">{tagline}</h1>}
            {highlights.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {highlights.map((h) => (
                  <li key={h} className="rounded-lg bg-[var(--rb-primary-container)] px-3 py-1.5 text-sm font-medium text-[var(--rb-on-primary-container)]">
                    {h}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="text-xs text-muted-foreground">© {year} {brand.name}</p>
        </aside>
        <main className="flex min-h-[calc(100vh-2rem)] items-center justify-center overflow-y-auto p-6">
          <div className="w-full max-w-sm space-y-6">
            <div className="lg:hidden">
              <BrandLogo className="h-7" />
            </div>
            {children}
          </div>
        </main>
      </div>
    );
  }

  if (look === "swiss") {
    return (
      <div className="flex min-h-screen w-full flex-col bg-background">
        <header className="flex items-center justify-between border-b border-foreground px-6 py-4 sm:px-10">
          <BrandLogo className="h-6" />
          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">Sign in</span>
        </header>
        <div className="grid flex-1 lg:grid-cols-12">
          <section className="hidden flex-col justify-end border-r border-border px-10 pb-14 lg:col-span-7 lg:flex">
            {tagline && (
              <h1 className="max-w-3xl text-[clamp(2.75rem,5vw,4.75rem)] font-bold leading-[0.98] tracking-[-0.045em] text-foreground">
                {tagline}
              </h1>
            )}
            {highlights.length > 0 && (
              <ol className="mt-12 grid max-w-3xl grid-cols-3 border-t border-foreground">
                {highlights.map((h, i) => (
                  <li key={h} className="border-r border-border pr-4 pt-3 last:border-r-0 [&:not(:first-child)]:pl-4">
                    <span className="block text-[11px] font-medium tabular-nums text-primary">{String(i + 1).padStart(2, "0")}</span>
                    <span className="mt-1 block text-sm font-medium leading-snug">{h}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <main className="flex items-center justify-center p-6 sm:p-10 lg:col-span-5">
            <div className="w-full max-w-sm space-y-6">{children}</div>
          </main>
        </div>
      </div>
    );
  }

  // glass
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center overflow-y-auto p-6">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandLogo className="h-9" />
          {tagline && <p className="mt-5 text-balance text-[1.375rem] font-semibold leading-snug tracking-[-0.022em] text-foreground">{tagline}</p>}
          {highlights.length > 0 && (
            <p className="mt-2 text-sm text-muted-foreground">{highlights.join("  ·  ")}</p>
          )}
        </div>
        <div className="rb-glass-panel space-y-6 rounded-[24px] p-8">{children}</div>
        <p className="mt-8 text-center text-xs text-muted-foreground">© {year} {brand.name}</p>
      </div>
    </div>
  );
}
