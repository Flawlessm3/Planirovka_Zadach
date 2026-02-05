"use client";

import { useCallback, useEffect, useState } from "react";
import TaskCard from "@/components/TaskCard";
import TaskModal from "@/components/TaskModal";
import { useFolderContext } from "@/contexts/FolderContext";
import { useAuth } from "@/contexts/AuthContext";
import { STATUS_LABELS } from "@/types";
import type { Task } from "@/types";

const COLUMNS: { status: Task["status"]; label: string }[] = [
  { status: "todo", label: STATUS_LABELS.todo },
  { status: "in_progress", label: STATUS_LABELS.in_progress },
  { status: "done", label: STATUS_LABELS.done },
];

const priorityOrder: Record<string, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const pa = priorityOrder[a.priority] ?? 99;
    const pb = priorityOrder[b.priority] ?? 99;
    if (pa !== pb) return pa - pb;
    if (a.deadline && b.deadline) return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    if (a.deadline) return -1;
    if (b.deadline) return 1;
    return 0;
  });
}

export default function DashboardPage() {
  const { folders, currentFolderId, setCurrentFolderId, createFolder, deleteFolder, fetchFolders } = useFolderContext();
  const { hasPermission, canEditTask } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalTask, setModalTask] = useState<Task | null | "create">(null);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [folderRolesModal, setFolderRolesModal] = useState<{ id: string; name: string; roleIds: string[] } | null>(null);
  const [allRoles, setAllRoles] = useState<{ id: string; name: string }[]>([]);

  const fetchTasks = useCallback(async () => {
    const url = currentFolderId ? `/api/tasks?folderId=${currentFolderId}` : "/api/tasks";
    const res = await fetch(url);
    if (!res.ok) return;
    const data = await res.json();
    setTasks(data.tasks || []);
  }, [currentFolderId]);

  async function changeStatus(taskId: string, status: Task["status"]) {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) return;
    await fetchTasks();
  }

  async function deleteTask(taskId: string) {
    const res = await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
    if (!res.ok) return;
    await fetchTasks();
  }

  async function submitNewFolder(e?: React.FormEvent) {
    e?.preventDefault();
    const name = newFolderName.trim();
    if (!name) {
      alert("Введите название папки");
      return;
    }
    try {
      const folder = await createFolder(name);
      if (folder) {
        setCurrentFolderId(folder.id);
        setNewFolderName("");
        setShowNewFolder(false);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Не удалось создать папку");
    }
  }

  useEffect(() => {
    fetchTasks().finally(() => setLoading(false));
  }, [fetchTasks]);

  useEffect(() => {
    if (hasPermission("folder:edit")) {
      fetch("/api/roles/list")
        .then((r) => r.json())
        .then((d) => setAllRoles(d.roles || []))
        .catch(() => {});
    }
  }, [hasPermission]);

  async function openFolderRoles(f: { id: string; name: string }) {
    const res = await fetch(`/api/folders/${f.id}`);
    if (!res.ok) return;
    const data = await res.json();
    const roleIds = (data.folder?.roles || []).map((r: { id: string }) => r.id);
    setFolderRolesModal({ id: f.id, name: f.name, roleIds });
  }

  async function saveFolderRoles(roleIds: string[]) {
    if (!folderRolesModal) return;
    const res = await fetch(`/api/folders/${folderRolesModal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleIds }),
    });
    if (!res.ok) return;
    setFolderRolesModal(null);
    fetchFolders();
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3">
        <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
        <div className="text-[var(--muted)] text-sm">Загрузка доски…</div>
      </div>
    );
  }

  const sortedTasks = sortTasks(tasks);

  return (
    <div className="h-full overflow-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <h1 className="text-xl font-bold">Доска задач</h1>
        {(hasPermission("task:create") || hasPermission("task:create", "all")) && (
          <button
            type="button"
            onClick={() => setModalTask("create")}
            className="px-4 py-2 rounded-lg bg-[var(--accent)] text-black font-semibold hover:bg-[var(--accent-dim)] transition shadow-md hover:shadow-lg"
          >
            + Новая задача
          </button>
        )}
      </div>

      {/* Folder tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-6 pb-4 border-b border-[var(--border)]">
        <button
          type="button"
          onClick={() => setCurrentFolderId(null)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            currentFolderId === null
              ? "bg-[var(--accent)] text-black shadow-md"
              : "bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--card-hover)] border border-[var(--border)]"
          }`}
        >
          📁 Все задачи
        </button>
        {folders.map((f) => (
          <div key={f.id} className="group relative">
            <button
              type="button"
              onClick={() => setCurrentFolderId(f.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                currentFolderId === f.id
                  ? "bg-[var(--accent)] text-black shadow-md"
                  : "bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--card-hover)] border border-[var(--border)]"
              }`}
            >
              📂 {f.name}
            </button>
            <div className="absolute -top-1.5 -right-1.5 flex gap-0.5 opacity-0 group-hover:opacity-100 transition">
              {(hasPermission("folder:edit") || hasPermission("folder:edit", "all")) && (
                <button
                  type="button"
                  onClick={() => openFolderRoles(f)}
                  className="w-5 h-5 rounded-full bg-[var(--accent)]/80 text-black text-xs flex items-center justify-center hover:bg-[var(--accent)]"
                  title="Доступные роли"
                >
                  ⚙
                </button>
              )}
              {hasPermission("folder:delete") && (
                <button
                  type="button"
                  onClick={() => deleteFolder(f.id)}
                  className="w-5 h-5 rounded-full bg-[var(--danger)] text-white text-xs flex items-center justify-center hover:bg-red-600 transition shadow"
                  title="Удалить папку"
                >
                  ×
                </button>
              )}
            </div>
          </div>
        ))}
        {showNewFolder ? (
          <form onSubmit={submitNewFolder} className="flex items-center gap-2">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Название..."
              className="px-3 py-2 rounded-lg bg-[var(--card)] border border-[var(--border)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] w-36"
              autoFocus
            />
            <button type="submit" className="px-3 py-2 rounded-lg bg-green-500/20 text-green-400 hover:bg-green-500/40 text-sm font-medium transition">
              ✓
            </button>
            <button type="button" onClick={() => { setShowNewFolder(false); setNewFolderName(""); }} className="px-3 py-2 rounded-lg bg-[var(--card)] text-[var(--muted)] hover:text-[var(--foreground)] text-sm transition border border-[var(--border)]">
              ✕
            </button>
          </form>
        ) : (
          (hasPermission("folder:create") || hasPermission("folder:create", "all")) && (
            <button
              type="button"
              onClick={() => setShowNewFolder(true)}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--card)] text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--card-hover)] transition border border-dashed border-[var(--border)]"
            >
              + Папка
            </button>
          )
        )}
      </div>

      {/* Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {COLUMNS.map(({ status, label }, index) => {
          const columnTasks = sortedTasks.filter((t) => t.status === status);
          const columnColors: Record<string, string> = {
            todo: "border-t-cyan-500",
            in_progress: "border-t-amber-500",
            done: "border-t-green-500",
          };
          return (
            <div
              key={status}
              className={`rounded-lg border border-[var(--border)] border-t-4 ${columnColors[status]} bg-[var(--card)] overflow-hidden animate-fadeInUp`}
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              <div className="px-4 py-3 bg-[var(--card-hover)] flex items-center justify-between">
                <h2 className="font-semibold text-[var(--foreground)]">{label}</h2>
                <span className="text-xs px-2 py-1 rounded-full bg-[var(--background)] text-[var(--muted)]">
                  {columnTasks.length}
                </span>
              </div>
              <div className="p-3 space-y-3 min-h-[200px] max-h-[60vh] overflow-y-auto">
                {columnTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onClick={() => setModalTask(task)}
                    showStatusButtons
                    onStatusChange={changeStatus}
                    onDelete={deleteTask}
                    canChangeStatus={hasPermission("task:status") || hasPermission("task:status", "all")}
                    canDelete={canEditTask(task.createdBy.id)}
                  />
                ))}
                {columnTasks.length === 0 && (
                  <p className="text-center text-[var(--muted)] text-sm py-8">Нет задач</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {modalTask !== null && (
        <TaskModal
          task={modalTask === "create" ? null : modalTask}
          mode={modalTask === "create" ? "create" : "view"}
          onClose={() => setModalTask(null)}
          onSave={fetchTasks}
          defaultFolderId={currentFolderId ?? undefined}
        />
      )}

      {folderRolesModal && (
        <FolderRolesModal
          folderName={folderRolesModal.name}
          roleIds={folderRolesModal.roleIds}
          allRoles={allRoles}
          onSave={(roleIds) => saveFolderRoles(roleIds)}
          onClose={() => setFolderRolesModal(null)}
        />
      )}
    </div>
  );
}

function FolderRolesModal({
  folderName,
  roleIds: initialRoleIds,
  allRoles,
  onSave,
  onClose,
}: {
  folderName: string;
  roleIds: string[];
  allRoles: { id: string; name: string }[];
  onSave: (roleIds: string[]) => void;
  onClose: () => void;
}) {
  const [roleIds, setRoleIds] = useState<string[]>(initialRoleIds);
  useEffect(() => {
    setRoleIds(initialRoleIds);
  }, [initialRoleIds]);
  const toggle = (id: string) => {
    setRoleIds((prev) =>
      prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]
    );
  };
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl max-w-sm w-full p-6">
        <h3 className="font-semibold mb-2">Доступные роли: {folderName}</h3>
        <p className="text-sm text-[var(--muted)] mb-4">
          Выберите роли, которым доступна эта папка. Пустой список — только Owner.
        </p>
        <div className="space-y-2 max-h-48 overflow-y-auto mb-4">
          {allRoles.map((r) => (
            <label key={r.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={roleIds.includes(r.id)}
                onChange={() => toggle(r.id)}
              />
              {r.name}
            </label>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onSave(roleIds)}
            className="px-4 py-2 rounded-lg bg-[var(--accent)] text-black font-semibold"
          >
            Сохранить
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[var(--card-hover)] border border-[var(--border)]"
          >
            Отмена
          </button>
        </div>
      </div>
    </div>
  );
}
