// What the shared screens and shell (@/rb/screens, @/rb/shell) need from the console.
// The session cookie goes with every same-origin request, and the (app) layout only
// renders for a signed-in member, so brand requests need no extra headers.
import { api } from "@/lib/api";

export { AccountMenuItems, useAccount } from "@/components/rb/account";
export { RB_NAV } from "@/components/rb/nav";
export { useCan } from "@/components/rb/session";

export const HOME_URL = "/";

/** The Material rail's floating button. */
export const NEW_ITEM = { url: "/agents/new", label: "New agent", permission: "agents.write" };

/** Pages that fill the window, with no page tabs above them. None yet. */
export const isFullScreen = (_pathname: string) => false;

const none = async (): Promise<Record<string, string>> => ({});

export function useBrandRequest(): { ready: boolean; headers: () => Promise<Record<string, string>> } {
  return { ready: true, headers: none };
}

/** Team > Add member. The console has one workspace, so the person always gets a new account. */
export async function addMember(body: { email: string; role: string; password?: string }): Promise<{ created_account: boolean } | { error: string }> {
  const res = await api<{ created_account: boolean }>("/api/members", { method: "POST", body });
  return !res.ok ? { error: res.error } : { created_account: res.data.created_account };
}
