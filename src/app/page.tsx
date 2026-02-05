import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import Link from "next/link";

export default async function Home() {
  const c = await cookies();
  if (c.get("flawlessme_token")?.value) {
    redirect("/dashboard");
  }
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gradient-to-b from-[var(--background)] to-[#0c0c0f]">
      <div className="text-center max-w-md">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--accent)] mb-2">
          Flawlessme
        </h1>
        <p className="text-[var(--muted)] mb-8">
          Платформа планирования и отчётности для вашей команды
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            href="/login"
            className="px-6 py-3 rounded-xl bg-[var(--accent)] text-black font-semibold hover:bg-[var(--accent-dim)] transition"
          >
            Войти
          </Link>
          <Link
            href="/register"
            className="px-6 py-3 rounded-xl border border-[var(--border)] text-[var(--foreground)] font-medium hover:bg-[var(--card)] transition"
          >
            Регистрация
          </Link>
        </div>
      </div>
    </div>
  );
}
