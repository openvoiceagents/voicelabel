"use client";

import { LogOut, Settings, UserRound } from "lucide-react";
import Link from "next/link";

import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth";
import { accountProfile } from "@/lib/auth/profile";

/** Name, email and initials of the signed-in user, for avatars and account menus. */
export function useAccount() {
  const { logout, user } = useAuth();
  const { name, email } = accountProfile(user);
  const initials =
    (name || email || "")
      .split(/[\s@]/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s: string) => s[0]?.toUpperCase())
      .join("") || "U";
  return { name, email, initials, logout };
}

/** The account menu's contents, shared by every look's navigation. */
export function AccountMenuItems({ onNavigate }: { onNavigate?: () => void }) {
  const { name, email, logout } = useAccount();
  return (
    <>
      <DropdownMenuLabel className="font-normal">
        {name && <p className="text-sm font-medium">{name}</p>}
        {email && <p className="text-xs text-muted-foreground">{email}</p>}
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild className="cursor-pointer">
        <Link href="/account-settings" onClick={onNavigate}>
          <UserRound className="mr-2 h-4 w-4" />
          Account
        </Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild className="cursor-pointer">
        <Link href="/settings" onClick={onNavigate}>
          <Settings className="mr-2 h-4 w-4" />
          Platform settings
        </Link>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={() => logout()} className="cursor-pointer">
        <LogOut className="mr-2 h-4 w-4" />
        Sign out
      </DropdownMenuItem>
    </>
  );
}
