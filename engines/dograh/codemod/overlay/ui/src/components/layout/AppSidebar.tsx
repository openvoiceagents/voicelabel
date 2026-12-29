"use client";
// Replaces upstream's sidebar with the shared side panel (@/rb/shell/RbSidebar), adding
// Dograh's workspace switcher under the logo and its phone-settings warning.
import { SidebarTeamSwitcher } from "@/components/layout/SidebarTeamSwitcher";
import { WorkspaceSwitcher } from "@/components/layout/WorkspaceSwitcher";
import { useAccess } from "@/context/AccessContext";
import { useTelephonyConfigWarnings } from "@/context/TelephonyConfigWarningsContext";
import { useAuth } from "@/lib/auth";
import { RbSidebar } from "@/rb/shell/RbSidebar";

export function AppSidebar() {
  const { provider } = useAuth();
  const { access } = useAccess();
  const warnings = useTelephonyConfigWarnings();
  const telephony = warnings.telnyxMissingWebhookPublicKeyCount > 0 || warnings.vonageMissingSignatureSecretCount > 0;
  const header = provider === "stack" ? <SidebarTeamSwitcher /> : access?.manages_membership ? <WorkspaceSwitcher /> : null;
  return <RbSidebar header={header} warning={(item) => (telephony && item.showsTelephonyWarning ? "Action required on a telephony configuration" : null)} />;
}
