// Every page inside the console needs a signed-in member; others go to the sign-in page.
// The member's role and permissions go to the client for showing and hiding controls.
import { redirect } from "next/navigation";

import { SessionProvider } from "@/components/rb/session";
import { Shell } from "@/components/rb/Shell";
import { ROLE_PERMISSIONS, roleOfUser } from "@/lib/roles";
import { currentUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const role = roleOfUser(user);
  return (
    <SessionProvider session={{ id: user.id, email: user.email, role, permissions: ROLE_PERMISSIONS[role] }}>
      <Shell>{children}</Shell>
    </SessionProvider>
  );
}
