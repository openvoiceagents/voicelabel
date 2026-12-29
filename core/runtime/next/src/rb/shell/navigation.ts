// The engine's page list (RB_NAV from its host.ts) as this member sees it: what their
// role allows, arranged and named as the owner set in Settings > Pages.
import { RB_NAV } from "@/components/rb/host";
import { getBrand } from "@/rb/brand";
import { arrangeNav, isHiddenPath, type NavSettings } from "@/rb/pages";

type Group = (typeof RB_NAV)[number];
type Item = Group["items"][number];

/** The groups and items this member may open, as the owner arranged them; empty groups are dropped. */
export function visibleNav(can: (permission: string) => boolean, nav: NavSettings = getBrand().nav ?? {}) {
  const allowed = RB_NAV.map((g) => ({ ...g, items: g.items.filter((i: Item) => !i.permission || can(i.permission)) }));
  return arrangeNav(allowed, nav);
}

/** Whether the owner hid the page at this path (the shell sends it to Home). */
export function isHiddenPage(pathname: string, nav: NavSettings = getBrand().nav ?? {}): boolean {
  return isHiddenPath(pathname, RB_NAV, nav);
}

/** The item the path belongs to: the longest matching url wins, so /settings/branding is Branding, not /settings. */
export function matchNav<G extends { items: { url: string }[] }>(pathname: string, groups: G[]): { group: G; item: G["items"][number] } | null {
  let best: { group: G; item: G["items"][number] } | null = null;
  for (const group of groups) {
    for (const item of group.items) {
      const hit = pathname === item.url || pathname.startsWith(item.url + "/");
      if (hit && (!best || item.url.length > best.item.url.length)) best = { group, item };
    }
  }
  return best;
}
