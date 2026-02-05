"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSION_LABELS, SCOPE_LABELS } from "@/lib/permissions";
import type { PermissionScope } from "@/lib/permissions";

type Permission = { id: string; action: string; scope: string };
type Role = {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  permissions: Permission[];
};

export default function RolesPage() {
  const router = useRouter();
  const { hasPermission, loading: authLoading } = useAuth();
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Role | null>(null);
  const [creating, setCreating] = useState(false);
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formDefault, setFormDefault] = useState(false);
  const [formPermIds, setFormPermIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const canManage = hasPermission("role:manage");

  useEffect(() => {
    if (!canManage) {
      router.push("/dashboard");
      return;
    }
    Promise.all([fetch("/api/roles").then((r) => r.json()), fetch("/api/permissions").then((r) => r.json())])
      .then(([rolesData, permsData]) => {
        setRoles(rolesData.roles || []);
        setPermissions(permsData.permissions || []);
      })
      .catch(() => setError("Не удалось загрузить данные"))
      .finally(() => setLoading(false));
  }, [canManage, router]);

  function openEdit(role: Role) {
    if (role.name === "Owner") return;
    setEditing(role);
    setCreating(false);
    setFormName(role.name);
    setFormDesc(role.description || "");
    setFormDefault(role.isDefault);
    setFormPermIds(new Set(role.permissions.map((p) => p.id)));
  }

  function openCreate() {
    setEditing(null);
    setCreating(true);
    setFormName("");
    setFormDesc("");
    setFormDefault(false);
    setFormPermIds(new Set());
  }

  function closeForm() {
    setEditing(null);
    setCreating(false);
  }

  function togglePerm(id: string) {
    setFormPermIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function save() {
    if (!formName.trim()) {
      setError("Введите название роли");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (creating) {
        const res = await fetch("/api/roles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName.trim(),
            description: formDesc.trim() || null,
            isDefault: formDefault,
            permissionIds: Array.from(formPermIds),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Ошибка создания");
          return;
        }
        setRoles((prev) => [...prev, data.role]);
        closeForm();
      } else if (editing) {
        const res = await fetch(`/api/roles/${editing.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName.trim(),
            description: formDesc.trim() || null,
            isDefault: formDefault,
            permissionIds: Array.from(formPermIds),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Ошибка сохранения");
          return;
        }
        setRoles((prev) => prev.map((r) => (r.id === editing.id ? data.role : r)));
        closeForm();
      }
    } catch {
      setError("Ошибка сети");
    } finally {
      setSaving(false);
    }
  }

  async function remove(role: Role) {
    if (role.name === "Owner" || !confirm(`Удалить роль «${role.name}»?`)) return;
    const res = await fetch(`/api/roles/${role.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Ошибка удаления");
      return;
    }
    setRoles((prev) => prev.filter((r) => r.id !== role.id));
    setError("");
  }

  if (authLoading || !canManage) return null;
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const actions = [...new Set(permissions.map((p) => p.action))].sort();
  const scopes: PermissionScope[] = ["own", "all"];

  return (
    <div className="max-w-4xl">
      <h1 className="text-xl font-bold mb-4">Управление ролями</h1>
      {error && (
        <p className="mb-4 text-sm text-[var(--danger)]">{error}</p>
      )}
      <div className="mb-6 flex gap-2">
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2 rounded-lg bg-[var(--accent)] text-black font-semibold hover:bg-[var(--accent-dim)] transition"
        >
          + Создать роль
        </button>
      </div>

      <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-[var(--card-hover)]">
            <tr>
              <th className="px-4 py-3 font-semibold">Роль</th>
              <th className="px-4 py-3 font-semibold">Описание</th>
              <th className="px-4 py-3 font-semibold">По умолчанию</th>
              <th className="px-4 py-3 font-semibold w-24">Действия</th>
            </tr>
          </thead>
          <tbody>
            {roles.map((role) => (
              <tr key={role.id} className="border-t border-[var(--border)]">
                <td className="px-4 py-3 font-medium">{role.name}</td>
                <td className="px-4 py-3 text-[var(--muted)] text-sm">{role.description || "—"}</td>
                <td className="px-4 py-3">{role.isDefault ? "Да" : "Нет"}</td>
                <td className="px-4 py-3">
                  {role.name !== "Owner" && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(role)}
                        className="text-[var(--accent)] hover:underline mr-2"
                      >
                        Изменить
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(role)}
                        className="text-[var(--danger)] hover:underline"
                      >
                        Удалить
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(creating || editing) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <h2 className="text-lg font-semibold mb-4">
              {creating ? "Новая роль" : "Редактирование роли"}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[var(--muted)] mb-1">Название</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)]"
                  placeholder="Member"
                />
              </div>
              <div>
                <label className="block text-sm text-[var(--muted)] mb-1">Описание</label>
                <input
                  type="text"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)]"
                  placeholder="Описание роли"
                />
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formDefault}
                  onChange={(e) => setFormDefault(e.target.checked)}
                />
                <span className="text-sm">Доступна при регистрации</span>
              </label>
              <div>
                <span className="block text-sm text-[var(--muted)] mb-2">Права (действие × область)</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border border-[var(--border)] rounded-lg p-3 bg-[var(--background)]">
                  {actions.map((action) => (
                    <div key={action} className="flex flex-wrap gap-3">
                      <span className="text-sm font-medium w-32">{PERMISSION_LABELS[action] || action}</span>
                      {scopes.map((scope) => {
                        const perm = permissions.find((p) => p.action === action && p.scope === scope);
                        if (!perm) return null;
                        return (
                          <label key={perm.id} className="flex items-center gap-1 text-sm">
                            <input
                              type="checkbox"
                              checked={formPermIds.has(perm.id)}
                              onChange={() => togglePerm(perm.id)}
                            />
                            {SCOPE_LABELS[scope]}
                          </label>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[var(--accent)] text-black font-semibold disabled:opacity-50"
              >
                {saving ? "Сохранение…" : "Сохранить"}
              </button>
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 rounded-lg bg-[var(--card-hover)] border border-[var(--border)]"
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
