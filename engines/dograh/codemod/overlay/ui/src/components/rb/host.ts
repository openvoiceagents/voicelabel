// What the shared screens and shell (@/rb/screens, @/rb/shell) need from Dograh: its
// page list, permission check, account menu, and how to call the brand API as the
// signed-in member (a bearer token).
import { addMember as postMember } from "@/components/rb/team/members";
import { useAccess } from "@/context/AccessContext";
import { detailFromError } from "@/lib/apiError";
import { useAuth } from "@/lib/auth";
import { Perm, type Permission } from "@/lib/access/permissions";

export { AccountMenuItems, useAccount } from "@/components/rb/account";
export { RB_NAV } from "@/components/rb/nav";

export const HOME_URL = "/overview";

/** The Material rail's floating button. */
export const NEW_ITEM = { url: "/workflow/create", label: "New agent", permission: Perm.WORKFLOWS_READ as string };

/** Pages that fill the window (the agent editor): no page tabs above them. */
export const isFullScreen = (pathname: string) => /^\/workflow\/\d+$/.test(pathname);

/** Presentation only; the API enforces permissions. */
export function useCan(): (permission: string) => boolean {
  const { can } = useAccess();
  return (permission) => can(permission as Permission);
}

export function useBrandRequest(): { ready: boolean; headers: () => Promise<Record<string, string>> } {
  const { user, loading, getAccessToken } = useAuth();
  async function headers(): Promise<Record<string, string>> {
    try {
      const token = await getAccessToken();
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch {
      return {};
    }
  }
  return { ready: !loading && Boolean(user), headers };
}

/** Team > Add member. The password is used only when the person has no account yet. */
export async function addMember(body: { email: string; role: string; password?: string }): Promise<{ created_account: boolean } | { error: string }> {
  const res = await postMember(body).catch(() => null);
  if (!res || res.error || !res.data) return { error: detailFromError(res?.error, "Could not add the member") };
  return { created_account: res.data.created_account };
}
