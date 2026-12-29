"use client";
// The console's frame for the current look (look.json "shell.nav"): a side panel
// (Glass), a navigation rail with page tabs (Material) or a top bar (Swiss). On phones
// the side panel opens from a menu button in every look but Swiss.
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { Menu } from "lucide-react";
import { brandName } from "@/rb/brand";
import { lookShell } from "@/rb/looks";
import { RbPageGuard } from "@/rb/shell/RbPageGuard";
import { RbRail } from "@/rb/shell/RbRail";
import { RbSidebar } from "@/rb/shell/RbSidebar";
import { RbSubNav } from "@/rb/shell/RbSubNav";
import { RbTopNav } from "@/rb/shell/RbTopNav";

export function Shell({ children }: { children: React.ReactNode }) {
  const nav = lookShell().nav;
  return (
    <SidebarProvider defaultOpen={lookShell().sidebarOpen}>
      <div className={nav === "top" ? "flex min-h-screen w-full flex-col" : "flex min-h-screen w-full"}>
        <RbPageGuard />
        {nav === "top" ? (
          <RbTopNav />
        ) : nav === "rail" ? (
          <>
            <RbRail />
            <div className="md:hidden">
              <RbSidebar />
            </div>
          </>
        ) : (
          <RbSidebar />
        )}
        <SidebarInset className="flex-1">
          {nav !== "top" && <PhoneHeader />}
          {nav === "rail" && <RbSubNav className="hidden md:block" />}
          <main className="app-surface flex-1">{children}</main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}

function PhoneHeader() {
  const { toggleSidebar } = useSidebar();
  return (
    <header className="sticky top-0 z-50 flex items-center gap-3 border-b bg-background/80 px-4 py-2 backdrop-blur md:hidden">
      <Button variant="ghost" size="icon" onClick={toggleSidebar} aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </Button>
      <Link href="/" className="text-lg font-bold">
        {brandName()}
      </Link>
    </header>
  );
}
