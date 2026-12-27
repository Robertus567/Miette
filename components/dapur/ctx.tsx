"use client";
import { createContext, useContext } from "react";
import type { Perm } from "@/lib/core/perms";

export type Me = { name: string; title: string; memberId: string; isOwner: boolean; isGuest: boolean; isDemo: boolean; perms: Perm[] };
const Ctx = createContext<Me | null>(null);
export const MeProvider = Ctx.Provider;
export function useMe() {
  const me = useContext(Ctx)!;
  return { ...me, can: (p: Perm) => me.isOwner || me.perms.includes(p) };
}
