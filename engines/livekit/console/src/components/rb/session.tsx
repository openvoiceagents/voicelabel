"use client";
// Who is signed in and what they may do, handed down from the (app) layout, which reads
// the session on the server. For showing and hiding controls only: every API route
// checks the permission itself.
import { createContext, useContext } from "react";

export type Session = { id: number; email: string; role: string; permissions: readonly string[] };

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ session, children }: { session: Session; children: React.ReactNode }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error("useSession outside the (app) layout");
  return s;
}

export function useCan(): (permission: string) => boolean {
  const { permissions } = useSession();
  return (permission) => permissions.includes(permission);
}
