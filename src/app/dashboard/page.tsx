"use client";

import { useCallback, useEffect, useState } from "react";
import TaskCard from "@/components/TaskCard";
import TaskModal from "@/components/TaskModal";
import FolderMenu from "@/components/FolderMenu";
import { useFolderContext } from "@/contexts/FolderContext";
import { usePermissions } from "@/contexts/PermissionsContext";
import { STATUS_LABELS } from "@/types";
import type { Task, Folder } from "@/types";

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

// Сортировка папок: сначала закрепленные для всех, потом закрепленные для себя, потом остальные по order
function sortFolders(folders: Folder[], userId: string | null): Folder[] {
  return [...folders].sort((a, b) => {
    // Закрепленные для всех - первые
    if (a.pinnedForAll && !b.pinnedForAll) return -1;
    if (!a.pinnedForAll && b.pinnedForAll) return 1;
    // Закрепленные для себя - вторые
    const aPinnedSelf = userId && a.pinnedByUsers?.includes(userId);
    const bPinnedSelf = userId && b.pinnedByUsers?.includes(userId);
    if (aPinnedSelf && !bPinnedSelf) return -1;
    if (!aPinnedSelf && bPinnedSelf) return 1;
    // По order
    return a.order - b.order;
  });
}

export default function DashboardPage() {
  const { folders, currentFolderId, setCurrentFolderId, createFolder, deleteFolder, renameFolder, pinFolderForSelf, pinFolderForAll } = useFolderContext();
  const { can, isOwner, userId } = usePermissions();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalTask, setModalTask] = useState<Task | null | "create">(null);
  const [showMyTasks, setShowMyTasks] = useState(false);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderRoleIds, setNewFolderRoleIds] = useState<string[]>([]);
  const [availableRoles, setAvailableRoles] = useState<{ id: string; name: string }[]>([]);

  const [noAccess, setNoAccess] = useState(false);
  const fetchTasks = useCallback(async () => {
    let url = "/api/tasks";
    const params = new URLSearchParams();
    if (showMyTasks && userId) {
      params.set("assignedToId", userId);
    } else if (currentFolderId) {
      params.set("folderId", currentFolderId);
    }
    if (params.toString()) {
      url += "?" + params.toString();
    }
    const res = await fetch(url);
    if (!res.ok) return;
    const data = await res.json();
    setTasks(data.tasks || []);
    setNoAccess(!!data.noAccess);
  }, [currentFolderId, showMyTasks, userId]);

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
      const folder = await createFolder(name, newFolderRoleIds.length ? newFolderRoleIds : undefined);
      if (folder) {
        setCurrentFolderId(folder.id);
        setNewFolderName("");
        setNewFolderRoleIds([]);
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
    if (showNewFolder) {
      fetch("/api/roles")
        .then((r) => r.json())
        .then((d) => setAvailableRoles((d.roles || []).filter((r: { isOwner: boolean }) => !r.isOwner)));
    }
  }, [showNewFolder]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3">
        <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
        <div className="text-[var(--muted)] text-sm">Загрузка доски…</div>
      </div>
    );
  }

  const sortedTasks = sortTasks(tasks);

  if (noAccess) {
    return (
      <div className="h-full overflow-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <h1 className="text-xl font-bold">Доска задач</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 mb-6 pb-4 border-b border-[var(--border)]">
          <button
            type="button"
            onClick={() => setCurrentFolderId(null)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              currentFolderId === null ? "bg-[var(--accent)] text-black" : "bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--card-hover)] border border-[var(--border)]"
            }`}
          >
            📁 Все задачи
          </button>
          {folders.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCurrentFolderId(f.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                currentFolderId === f.id ? "bg-[var(--accent)] text-black" : "bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--card-hover)] border border-[var(--border)]"
              }`}
            >
              📂 {f.name}
            </button>
          ))}
        </div>
        <div className="flex flex-col items-center justify-center gap-4 p-8 min-h-[200px]">
          <p className="text-[var(--muted)] text-center max-w-sm">
            У вас нет доступа к задачам. Видеть содержимое могут только пользователи с соответствующей ролью.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <h1 className="text-xl font-bold">Доска задач</h1>
        {can("task:create") && (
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
          onClick={() => { setShowMyTasks(true); setCurrentFolderId(null); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            showMyTasks
              ? "bg-blue-500 text-white shadow-md"
              : "bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 border border-blue-500/50"
          }`}
        >
          👤 Мои задачи
        </button>
        <button
          type="button"
          onClick={() => { setShowMyTasks(false); setCurrentFolderId(null); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            !showMyTasks && currentFolderId === null
              ? "bg-[var(--accent)] text-black shadow-md"
              : "bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--card-hover)] border border-[var(--border)]"
          }`}
        >
          📁 Все задачи
        </button>
        {sortFolders(folders, userId).map((f) => {
          const isPinnedForSelf = userId && f.pinnedByUsers?.includes(userId);
          const isPinnedForAll = f.pinnedForAll;
          return (
            <div key={f.id} className="group relative flex items-center">
              <button
                type="button"
                onClick={() => { setShowMyTasks(false); setCurrentFolderId(f.id); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-1 ${
                  !showMyTasks && currentFolderId === f.id
                    ? "bg-[var(--accent)] text-black shadow-md"
                    : "bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--card-hover)] border border-[var(--border)]"
                }`}
              >
                {isPinnedForAll ? (
                  <span className="text-blue-500" title="Закреплена для всех">📌</span>
                ) : isPinnedForSelf ? (
                  <span className="text-yellow-500" title="Закреплена для вас">📌</span>
                ) : (
                  <span>📂</span>
                )}
                {f.name}
              </button>
              <div className="ml-1 opacity-0 group-hover:opacity-100 transition">
                <FolderMenu
                  folder={f}
                  currentUserId={userId || ""}
                  canEdit={can("folder:edit")}
                  canDelete={can("folder:delete")}
                  canPinForAll={isOwner || can("folder:edit")}
                  onRename={renameFolder}
                  onDelete={deleteFolder}
                  onPinForSelf={pinFolderForSelf}
                  onPinForAll={pinFolderForAll}
                />
              </div>
            </div>
          );
        })}
        {can("folder:create") && showNewFolder ? (
          <form onSubmit={submitNewFolder} className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-3 p-3 rounded-lg border border-[var(--border)] bg-[var(--card)]">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Название папки..."
                className="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] w-40"
                autoFocus
              />
              <button type="submit" className="px-3 py-2 rounded-lg bg-green-500/20 text-green-400 hover:bg-green-500/40 text-sm font-medium transition">
                Создать
              </button>
              <button type="button" onClick={() => { setShowNewFolder(false); setNewFolderName(""); setNewFolderRoleIds([]); }} className="px-3 py-2 rounded-lg bg-[var(--card)] text-[var(--muted)] hover:text-[var(--foreground)] text-sm transition border border-[var(--border)]">
                Отмена
              </button>
            </div>
            {availableRoles.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-[var(--muted)]">Папка для ролей (пусто = все видят):</span>
                <div className="flex gap-3 items-center flex-wrap">
                  {availableRoles.map((r) => (
                    <label key={r.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newFolderRoleIds.includes(r.id)}
                        onChange={(e) => setNewFolderRoleIds((prev) => e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id))}
                      />
                      {r.name}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </form>
        ) : can("folder:create") ? (
          <button
            type="button"
            onClick={() => setShowNewFolder(true)}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--card)] text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--card-hover)] transition border border-dashed border-[var(--border)]"
          >
            + Папка
          </button>
        ) : null}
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
    </div>
  );
}
