"use client";
// The signed-in member's initials and account menu, shown by every look's shell.
import Link from "next/link";

import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { LogOut, UserRound } from "lucide-react";

import { useSession } from "./session";

export function useAccount() {
  const { email } = useSession();
  const initials = (email.split("@")[0].match(/[a-z0-9]/gi) ?? ["U"]).slice(0, 2).join("").toUpperCase();
  return { name: "", email, initials };
}

async function signOut() {
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
  window.location.assign("/login");
}

export function AccountMenuItems({ onNavigate }: { onNavigate?: () => void }) {
  const { email, role } = useSession();
  return (
    <>
      <DropdownMenuLabel className="font-normal">
        <p className="truncate text-sm font-medium">{email}</p>
        <p className="text-xs capitalize text-muted-foreground">{role}</p>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild className="cursor-pointer">
        <Link href="/account" onClick={onNavigate}>
          <UserRound className="mr-2 h-4 w-4" />
          Account
        </Link>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={() => void signOut()} className="cursor-pointer">
        <LogOut className="mr-2 h-4 w-4" />
        Sign out
      </DropdownMenuItem>
    </>
  );
}
