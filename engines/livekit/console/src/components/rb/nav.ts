// The console's navigation, one list for every look. Each page and group id is stored
// in the owner's page settings (brand.nav): never rename one.
import { Bot, Home, Key, LayoutTemplate, type LucideIcon, Menu, Phone, History, Plug, Settings, Sparkles, Users } from "lucide-react";

export type RbNavItem = { id: string; title: string; url: string; icon: LucideIcon; permission?: string; locked?: boolean };
export type RbNavGroup = { id: string; label: string; icon: LucideIcon; locked?: boolean; items: RbNavItem[] };

export const RB_NAV: RbNavGroup[] = [
  { id: "home", label: "Home", locked: true, icon: Home, items: [{ id: "home", title: "Home", url: "/", icon: Home, locked: true }] },
  {
    id: "build",
    label: "Build",
    icon: Bot,
    items: [
      { id: "agents", title: "Agents", url: "/agents", icon: Bot, permission: "agents.read" },
      { id: "numbers", title: "Phone numbers", url: "/numbers", icon: Phone, permission: "numbers.read" },
    ],
  },
  { id: "calls", label: "Calls", icon: History, items: [{ id: "calls", title: "Calls", url: "/calls", icon: History, permission: "calls.read" }] },
  {
    id: "settings",
    label: "Settings",
    locked: true,
    icon: Settings,
    items: [
      { id: "team", title: "Team", url: "/team", icon: Users, permission: "members.read" },
      { id: "providers", title: "Providers", url: "/settings/providers", icon: Plug, permission: "settings.read" },
      { id: "api-keys", title: "API keys", url: "/api-keys", icon: Key, permission: "api_keys.manage" },
      { id: "branding", title: "Branding", url: "/settings/branding", icon: LayoutTemplate, locked: true },
      { id: "design", title: "Design", url: "/settings/design", icon: Sparkles },
      { id: "pages", title: "Pages", url: "/settings/pages", icon: Menu, locked: true },
    ],
  },
];
