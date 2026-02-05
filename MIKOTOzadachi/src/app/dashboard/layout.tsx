"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { FolderProvider } from "@/contexts/FolderContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";

function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, hasPermission } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) router.push("/login");
  }, [user, loading, router]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
        <div className="text-[var(--muted)]">Загрузка…</div>
      </div>
    );
  }

  const nav = [
    { href: "/dashboard", label: "Доска" },
    { href: "/dashboard/branch", label: "Ветка" },
    { href: "/dashboard/map", label: "Карта" },
    { href: "/dashboard/calendar", label: "Календарь" },
    { href: "/dashboard/completed", label: "Выполнено" },
    ...(hasPermission("role:manage") ? [{ href: "/dashboard/roles", label: "Роли" }] : []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--background)]">
      <header className="border-b border-[var(--border)] bg-[var(--card)] px-6 py-3 flex items-center justify-between shrink-0">
        <Link href="/dashboard" className="flex flex-col">
          <span className="text-[var(--accent)] font-semibold text-lg tracking-tight">Flawlessme</span>
          <span className="text-[10px] text-[var(--accent)]/60 -mt-1">планировщик задач</span>
        </Link>
        <nav className="flex gap-1">
          {nav.map(({ href, label }) => {
            const isActive = href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`px-4 py-2 rounded-md text-sm transition-all duration-200 ${
                  isActive
                    ? "bg-[var(--accent)] text-black font-medium scale-105"
                    : "text-[var(--foreground)]/70 hover:text-[var(--foreground)] hover:bg-[var(--card-hover)] hover:scale-105"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-4">
          <span className="text-sm text-[var(--foreground)]/70 hidden sm:block">
            {user.name || user.email}
            {user.roles?.length ? (
              <span className="ml-2 text-[10px] text-[var(--muted)]">
                ({user.roles.map((r: { name: string }) => r.name).join(", ")})
              </span>
            ) : null}
          </span>
          <button
            onClick={logout}
            className="text-sm text-[var(--foreground)]/50 hover:text-[var(--foreground)] transition"
          >
            Выйти
          </button>
        </div>
      </header>
      <main className="flex-1 p-6 overflow-auto">{children}</main>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <FolderProvider>
        <DashboardShell>{children}</DashboardShell>
      </FolderProvider>
    </AuthProvider>
  );
}
