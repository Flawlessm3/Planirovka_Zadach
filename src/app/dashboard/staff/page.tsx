"use client";

import { useEffect, useState } from "react";
import { usePermissions } from "@/contexts/PermissionsContext";

type Role = { id: string; name: string; isOwner?: boolean };
type User = {
  id: string;
  name: string | null;
  responsibility: string | null;
  roles: Role[];
};

export default function StaffPage() {
  const { isOwner } = usePermissions();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  // Редактирование ролей
  const [editingRolesId, setEditingRolesId] = useState<string | null>(null);
  const [editRoleIds, setEditRoleIds] = useState<string[]>([]);

  // Редактирование зоны ответственности
  const [editingResponsibilityId, setEditingResponsibilityId] = useState<string | null>(null);
  const [editResponsibility, setEditResponsibility] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const usersRes = await fetch("/api/users");
        const usersData = await usersRes.json();
        setUsers(usersData.users || []);

        if (isOwner) {
          const rolesRes = await fetch("/api/roles");
          const rolesData = await rolesRes.json();
          setRoles((rolesData.roles || []).filter((r: Role) => !r.isOwner));
        }
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [isOwner]);

  // === Роли ===
  function startEditRoles(u: User) {
    setEditingRolesId(u.id);
    setEditRoleIds(u.roles.filter((r) => !r.isOwner).map((r) => r.id));
  }

  function cancelEditRoles() {
    setEditingRolesId(null);
  }

  async function saveRoles() {
    if (!editingRolesId) return;
    const res = await fetch(`/api/users/${editingRolesId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleIds: editRoleIds }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(data.error || "Ошибка");
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === editingRolesId ? { ...u, roles: data.user.roles } : u))
    );
    setEditingRolesId(null);
  }

  function toggleRole(roleId: string) {
    setEditRoleIds((prev) =>
      prev.includes(roleId) ? prev.filter((id) => id !== roleId) : [...prev, roleId]
    );
  }

  // === Зона ответственности ===
  function startEditResponsibility(u: User) {
    setEditingResponsibilityId(u.id);
    setEditResponsibility(u.responsibility || "");
  }

  function cancelEditResponsibility() {
    setEditingResponsibilityId(null);
  }

  async function saveResponsibility() {
    if (!editingResponsibilityId) return;
    const res = await fetch(`/api/users/${editingResponsibilityId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ responsibility: editResponsibility }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(data.error || "Ошибка");
      return;
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id === editingResponsibilityId ? { ...u, responsibility: data.user.responsibility } : u
      )
    );
    setEditingResponsibilityId(null);
  }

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
      <h1 className="text-xl font-bold mb-6">Персонал</h1>
      <p className="text-sm text-[var(--muted)] mb-6">
        Все члены команды и их зоны ответственности.
        {isOwner && " Как Owner, вы можете редактировать роли и зоны ответственности."}
      </p>
      <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--card-hover)]">
              <th className="text-left px-4 py-3 font-medium">Никнейм</th>
              <th className="text-left px-4 py-3 font-medium">Роль</th>
              <th className="text-left px-4 py-3 font-medium">Зона ответственности</th>
              {isOwner && <th className="w-32 px-4 py-3" />}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isTargetOwner = u.roles.some((r) => r.isOwner);
              const canEditRoles = isOwner && !isTargetOwner;
              const canEditResponsibility = isOwner;

              return (
                <tr key={u.id} className="border-b border-[var(--border)] last:border-0">
                  {/* Никнейм */}
                  <td className="px-4 py-3 font-medium">{u.name || "—"}</td>

                  {/* Роль */}
                  <td className="px-4 py-3">
                    {editingRolesId === u.id ? (
                      <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap gap-2">
                          {roles.map((r) => (
                            <label key={r.id} className="flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editRoleIds.includes(r.id)}
                                onChange={() => toggleRole(r.id)}
                              />
                              <span>{r.name}</span>
                            </label>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={saveRoles}
                            className="px-3 py-1 rounded-lg bg-[var(--accent)] text-black text-xs font-medium hover:bg-[var(--accent-dim)]"
                          >
                            Сохранить
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditRoles}
                            className="px-3 py-1 rounded-lg border border-[var(--border)] text-xs hover:bg-[var(--card-hover)]"
                          >
                            Отмена
                          </button>
                        </div>
                      </div>
                    ) : (
                      <span>{u.roles.map((r) => r.name).join(", ")}</span>
                    )}
                  </td>

                  {/* Зона ответственности */}
                  <td className="px-4 py-3">
                    {editingResponsibilityId === u.id ? (
                      <div className="flex flex-col gap-2">
                        <textarea
                          value={editResponsibility}
                          onChange={(e) => setEditResponsibility(e.target.value)}
                          placeholder="Чем занимается и за что отвечает..."
                          className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-sm resize-none"
                          rows={3}
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={saveResponsibility}
                            className="px-3 py-1 rounded-lg bg-[var(--accent)] text-black text-xs font-medium hover:bg-[var(--accent-dim)]"
                          >
                            Сохранить
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditResponsibility}
                            className="px-3 py-1 rounded-lg border border-[var(--border)] text-xs hover:bg-[var(--card-hover)]"
                          >
                            Отмена
                          </button>
                        </div>
                      </div>
                    ) : (
                      <span className="text-[var(--muted)]">
                        {u.responsibility || "—"}
                      </span>
                    )}
                  </td>

                  {/* Действия (только для Owner) */}
                  {isOwner && (
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        {canEditRoles && editingRolesId !== u.id && editingResponsibilityId !== u.id && (
                          <button
                            type="button"
                            onClick={() => startEditRoles(u)}
                            className="px-3 py-1 rounded-lg border border-[var(--border)] text-xs hover:bg-[var(--card-hover)] w-full"
                          >
                            Роли
                          </button>
                        )}
                        {canEditResponsibility && editingRolesId !== u.id && editingResponsibilityId !== u.id && (
                          <button
                            type="button"
                            onClick={() => startEditResponsibility(u)}
                            className="px-3 py-1 rounded-lg border border-[var(--border)] text-xs hover:bg-[var(--card-hover)] w-full"
                          >
                            Ответственность
                          </button>
                        )}
                        {isTargetOwner && editingResponsibilityId !== u.id && (
                          <span className="text-[var(--muted)] text-xs text-center">Owner</span>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
