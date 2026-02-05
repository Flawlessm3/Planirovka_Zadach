"use client";

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";

export type RolePermission = { action: string; scope: string };
export type RoleInfo = { id: string; name: string; permissions: RolePermission[] };

export type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  roles: RoleInfo[];
};

type AuthContextType = {
  user: AuthUser | null;
  accessibleFolderIds: string[];
  loading: boolean;
  /** Проверка права по ролям (scope: "own" | "all"). Для "all" достаточно иметь право с scope "all" или "own". */
  hasPermission: (action: string, scope?: "own" | "all") => boolean;
  /** Может ли пользователь редактировать/удалять задачу (создана им или есть право "all") */
  canEditTask: (taskCreatedById: string) => boolean;
  refetch: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

function flattenPermissions(roles: RoleInfo[]): RolePermission[] {
  return roles.flatMap((r) => r.permissions);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessibleFolderIds, setAccessibleFolderIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    const res = await fetch("/api/auth/me");
    const data = await res.json().catch(() => ({}));
    if (data.user) {
      setUser(data.user);
      setAccessibleFolderIds(Array.isArray(data.accessibleFolderIds) ? data.accessibleFolderIds : []);
    } else {
      setUser(null);
      setAccessibleFolderIds([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const hasPermission = useCallback(
    (action: string, scope?: "own" | "all"): boolean => {
      if (!user) return false;
      const perms = flattenPermissions(user.roles);
      const hasAll = perms.some((p) => p.action === action && p.scope === "all");
      const hasOwn = perms.some((p) => p.action === action && p.scope === "own");
      if (scope === "all") return hasAll || hasOwn;
      return hasOwn || hasAll;
    },
    [user]
  );

  const canEditTask = useCallback(
    (taskCreatedById: string): boolean => {
      if (!user) return false;
      if (taskCreatedById === user.id) return hasPermission("task:edit", "own") || hasPermission("task:edit", "all");
      return hasPermission("task:edit", "all");
    },
    [user, hasPermission]
  );

  const value: AuthContextType = {
    user,
    accessibleFolderIds,
    loading,
    hasPermission,
    canEditTask,
    refetch: fetchMe,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
