"use client";
// Side panel (Glass look on desktop; every look on phones): the engine's pages from
// its host.ts, a handle on the edge to collapse it, and who is signed in at the foot.
// An engine can add a row under the logo (header) and flag pages that need attention
// (warning: the text to show, or null).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useSyncExternalStore } from "react";

import { AccountMenuItems, HOME_URL, type RB_NAV, useAccount, useCan } from "@/components/rb/host";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { AlertTriangle, ChevronLeft, ChevronRight } from "@/rb/icons";
import { lookShell } from "@/rb/looks";
import { useNavSettings } from "@/rb/navPreview";

import { BrandLogo } from "./BrandLogo";
import { matchNav, visibleNav } from "./navigation";
import { ThemeToggle } from "./ThemeToggle";

type Item = (typeof RB_NAV)[number]["items"][number];

// The shortcut's key name. The server cannot know the platform, so hydration uses its
// answer (Ctrl) and the browser's follows: reading navigator during render would make
// the two disagree.
const noChange = () => () => {};
const useIsMac = () => useSyncExternalStore(noChange, () => /Mac|iPhone|iPad/.test(navigator.platform), () => false);

export function RbSidebar({ header, warning }: { header?: ReactNode; warning?: (item: Item) => string | null }) {
  const pathname = usePathname();
  const { state, isMobile, setOpenMobile, toggleSidebar } = useSidebar();
  const collapsed = !isMobile && state === "collapsed";
  const groups = visibleNav(useCan(), useNavSettings());
  const activeUrl = matchNav(pathname, groups)?.item.url;
  const closeOnMobile = () => isMobile && setOpenMobile(false);
  const shell = lookShell();
  const isMac = useIsMac();
  const toggleLabel = `${collapsed ? "Expand" : "Collapse"} sidebar (${isMac ? "⌘" : "Ctrl+"}B)`;

  return (
    <Sidebar collapsible="icon" variant={shell.sidebarVariant} className={cn("notranslate", shell.sidebarVariant === "floating" && "py-4 pl-3")} translate="no">
      <SidebarHeader className="gap-3 px-2 pt-3">
        <Link href={HOME_URL} aria-label="Home" className={cn("flex items-center px-1", collapsed && "justify-center px-0")}>
          {collapsed ? <BrandLogo mark className="h-8 w-8" /> : <BrandLogo className="h-6 w-auto max-w-[160px]" />}
        </Link>
        {header && <div className="rb-ws">{header}</div>}
      </SidebarHeader>

      <SidebarContent className={cn(collapsed && "px-0")}>
        {groups.map((g, index) => (
          <SidebarGroup key={g.id} className={index === 0 ? "mt-1" : "mt-3"}>
            {g.id !== "home" && <SidebarGroupLabel className={cn("rb-nav-label", collapsed && "hidden")}>{g.label}</SidebarGroupLabel>}
            <SidebarMenu>
              {g.items.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <NavLink item={item} active={item.url === activeUrl} collapsed={collapsed} warning={warning?.(item) ?? null} onNavigate={closeOnMobile} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="rb-sidebar-footer">
        <AccountRow collapsed={collapsed} isMobile={isMobile} onNavigate={closeOnMobile} />
      </SidebarFooter>

      {!isMobile && (
        <button type="button" onClick={toggleSidebar} className="rb-sidebar-handle" aria-label={toggleLabel} title={toggleLabel}>
          {collapsed ? <ChevronRight className="size-3.5" aria-hidden /> : <ChevronLeft className="size-3.5" aria-hidden />}
        </button>
      )}
    </Sidebar>
  );
}

function NavLink({ item, active, collapsed, warning, onNavigate }: { item: Item; active: boolean; collapsed: boolean; warning: string | null; onNavigate: () => void }) {
  const Icon = item.icon;
  return (
    <SidebarMenuButton asChild isActive={active} tooltip={warning ? `${item.title} · ${warning}` : item.title} className={cn(active && "rb-active")}>
      <Link href={item.url} onClick={onNavigate} className={cn("relative", collapsed && "justify-center")} aria-current={active ? "page" : undefined}>
        <Icon className="size-4 shrink-0" data-rb-active={active} aria-hidden />
        <span className={cn("min-w-0 flex-1 truncate", collapsed && "sr-only")}>{item.title}</span>
        {warning && <AlertTriangle aria-label={warning} className={cn("text-amber-500", collapsed ? "absolute -right-0.5 -top-0.5 size-3" : "ml-auto size-3.5")} />}
      </Link>
    </SidebarMenuButton>
  );
}

function AccountRow({ collapsed, isMobile, onNavigate }: { collapsed: boolean; isMobile: boolean; onNavigate: () => void }) {
  const { name, email, initials } = useAccount();
  return (
    <div className={cn("rb-account", collapsed && "rb-account-collapsed")}>
      {/* The mobile sidebar already owns the modal focus and pointer lock. */}
      <DropdownMenu modal={!isMobile}>
        <DropdownMenuTrigger className="rb-account-trigger" aria-label="Account menu">
          <span className="rb-account-avatar" aria-hidden>
            {initials}
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-[13px] font-medium leading-tight">{name || email}</span>
              {name && email && <span className="block truncate text-[11px] leading-tight text-muted-foreground">{email}</span>}
            </span>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent side={collapsed ? "right" : "top"} align={collapsed ? "end" : "start"} className="w-60" inline={isMobile}>
          <AccountMenuItems onNavigate={onNavigate} />
        </DropdownMenuContent>
      </DropdownMenu>
      <ThemeToggle className="rb-account-theme" />
    </div>
  );
}
