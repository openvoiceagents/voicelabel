// The owner's page settings (brand.nav) applied to an engine's page list. Engine
// neutral: each engine passes its own groups of pages; this only orders, renames and
// hides them. Locked groups and pages (the ones owners need to undo a change) never hide.

export type NavEntry = { id: string; title?: string; hidden?: boolean };
export type NavSettings = { groups?: NavEntry[]; pages?: NavEntry[] };

export type PageBase = { id: string; title: string; url: string; locked?: boolean };
export type GroupBase = { id: string; label: string; locked?: boolean; items: PageBase[] };

/** A group as arranged: the owner's names, and hidden flags on it and its pages. */
export type Arranged<G extends GroupBase> = Omit<G, "items"> & { hidden: boolean; items: (G["items"][number] & { hidden: boolean })[] };

/** Owner's order first, then everything the list leaves out, in default order. */
function ordered<T extends { id: string }>(list: T[], entries: NavEntry[]): T[] {
  const rank = new Map(entries.map((e, i) => [e.id, i]));
  const key = (t: T, i: number) => rank.get(t.id) ?? entries.length + i;
  return list.map((t, i) => [t, key(t, i)] as const).sort((a, b) => a[1] - b[1]).map(([t]) => t);
}

const named = (entry: NavEntry | undefined, fallback: string) => entry?.title?.trim() || fallback;

/**
 * The groups as the owner arranged them. With `keepHidden`, hidden entries stay in
 * (marked hidden: true) so the settings page can list them; otherwise they are dropped.
 */
export function arrangeNav<G extends GroupBase>(groups: G[], nav: NavSettings = {}, keepHidden = false): Arranged<G>[] {
  const g = new Map((nav.groups ?? []).map((e) => [e.id, e]));
  const p = new Map((nav.pages ?? []).map((e) => [e.id, e]));
  return ordered(groups, nav.groups ?? [])
    .map((group) => {
      const items = ordered(group.items as G["items"][number][], nav.pages ?? [])
        .map((item) => ({ ...item, title: named(p.get(item.id), item.title), hidden: !item.locked && !!p.get(item.id)?.hidden }))
        .filter((item) => keepHidden || !item.hidden);
      return { ...group, label: named(g.get(group.id), group.label), hidden: !group.locked && !!g.get(group.id)?.hidden, items };
    })
    .filter((group) => keepHidden || (!group.hidden && group.items.length > 0));
}

/** URLs of pages the owner hid, directly or through their group. */
export function hiddenUrls(groups: GroupBase[], nav: NavSettings = {}): string[] {
  return arrangeNav(groups, nav, true).flatMap((g) => g.items.filter((i) => g.hidden || i.hidden).filter((i) => !i.locked).map((i) => i.url));
}

/** Whether a path is a hidden page or below one, unless a visible page matches it more closely. */
export function isHiddenPath(pathname: string, groups: GroupBase[], nav: NavSettings = {}): boolean {
  const all = groups.flatMap((g) => g.items.map((i) => i.url));
  const hidden = new Set(hiddenUrls(groups, nav));
  const under = (url: string) => pathname === url || pathname.startsWith(url + "/");
  const best = all.filter(under).sort((a, b) => b.length - a.length)[0];
  return best !== undefined && hidden.has(best);
}
