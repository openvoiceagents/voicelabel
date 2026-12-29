// Settings > Pages shows unsaved changes in the real navigation through this preview.
// Every look's shell reads useNavSettings(); the Pages screen calls previewNav().
import { useSyncExternalStore } from "react";

import { getBrand } from "@/rb/brand";
import type { NavSettings } from "@/rb/pages";

let preview: NavSettings | null = null;
const listeners = new Set<() => void>();
const NONE: NavSettings = {};

/** Shows these settings in the navigation until called with null. */
export function previewNav(nav: NavSettings | null): void {
  preview = nav;
  listeners.forEach((l) => l());
}

/** The page settings in effect: the preview while one is open, else the saved brand. */
export function useNavSettings(): NavSettings {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => preview ?? getBrand().nav ?? NONE,
    () => getBrand().nav ?? NONE,
  );
}
