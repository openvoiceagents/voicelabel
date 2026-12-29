"use client";
// Sends a page the owner hid in Settings > Pages to Home, so an old bookmark or link
// does not show it. This hides pages from the menu and the address bar; who may use a
// feature is still decided by each member's permissions.
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { HOME_URL } from "@/components/rb/host";
import { useNavSettings } from "@/rb/navPreview";

import { isHiddenPage } from "./navigation";

export function RbPageGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const hidden = isHiddenPage(pathname, useNavSettings());
  useEffect(() => {
    if (hidden) router.replace(HOME_URL);
  }, [hidden, router]);
  return null;
}
