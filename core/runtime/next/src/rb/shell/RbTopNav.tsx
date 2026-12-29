"use client";
// Swiss look: navigation across the top. The first row names the groups in plain type
// (no icons, as the style asks); the second row lists the pages of the current group
// (RbSubNav). Same items and permission checks as the other looks.
import Link from "next/link";
import { usePathname } from "next/navigation";

import { AccountMenuItems, HOME_URL, isFullScreen, useAccount, useCan } from "@/components/rb/host";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useNavSettings } from "@/rb/navPreview";

import { BrandLogo } from "./BrandLogo";
import { matchNav, visibleNav } from "./navigation";
import { RbSubNav } from "./RbSubNav";
import { ThemeToggle } from "./ThemeToggle";

export function RbTopNav() {
  const pathname = usePathname();
  const groups = visibleNav(useCan(), useNavSettings());
  const current = matchNav(pathname, groups)?.group.id;
  const { initials } = useAccount();

  const link = (active: boolean) =>
    cn(
      "relative inline-flex h-14 shrink-0 items-center px-3 text-[15px] font-semibold tracking-tight transition-colors",
      active ? "text-foreground after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:bg-foreground" : "text-muted-foreground hover:text-foreground",
    );

  return (
    <header className="sticky top-0 z-40 border-b border-foreground bg-background notranslate" translate="no">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-6 px-4 sm:px-6">
        <Link href={HOME_URL} className="shrink-0" aria-label="Home">
          <BrandLogo className="h-7 w-auto" />
        </Link>
        <nav aria-label="Main" className="flex min-w-0 flex-1 items-center overflow-x-auto [scrollbar-width:none]">
          {groups.map((g) => {
            const active = g.id === current;
            return (
              <Link key={g.id} href={g.items[0].url} className={link(active)} aria-current={active ? "page" : undefined}>
                {g.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle className="hover:bg-accent" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Account menu" className="h-9 w-9 bg-foreground text-xs font-semibold text-background hover:bg-primary hover:text-primary-foreground">
                {initials}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <AccountMenuItems />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {!isFullScreen(pathname) && <RbSubNav />}
    </header>
  );
}
