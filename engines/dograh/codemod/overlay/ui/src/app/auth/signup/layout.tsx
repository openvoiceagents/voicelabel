// The sign-up page only while public sign-up is on. The setup wizard turns it off once
// the admin exists (hook close-signup), and the API then refuses new accounts; without
// this, the page would still show a form that can only fail.
import { redirect } from "next/navigation";

import { getSignupEnabled } from "@/lib/auth/config";

export const dynamic = "force-dynamic";

export default async function SignupLayout({ children }: { children: React.ReactNode }) {
  if (!(await getSignupEnabled())) redirect("/auth/login");
  return children;
}
