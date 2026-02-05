"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FolderProvider } from "@/contexts/FolderContext";
import { PermissionsProvider } from "@/contexts/PermissionsContext";

type User = {
  id: string;
  email: string;
  name: string | null;
  roles?: { name: string; permissions: { action: string; scope: string }[] }[];
};

function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then(async (data) => {
        if (!data.user) {
          await fetch("/api/auth/logout", { method: "POST" });
          router.push("/login");
        } else {
          setUser(data.user);
        }
      })
      .catch(async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/login");
      });
  }, [router]);

  const isOwner = user?.roles?.some((r) => r.name === "Owner") ?? false;

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  if (!user) {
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
    { href: "/dashboard/staff", label: "Персонал" },
    ...(isOwner ? [{ href: "/dashboard/roles", label: "Роли" }] : []),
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
          <div className="flex flex-col items-end">
            <span className="text-sm text-[var(--foreground)]/90 hidden sm:block">
              {user.name || user.email}
            </span>
            {user.roles?.length ? (
              <span className="text-xs text-[var(--accent)]/80">
                {user.roles.map((r: { name: string }) => r.name).join(", ")}
              </span>
            ) : null}
          </div>
          <button
            onClick={logout}
            className="text-sm text-[var(--foreground)]/50 hover:text-[var(--foreground)] transition"
          >
            Выйти
          </button>
        </div>
      </header>
      <PermissionsProvider user={user}>
        <main className="flex-1 p-6 overflow-auto">{children}</main>
      </PermissionsProvider>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <FolderProvider>
      <DashboardShell>{children}</DashboardShell>
    </FolderProvider>
  );
}
