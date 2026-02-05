"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { usePermissions } from "@/contexts/PermissionsContext";

type Permission = { id: string; action: string; scope: string };
type Folder = { id: string; name: string };
type Role = {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  isOwner: boolean;
  permissions: Permission[];
  folders: Folder[];
};

export default function RolesPage() {
  const router = useRouter();
  const { isOwner } = usePermissions();
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Role | null>(null);
  const [creating, setCreating] = useState(false);
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formDefault, setFormDefault] = useState(false);
  const [formPermIds, setFormPermIds] = useState<Set<string>>(new Set());
  const [formFolderIds, setFormFolderIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  function loadData() {
    Promise.all([
      fetch("/api/roles").then((r) => r.json()),
      fetch("/api/permissions").then((r) => r.json()),
      fetch("/api/folders").then((r) => r.json()),
    ]).then(([rolesData, permData, foldersData]) => {
      setRoles(rolesData.roles || []);
      setPermissions(permData.permissions || []);
      setFolders(foldersData.folders || []);
    }).finally(() => setLoading(false));
  }

  useEffect(() => {
    if (!isOwner) {
      router.push("/dashboard");
      return;
    }
    loadData();
  }, [isOwner, router]);

  function openCreate() {
    setCreating(true);
    setEditing(null);
    setFormName("");
    setFormDesc("");
    setFormDefault(false);
    setFormPermIds(new Set());
    setFormFolderIds(new Set());
  }

  function openEdit(role: Role) {
    setEditing(role);
    setCreating(false);
    setFormName(role.name);
    setFormDesc(role.description || "");
    setFormDefault(role.isDefault);
    setFormPermIds(new Set(role.permissions.map((p) => p.id)));
    setFormFolderIds(new Set(role.folders.map((f) => f.id)));
  }

  function closeForm() {
    setCreating(false);
    setEditing(null);
  }

  function togglePerm(id: string) {
    setFormPermIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleFolder(id: string) {
    setFormFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        name: formName.trim(),
        description: formDesc.trim() || null,
        isDefault: formDefault,
        permissionIds: Array.from(formPermIds),
        folderIds: Array.from(formFolderIds),
      };
      const url = editing ? `/api/roles/${editing.id}` : "/api/roles";
      const method = editing ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Ошибка");
      loadData();
      closeForm();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Удалить роль? Пользователи с этой ролью останутся без неё.")) return;
    const res = await fetch(`/api/roles/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(data.error || "Ошибка удаления");
      return;
    }
    loadData();
  }

  if (!isOwner) return null;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3">
        <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
        <div className="text-[var(--muted)] text-sm">Загрузка…</div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold">Управление ролями</h1>
          <p className="text-sm text-[var(--muted)] mt-1">
            Роль Owner назначается вручную. Создавайте роли и настраивайте права.
          </p>
        </div>
        {!creating && !editing && (
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 rounded-lg bg-[var(--accent)] text-black font-semibold hover:bg-[var(--accent-dim)] transition"
          >
            + Новая роль
          </button>
        )}
      </div>

      {(creating || editing) && (
        <form onSubmit={handleSubmit} className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-6 mb-6">
          <h2 className="font-semibold mb-4">{editing ? "Редактирование роли" : "Новая роль"}</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-[var(--muted)] mb-1">Название</label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)]"
              />
            </div>
            <div>
              <label className="block text-sm text-[var(--muted)] mb-1">Описание</label>
              <input
                type="text"
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)]"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isDefault"
                checked={formDefault}
                onChange={(e) => setFormDefault(e.target.checked)}
              />
              <label htmlFor="isDefault" className="text-sm">Доступна при регистрации</label>
            </div>
            <div>
              <label className="block text-sm text-[var(--muted)] mb-2">Права (матрица)</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-48 overflow-y-auto p-2 rounded bg-[var(--background)]">
                {permissions.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formPermIds.has(p.id)}
                      onChange={() => togglePerm(p.id)}
                    />
                    <span className="text-sm">{p.action}:{p.scope}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm text-[var(--muted)] mb-2">
                Доступ к папкам
                <span className="text-xs ml-2 opacity-70">(если не выбрано — доступ ко всем открытым папкам)</span>
              </label>
              {folders.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">Папки пока не созданы</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-48 overflow-y-auto p-2 rounded bg-[var(--background)]">
                  {folders.map((f) => (
                    <label key={f.id} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formFolderIds.has(f.id)}
                        onChange={() => toggleFolder(f.id)}
                      />
                      <span className="text-sm">{f.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] text-black font-medium disabled:opacity-50"
            >
              {saving ? "Сохранение…" : "Сохранить"}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--card-hover)]"
            >
              Отмена
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {roles.map((role) => (
          <div
            key={role.id}
            className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold flex items-center gap-2">
                  {role.name}
                  {role.isOwner && (
                    <span className="text-xs px-2 py-0.5 rounded bg-[var(--accent)]/20 text-[var(--accent)]">Owner</span>
                  )}
                </h2>
                {role.description && (
                  <p className="text-sm text-[var(--muted)]">{role.description}</p>
                )}
                <p className="text-xs text-[var(--muted)] mt-1">
                  При регистрации: {role.isDefault ? "да" : "нет"}
                </p>
              </div>
              <div className="flex gap-2">
                {!role.isOwner && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEdit(role)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-sm hover:bg-[var(--card-hover)]"
                    >
                      Изменить
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(role.id)}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-400 text-sm hover:bg-rose-500/30"
                    >
                      Удалить
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className="mt-3">
              <p className="text-xs text-[var(--muted)] mb-1">Права:</p>
              <div className="flex flex-wrap gap-2">
                {role.permissions.map((p) => (
                  <span
                    key={p.id}
                    className="text-xs px-2 py-1 rounded bg-[var(--card-hover)]"
                  >
                    {p.action}:{p.scope}
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-3">
              <p className="text-xs text-[var(--muted)] mb-1">Доступ к папкам:</p>
              <div className="flex flex-wrap gap-2">
                {role.folders.length === 0 ? (
                  <span className="text-xs text-[var(--muted)] italic">Все открытые папки</span>
                ) : (
                  role.folders.map((f) => (
                    <span
                      key={f.id}
                      className="text-xs px-2 py-1 rounded bg-blue-500/20 text-blue-400"
                    >
                      {f.name}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
