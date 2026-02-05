"use client";

import { PRIORITY_LABELS } from "@/types";
import type { Task } from "@/types";
import { usePermissions } from "@/contexts/PermissionsContext";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

const priorityColors: Record<string, string> = {
  low: "bg-zinc-500/20 text-zinc-400",
  medium: "bg-cyan-500/20 text-cyan-400",
  high: "bg-amber-500/20 text-amber-400",
  urgent: "bg-rose-500/20 text-rose-400",
};

const priorityBorder: Record<string, string> = {
  low: "border-l-zinc-500",
  medium: "border-l-cyan-500",
  high: "border-l-amber-500",
  urgent: "border-l-rose-500",
};

type TaskCardProps = {
  task: Task;
  onClick: () => void;
  showStatusButtons?: boolean;
  onStatusChange?: (taskId: string, status: Task["status"]) => void;
  onDelete?: (taskId: string) => void;
};

export default function TaskCard({
  task,
  onClick,
  showStatusButtons = false,
  onStatusChange,
  onDelete,
}: TaskCardProps) {
  const { can } = usePermissions();
  const priorityClass = priorityColors[task.priority] || priorityColors.medium;
  const borderClass = priorityBorder[task.priority] || priorityBorder.medium;
  const canMoveToInProgress = (task.status === "todo" || task.status === "done") && (can("task:status") || can("task:edit"));
  const canMoveToDone = (task.status === "todo" || task.status === "in_progress") && (can("task:status") || can("task:edit"));
  const isDone = task.status === "done";
  const canDelete = can("task:delete");

  function handleAction(e: React.MouseEvent, newStatus: Task["status"]) {
    e.stopPropagation();
    onStatusChange?.(task.id, newStatus);
  }

  function handleDelete(e: React.MouseEvent) {
    e.stopPropagation();
    if (confirm("Удалить задачу?")) {
      onDelete?.(task.id);
    }
  }

  return (
    <div className={`rounded-lg border border-[var(--border)] border-l-4 ${borderClass} bg-[var(--card)] p-3 hover:bg-[var(--card-hover)] transition-all duration-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 animate-fadeInUp`}>
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left"
      >
        <div className="flex items-start justify-between gap-2">
          <span className={`font-medium line-clamp-2 ${isDone ? "text-[var(--muted)] line-through" : "text-[var(--foreground)]"}`}>
            {task.title}
          </span>
          <span
            className={`shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${priorityClass}`}
          >
            {PRIORITY_LABELS[task.priority] || task.priority}
          </span>
        </div>
        {task.deadline && (
          <p className="mt-2 text-xs text-[var(--muted)] flex items-center gap-1">
            <span>📅</span> {format(new Date(task.deadline), "d MMM yyyy", { locale: ru })}
          </p>
        )}
        {task.attachments.length > 0 && (
          <p className="mt-1 text-xs text-[var(--muted)] flex items-center gap-1">
            <span>📎</span> {task.attachments.length} вложений
          </p>
        )}
        <p className="mt-1 text-xs text-[var(--muted)] flex items-center gap-1">
          <span>👤</span> {task.createdBy.name || task.createdBy.email}
        </p>
        {task.assignedTo && (
          <p className="mt-1 text-xs text-blue-400 flex items-center gap-1">
            <span>→</span> Для: {task.assignedTo.name || task.assignedTo.email}
          </p>
        )}
      </button>
      {showStatusButtons && (
        <div className="mt-3 pt-3 border-t border-[var(--border)] flex flex-wrap gap-2">
          {onStatusChange && canMoveToInProgress && (
            <button
              type="button"
              onClick={(e) => handleAction(e, "in_progress")}
              className="text-xs px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-400 hover:bg-amber-500/40 font-medium transition"
            >
              {isDone ? "↩ Вернуть" : "▶ В работу"}
            </button>
          )}
          {onStatusChange && canMoveToDone && (
            <button
              type="button"
              onClick={(e) => handleAction(e, "done")}
              className="text-xs px-3 py-1.5 rounded-lg bg-green-500/20 text-green-400 hover:bg-green-500/40 font-medium transition"
            >
              ✓ Закрыть
            </button>
          )}
          {onDelete && canDelete && (
            <button
              type="button"
              onClick={handleDelete}
              className="text-xs px-2 py-1.5 rounded-lg bg-rose-500/20 text-rose-400 hover:bg-rose-500/40 transition ml-auto"
              title="Удалить"
            >
              🗑
            </button>
          )}
        </div>
      )}
    </div>
  );
}
