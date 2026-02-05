"use client";

import { useEffect, useState } from "react";
import TaskCard from "@/components/TaskCard";
import TaskModal from "@/components/TaskModal";
import { useFolderContext } from "@/contexts/FolderContext";
import type { Task } from "@/types";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const priorityOrder: Record<string, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

// Sort by completion date (newest first), then by priority (urgent first)
function sortByDateThenPriority(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    // First by date (newest first)
    const dateA = new Date(a.updatedAt).getTime();
    const dateB = new Date(b.updatedAt).getTime();
    if (dateB !== dateA) return dateB - dateA;
    
    // Then by priority (urgent first)
    const pa = priorityOrder[a.priority] ?? 99;
    const pb = priorityOrder[b.priority] ?? 99;
    return pa - pb;
  });
}

export default function CompletedPage() {
  const { folders } = useFolderContext();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [noAccess, setNoAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalTask, setModalTask] = useState<Task | null>(null);

  async function fetchTasks() {
    const res = await fetch("/api/tasks?completed=true");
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

  // Group tasks by folder
  const tasksByFolder = new Map<string | null, Task[]>();
  tasks.forEach((t) => {
    const key = t.folderId;
    if (!tasksByFolder.has(key)) tasksByFolder.set(key, []);
    tasksByFolder.get(key)!.push(t);
  });

  // Build folder groups with sorted tasks
  const sortedFolders = [...folders].sort((a, b) => a.order - b.order);
  const folderGroups: { folderId: string | null; name: string; tasks: Task[] }[] = [];
  
  sortedFolders.forEach((f) => {
    const folderTasks = sortByDateThenPriority(tasksByFolder.get(f.id) || []);
    if (folderTasks.length > 0) {
      folderGroups.push({ folderId: f.id, name: f.name, tasks: folderTasks });
    }
  });
  
  const noFolderTasks = sortByDateThenPriority(tasksByFolder.get(null) || []);
  if (noFolderTasks.length > 0) {
    folderGroups.push({ folderId: null, name: "Без папки", tasks: noFolderTasks });
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3">
        <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
        <div className="text-[var(--muted)] text-sm">Загрузка…</div>
      </div>
    );
  }

  if (noAccess) {
    return (
      <div>
        <h1 className="text-xl font-bold mb-6">Выполнено</h1>
        <p className="text-[var(--muted)]">У вас нет доступа к задачам.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Выполненные задачи</h1>
        <span className="px-3 py-1.5 rounded-lg bg-green-500/20 text-green-400 text-sm font-medium">
          ✓ {tasks.length} выполнено
        </span>
      </div>

      {folderGroups.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-[var(--muted)] text-lg">Пока нет выполненных задач</p>
          <p className="text-[var(--muted)] text-sm mt-2">Завершённые задачи появятся здесь</p>
        </div>
      ) : (
        <div className="space-y-6">
          {folderGroups.map(({ folderId, name, tasks: folderTasks }) => (
            <section key={folderId ?? "no-folder"} className="rounded-lg border border-[var(--border)] bg-[var(--card)] overflow-hidden">
              <div className="px-4 py-3 bg-[var(--card-hover)] border-b border-[var(--border)] flex items-center justify-between">
                <h2 className="font-semibold text-[var(--accent)] flex items-center gap-2">
                  <span>📂</span> {name}
                </h2>
                <span className="text-xs px-2 py-1 rounded-full bg-green-500/20 text-green-400">
                  {folderTasks.length} выполнено
                </span>
              </div>
              <div className="p-4 space-y-3">
                {folderTasks.map((task) => (
                  <div key={task.id} className="flex items-start gap-3">
                    <div className="shrink-0 text-xs text-[var(--muted)] pt-3 w-20 text-right">
                      {format(new Date(task.updatedAt), "d MMM", { locale: ru })}
                    </div>
                    <div className="flex-1">
                      <TaskCard
                        task={task}
                        onClick={() => setModalTask(task)}
                        showStatusButtons
                        onStatusChange={changeStatus}
                        onDelete={deleteTask}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {modalTask && (
        <TaskModal
          task={modalTask}
          mode="view"
          onClose={() => setModalTask(null)}
          onSave={fetchTasks}
        />
      )}
    </div>
  );
}
