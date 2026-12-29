// Root layout: the brand (name, look, theme, custom CSS) is read on every request, so
// changes in Settings > Branding show without a rebuild.
import "./globals.css";
import "@/rb/looks.css";
import "@/rb/elements.css";

import type { Metadata } from "next";

import { ThemeProvider } from "@/components/ThemeProvider";
import { Toaster } from "@/components/ui/sonner";
import { brandAsset, brandLook, brandName } from "@/rb/brand";
import { brandDataAttr, loadBrand } from "@/rb/brand.server";
import { rbFontVars } from "@/rb/fonts";
import { lookShell, themeBootScript } from "@/rb/looks";
import { RbHead } from "@/rb/RbHead";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  loadBrand();
  return { title: brandName(), description: `${brandName()} voice agents`, icons: { icon: brandAsset("favicon") } };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const dark = lookShell().defaultDark;
  return (
    <html lang="en" data-rb-brand={brandDataAttr()} data-rb-look={brandLook()} className={`${dark ? "dark " : ""}${rbFontVars}`} suppressHydrationWarning>
      <head>
        <RbHead />
        <script dangerouslySetInnerHTML={{ __html: themeBootScript() }} />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        <ThemeProvider attribute="class" defaultTheme={dark ? "dark" : "light"} enableSystem={false} disableTransitionOnChange>
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
