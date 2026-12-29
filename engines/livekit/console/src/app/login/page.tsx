// Sign-in page. There is no sign-up: the admin adds people from Team.
import { redirect } from "next/navigation";

import { currentUser } from "@/lib/server/session";
import { brandAsset, brandName } from "@/rb/brand";
import { loadBrand } from "@/rb/brand.server";

import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  const brand = loadBrand();
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          {brand.has_logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brandAsset("logo")} alt={brandName()} className="mx-auto h-10 w-auto" />
          ) : (
            <p className="text-xl font-semibold tracking-tight">{brandName()}</p>
          )}
          <h1 className="text-sm text-muted-foreground">Sign in to your workspace</h1>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
