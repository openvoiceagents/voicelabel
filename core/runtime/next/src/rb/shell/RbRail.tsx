"use client";
// Material 3 navigation rail (Material look): a floating action button for the most
// common task, then one destination per group with its label under the icon. The
// pages inside a group show as tabs above the content (RbSubNav).
import Link from "next/link";
import { usePathname } from "next/navigation";

import { AccountMenuItems, HOME_URL, NEW_ITEM, useAccount, useCan } from "@/components/rb/host";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plus } from "@/rb/icons";
import { useNavSettings } from "@/rb/navPreview";

import { BrandLogo } from "./BrandLogo";
import { matchNav, visibleNav } from "./navigation";
import { ThemeToggle } from "./ThemeToggle";

export function RbRail() {
  const pathname = usePathname();
  const can = useCan();
  const groups = visibleNav(can, useNavSettings());
  const current = matchNav(pathname, groups)?.group.id;
  const { initials } = useAccount();

  return (
    <aside className="rb-rail notranslate" translate="no" aria-label="Main">
      <Link href={HOME_URL} className="rb-rail-logo" aria-label="Home">
        <BrandLogo mark className="h-8 w-8" />
      </Link>

      {NEW_ITEM && (!NEW_ITEM.permission || can(NEW_ITEM.permission)) && (
        <Link href={NEW_ITEM.url} className="rb-rail-fab" aria-label={NEW_ITEM.label} title={NEW_ITEM.label}>
          <Plus className="size-6" aria-hidden />
        </Link>
      )}

      <nav className="rb-rail-list">
        {groups.map((g) => {
          const Icon = g.icon;
          const active = g.id === current;
          return (
            <Link key={g.id} href={g.items[0].url} className="rb-rail-item" data-active={active || undefined} aria-current={active ? "page" : undefined}>
              <span className="rb-rail-indicator">
                <Icon className="size-6" aria-hidden data-rb-active={active} />
              </span>
              <span className="rb-rail-label">{g.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="rb-rail-foot">
        <ThemeToggle className="rb-rail-icon-btn" />
        <DropdownMenu>
          <DropdownMenuTrigger className="rb-rail-avatar" aria-label="Account menu">
            {initials}
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="end" className="w-56">
            <AccountMenuItems />
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}
