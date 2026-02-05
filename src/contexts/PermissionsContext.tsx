"use client";

import { createContext, useContext, useMemo } from "react";

export type PermissionMap = Record<string, boolean>;

export type PermissionsContextValue = {
  can: (action: string) => boolean;
  isOwner: boolean;
  roles: { name: string; permissions: { action: string; scope: string }[] }[];
  userId: string | null;
};

const PermissionsContext = createContext<PermissionsContextValue | null>(null);

export function PermissionsProvider({
  children,
  user,
}: {
  children: React.ReactNode;
  user: { id?: string; roles?: { name: string; permissions: { action: string; scope: string }[] }[] } | null;
}) {
  const value = useMemo(() => {
    if (!user?.roles?.length) {
      return {
        can: () => false,
        isOwner: false,
        roles: [],
        userId: user?.id ?? null,
      };
    }
    const isOwner = user.roles.some((r: { isOwner?: boolean; name: string }) => r.isOwner === true || r.name === "Owner");
    const allPerms = new Set<string>();
    user.roles.forEach((r: { permissions: { action: string; scope: string }[] }) => {
      r.permissions.forEach((p: { action: string; scope: string }) => {
        allPerms.add(`${p.action}:${p.scope}`);
        allPerms.add(p.action);
      });
    });
    return {
      can: (action: string) => {
        if (isOwner) return true;
        return allPerms.has(action) || Array.from(allPerms).some((p) => p.startsWith(action));
      },
      isOwner,
      roles: user.roles,
      userId: user.id ?? null,
    };
  }, [user]);

  return (
    <PermissionsContext.Provider value={value}>
      {children}
    </PermissionsContext.Provider>
  );
}

export function usePermissions() {
  const ctx = useContext(PermissionsContext);
  return ctx ?? { can: () => false, isOwner: false, roles: [], userId: null };
}
