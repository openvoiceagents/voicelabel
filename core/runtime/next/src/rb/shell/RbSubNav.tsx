"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useCan } from "@/components/rb/host";
import { cn } from "@/lib/utils";
import { useNavSettings } from "@/rb/navPreview";

import { matchNav, visibleNav } from "./navigation";

// Second level of navigation for the looks whose first level shows only groups
// (Material's rail, Swiss's top bar): the pages inside the current group, as tabs.
// Hidden when the group has a single page.
export function RbSubNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const can = useCan();
  const nav = useNavSettings();
  const groups = visibleNav(can, nav);
  const hit = matchNav(pathname, groups);
  if (!hit || hit.group.items.length < 2) return null;

  return (
    <nav aria-label={hit.group.label} className={cn("rb-subnav notranslate", className)} translate="no">
      <div className="rb-subnav-inner">
        {hit.group.items.map((item) => {
          const active = item.url === hit.item.url;
          const Icon = item.icon;
          return (
            <Link
              key={item.url}
              href={item.url}
              aria-current={active ? "page" : undefined}
              data-active={active || undefined}
              className="rb-subnav-tab"
            >
              <Icon className="rb-subnav-icon" aria-hidden data-rb-active={active} />
              <span>{item.title}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
