// The platform's navigation, shared by every look: the sidebar (Glass), the
// navigation rail (Material) and the top bar (Swiss) all draw from this list.
// Grouped by what the owner is doing (building agents, running calls, wiring up
// services, settings) rather than the upstream order.
import {
  AudioLines,
  BookA,
  Bot,
  Cpu,
  FileText,
  Headphones,
  History,
  Home,
  Key,
  LayoutTemplate,
  Menu,
  type LucideIcon,
  Megaphone,
  Phone,
  Plug,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wrench,
} from "lucide-react";

import { Perm, type Permission } from "@/lib/access/permissions";

export type RbNavItem = {
  /** Stable id stored in the owner's page settings (brand.nav); never rename one. */
  id: string;
  title: string;
  url: string;
  icon: LucideIcon;
  permission?: Permission;
  showsTelephonyWarning?: boolean;
  /** Owners cannot hide it: Home is where hidden pages lead, and Branding and Pages undo changes. */
  locked?: boolean;
};

export type RbNavGroup = {
  id: string;
  label: string;
  icon: LucideIcon;
  locked?: boolean;
  items: RbNavItem[];
};

export const RB_NAV: RbNavGroup[] = [
  {
    id: "home",
    label: "Home",
    locked: true,
    icon: Home,
    items: [{ id: "home", title: "Home", url: "/overview", icon: Home, locked: true }],
  },
  {
    id: "agents",
    label: "Agents",
    icon: Bot,
    items: [
      { id: "agents", title: "Agents", url: "/workflow", icon: Bot, permission: Perm.WORKFLOWS_READ },
      { id: "tools", title: "Tools", url: "/tools", icon: Wrench, permission: Perm.WORKFLOWS_READ },
      { id: "knowledge", title: "Knowledge", url: "/files", icon: BookA, permission: Perm.WORKFLOWS_READ },
    ],
  },
  {
    id: "calls",
    label: "Calls",
    icon: Headphones,
    items: [
      { id: "campaigns", title: "Campaigns", url: "/campaigns", icon: Megaphone, permission: Perm.CAMPAIGNS_READ },
      { id: "call-log", title: "Call log", url: "/usage", icon: History, permission: Perm.CALLS_READ },
      { id: "recordings", title: "Recordings", url: "/recordings", icon: AudioLines, permission: Perm.WORKFLOWS_READ },
      { id: "reports", title: "Reports", url: "/reports", icon: FileText, permission: Perm.CALLS_READ },
    ],
  },
  {
    id: "connect",
    label: "Connect",
    icon: Plug,
    items: [
      {
        id: "phone-numbers",
        title: "Phone numbers",
        url: "/telephony-configurations",
        icon: Phone,
        permission: Perm.TELEPHONY_MANAGE,
        showsTelephonyWarning: true,
      },
      { id: "models", title: "Models", url: "/model-configurations", icon: Cpu, permission: Perm.CREDENTIALS_MANAGE },
      { id: "providers", title: "Providers", url: "/provider-connections", icon: Plug, permission: Perm.CREDENTIALS_MANAGE },
      { id: "credentials", title: "Credentials", url: "/credentials", icon: ShieldCheck, permission: Perm.CREDENTIALS_MANAGE },
      { id: "api-keys", title: "API keys", url: "/api-keys", icon: Key, permission: Perm.API_KEYS_MANAGE },
    ],
  },
  {
    id: "settings",
    label: "Settings",
    locked: true,
    icon: Settings,
    items: [
      { id: "team", title: "Team", url: "/workspace", icon: Users },
      { id: "branding", title: "Branding", url: "/settings/branding", icon: LayoutTemplate, locked: true },
      { id: "design", title: "Design", url: "/settings/design", icon: Sparkles },
      { id: "pages", title: "Pages", url: "/settings/pages", icon: Menu, locked: true },
      { id: "platform", title: "Platform", url: "/settings", icon: SlidersHorizontal },
    ],
  },
];
