"use client";

import { useEffect, useState } from "react";
import TaskCard from "@/components/TaskCard";
import TaskModal from "@/components/TaskModal";
import { useFolderContext } from "@/contexts/FolderContext";
import { usePermissions } from "@/contexts/PermissionsContext";
import { STATUS_LABELS, PRIORITY_LABELS } from "@/types";
import type { Task } from "@/types";

const STATUSES: Task["status"][] = ["todo", "in_progress", "done"];
const PRIORITIES = ["urgent", "high", "medium", "low"] as const;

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

export default function MapPage() {
  const { folders, currentFolderId } = useFolderContext();
  const { can } = usePermissions();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [noAccess, setNoAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalTask, setModalTask] = useState<Task | null | "create">(null);
  const [filterStatus, setFilterStatus] = useState<Task["status"] | "">("");
  const [filterPriority, setFilterPriority] = useState<string>("");

  async function fetchTasks() {
    const res = await fetch("/api/tasks");
    if (!res.ok) return;
    const data = await res.json();
    setTasks(data.tasks || []);
    setNoAccess(!!data.noAccess);
  }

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

  useEffect(() => {
    fetchTasks().finally(() => setLoading(false));
  }, []);

  const filtered = tasks.filter((t) => {
    if (filterStatus && t.status !== filterStatus) return false;
    if (filterPriority && t.priority !== filterPriority) return false;
    return true;
  });

  const tasksByFolder = new Map<string | null, Task[]>();
  filtered.forEach((t) => {
    const key = t.folderId;
    if (!tasksByFolder.has(key)) tasksByFolder.set(key, []);
    tasksByFolder.get(key)!.push(t);
  });

  const sortedFolders = [...folders].sort((a, b) => a.order - b.order);
  const folderGroups: { folderId: string | null; name: string; tasks: Task[] }[] = [];
  sortedFolders.forEach((f) => {
    const folderTasks = sortTasks(tasksByFolder.get(f.id) || []);
    if (folderTasks.length > 0) folderGroups.push({ folderId: f.id, name: f.name, tasks: folderTasks });
  });
  const noFolderTasks = sortTasks(tasksByFolder.get(null) || []);
  if (noFolderTasks.length > 0) {
    folderGroups.push({ folderId: null, name: "Без папки", tasks: noFolderTasks });
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3">
        <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
        <div className="text-[var(--muted)] text-sm">Загрузка карты…</div>
      </div>
    );
  }

  if (noAccess) {
    return (
      <div>
        <h1 className="text-xl font-bold mb-6">Карта задач</h1>
        <p className="text-[var(--muted)]">У вас нет доступа к задачам.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-xl font-bold">Карта задач</h1>
        <div className="flex flex-wrap gap-3 items-center">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus((e.target.value || "") as Task["status"] | "")}
            className="px-3 py-2 rounded-lg bg-[var(--card)] border border-[var(--border)] text-sm text-[var(--foreground)] focus:ring-2 focus:ring-[var(--accent)] focus:outline-none"
          >
            <option value="">Все статусы</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[var(--card)] border border-[var(--border)] text-sm text-[var(--foreground)] focus:ring-2 focus:ring-[var(--accent)] focus:outline-none"
          >
            <option value="">Все приоритеты</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
            ))}
          </select>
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
      </div>
      {folderGroups.length === 0 ? (
        <p className="text-[var(--muted)]">Нет задач по выбранным фильтрам</p>
      ) : (
        <div className="space-y-6">
          {folderGroups.map(({ folderId, name, tasks }) => (
            <section key={folderId ?? "no-folder"}>
              <h2 className="text-lg font-semibold text-[var(--accent)] mb-4">{name}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {tasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onClick={() => setModalTask(task)}
                    showStatusButtons
                    onStatusChange={changeStatus}
                    onDelete={deleteTask}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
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
