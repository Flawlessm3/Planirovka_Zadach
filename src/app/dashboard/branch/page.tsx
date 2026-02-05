"use client";

import { useEffect, useState } from "react";
import TaskModal from "@/components/TaskModal";
import { useFolderContext } from "@/contexts/FolderContext";
import { usePermissions } from "@/contexts/PermissionsContext";
import { buildTaskTree, type TaskTreeNode } from "@/lib/tree";
import { PRIORITY_LABELS } from "@/types";
import type { Task } from "@/types";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const priorityColors: Record<string, string> = {
  low: "bg-zinc-500/20 text-zinc-400",
  medium: "bg-cyan-500/20 text-cyan-400",
  high: "bg-amber-500/20 text-amber-400",
  urgent: "bg-rose-500/20 text-rose-400",
};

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

function TreeRow({
  node,
  depth,
  onOpen,
  onStatusChange,
  onDelete,
  collapsedIds,
  onToggleCollapse,
}: {
  node: TaskTreeNode;
  depth: number;
  onOpen: (task: Task) => void;
  onStatusChange: (taskId: string, status: Task["status"]) => void;
  onDelete: (taskId: string) => void;
  collapsedIds: Set<string>;
  onToggleCollapse: (id: string) => void;
}) {
  const hasChildren = node.children.length > 0;
  const collapsed = collapsedIds.has(node.id);
  const canMoveToInProgress = node.status === "todo" || node.status === "done";
  const canMoveToDone = node.status === "todo" || node.status === "in_progress";
  const isDone = node.status === "done";
  const priorityClass = priorityColors[node.priority] || priorityColors.medium;

  return (
    <div className="select-none animate-fadeIn">
      <div
        style={{ paddingLeft: depth * 20 }}
        className="flex items-start gap-1 py-1.5 group border-l-2 border-transparent hover:border-[var(--accent)]/50 hover:bg-[var(--card-hover)]/50 pl-2 ml-1 rounded-r transition-all duration-150"
      >
        <button
          type="button"
          onClick={() => onToggleCollapse(node.id)}
          className="w-5 h-6 flex items-center justify-center shrink-0 text-[var(--muted)] hover:text-[var(--foreground)] transition-transform duration-200"
          style={{ transform: hasChildren && !collapsed ? "rotate(0deg)" : "rotate(-90deg)" }}
        >
          {hasChildren ? "▼" : "·"}
        </button>
        <button
          type="button"
          onClick={() => onOpen(node)}
          className="flex-1 min-w-0 text-left"
        >
          <span className={`font-medium ${isDone ? "text-[var(--muted)] line-through" : "text-[var(--foreground)]"}`}>{node.title}</span>
          {node.deadline && (
            <span className="ml-2 text-xs text-[var(--muted)]">
              {format(new Date(node.deadline), "d MMM", { locale: ru })}
            </span>
          )}
          <span className={`ml-2 text-xs px-1.5 py-0.5 rounded ${priorityClass}`}>
            {PRIORITY_LABELS[node.priority] || node.priority}
          </span>
        </button>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition shrink-0">
          {canMoveToInProgress && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onStatusChange(node.id, "in_progress"); }}
              className="text-xs px-2 py-1 rounded bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 font-medium"
            >
              {isDone ? "↩ Вернуть" : "▶ В работу"}
            </button>
          )}
          {canMoveToDone && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onStatusChange(node.id, "done"); }}
              className="text-xs px-2 py-1 rounded bg-green-500/20 text-green-400 hover:bg-green-500/30 font-medium"
            >
              ✓ Закрыть
            </button>
          )}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); if (confirm("Удалить задачу?")) onDelete(node.id); }}
            className="text-xs px-2 py-1 rounded bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 font-medium"
          >
            🗑
          </button>
        </div>
      </div>
      {hasChildren && !collapsed && (
        <div className="border-l border-[var(--border)] ml-3 animate-fadeIn">
          {node.children.map((child) => (
            <TreeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              onOpen={onOpen}
              onStatusChange={onStatusChange}
              onDelete={onDelete}
              collapsedIds={collapsedIds}
              onToggleCollapse={onToggleCollapse}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function BranchPage() {
  const { folders, currentFolderId } = useFolderContext();
  const { can } = usePermissions();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [noAccess, setNoAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalTask, setModalTask] = useState<Task | null | "create">(null);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());

  async function fetchTasks() {
    const res = await fetch("/api/tasks?tree=true");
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
    setLoading(true);
    fetchTasks().finally(() => setLoading(false));
  }, []);

  function toggleCollapse(id: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const tasksByFolder = new Map<string | null, Task[]>();
  tasks.forEach((t) => {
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
        <div className="text-[var(--muted)] text-sm">Загрузка ветки…</div>
      </div>
    );
  }

  if (noAccess) {
    return (
      <div>
        <h1 className="text-xl font-bold mb-6">Ветка задач</h1>
        <p className="text-[var(--muted)]">У вас нет доступа к задачам.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Ветка задач</h1>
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
      {folderGroups.length === 0 ? (
        <p className="text-[var(--muted)]">Нет задач. Создайте задачу на доске или здесь.</p>
      ) : (
        <div className="space-y-6">
          {folderGroups.map(({ folderId, name, tasks }) => {
            const tree = buildTaskTree(tasks);
            return (
              <div key={folderId ?? "no-folder"} className="rounded-xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--card-hover)]">
                  <h2 className="font-semibold text-[var(--accent)]">{name}</h2>
                </div>
                <div className="p-4">
                  {tree.length === 0 ? (
                    <p className="text-[var(--muted)] text-sm">Нет корневых задач</p>
                  ) : (
                    tree.map((node) => (
                      <TreeRow
                        key={node.id}
                        node={node}
                        depth={0}
                        onOpen={(task) => setModalTask(task)}
                        onStatusChange={changeStatus}
                        onDelete={deleteTask}
                        collapsedIds={collapsedIds}
                        onToggleCollapse={toggleCollapse}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {modalTask !== null && (
        <TaskModal
          task={modalTask === "create" ? null : modalTask}
          mode={modalTask === "create" ? "create" : "view"}
          onClose={() => setModalTask(null)}
          onSave={fetchTasks}
          defaultFolderId={currentFolderId ?? undefined}
          defaultParentId={undefined}
        />
      )}
    </div>
  );
}
