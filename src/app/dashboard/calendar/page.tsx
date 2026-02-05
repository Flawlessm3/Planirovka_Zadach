"use client";

import { useCallback, useEffect, useState } from "react";
import TaskModal from "@/components/TaskModal";
import { useFolderContext } from "@/contexts/FolderContext";
import type { Task } from "@/types";
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addMonths,
  subMonths,
  isSameMonth,
  isSameDay,
  addDays,
  isToday,
} from "date-fns";
import { ru } from "date-fns/locale";

const priorityDots: Record<string, string> = {
  urgent: "bg-rose-500",
  high: "bg-amber-500",
  medium: "bg-cyan-500",
  low: "bg-zinc-500",
};

const priorityBg: Record<string, string> = {
  urgent: "bg-rose-500/20 text-rose-400 border-rose-500/30",
  high: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  medium: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  low: "bg-zinc-500/20 text-zinc-400 border-zinc-500/30",
};

const priorityOrder: Record<string, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

function sortTasksByPriority(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const pa = priorityOrder[a.priority] ?? 99;
    const pb = priorityOrder[b.priority] ?? 99;
    return pa - pb;
  });
}

export default function CalendarPage() {
  const { currentFolderId } = useFolderContext();
  const [current, setCurrent] = useState(new Date());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [noAccess, setNoAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalTask, setModalTask] = useState<Task | null>(null);

  const fetchTasks = useCallback(async () => {
    const start = startOfMonth(current);
    const end = endOfMonth(current);
    let url = `/api/tasks?from=${start.toISOString()}&to=${end.toISOString()}`;
    if (currentFolderId) url += `&folderId=${currentFolderId}`;
    const res = await fetch(url);
    if (!res.ok) return;
    const data = await res.json();
    setTasks(data.tasks || []);
    setNoAccess(!!data.noAccess);
  }, [current, currentFolderId]);

  useEffect(() => {
    fetchTasks().finally(() => setLoading(false));
  }, [fetchTasks]);

  const monthStart = startOfMonth(current);
  const monthEnd = endOfMonth(current);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const days: Date[] = [];
  let d = calStart;
  while (d <= calEnd) {
    days.push(d);
    d = addDays(d, 1);
  }

  function tasksForDay(day: Date) {
    return sortTasksByPriority(tasks.filter((t) => t.deadline && isSameDay(new Date(t.deadline), day)));
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3">
        <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
        <div className="text-[var(--muted)] text-sm">Загрузка календаря…</div>
      </div>
    );
  }

  if (noAccess) {
    return (
      <div>
        <h1 className="text-xl font-bold mb-6">Календарь</h1>
        <p className="text-[var(--muted)]">У вас нет доступа к задачам.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-xl font-bold">Календарь дедлайнов</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrent(subMonths(current, 1))}
            className="w-10 h-10 rounded-lg border border-[var(--border)] hover:bg-[var(--card-hover)] flex items-center justify-center text-lg transition"
          >
            ←
          </button>
          <span className="px-4 py-2 font-semibold min-w-[180px] text-center bg-[var(--card)] rounded-lg border border-[var(--border)]">
            {format(current, "LLLL yyyy", { locale: ru })}
          </span>
          <button
            type="button"
            onClick={() => setCurrent(addMonths(current, 1))}
            className="w-10 h-10 rounded-lg border border-[var(--border)] hover:bg-[var(--card-hover)] flex items-center justify-center text-lg transition"
          >
            →
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 mb-4 text-xs">
        <span className="text-[var(--muted)]">Приоритет:</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-rose-500"></span> Срочно</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-amber-500"></span> Высокий</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-cyan-500"></span> Средний</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-zinc-500"></span> Низкий</span>
      </div>

      <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] overflow-hidden shadow-sm">
        <div className="grid grid-cols-7 text-sm font-semibold text-[var(--muted)] bg-[var(--card-hover)]">
          {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((w) => (
            <div key={w} className="p-3 text-center border-b border-[var(--border)]">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const dayTasks = tasksForDay(day);
            const isCurrentMonth = isSameMonth(day, current);
            const today = isToday(day);
            return (
              <div
                key={day.toISOString()}
                className={`min-h-[110px] p-2 border-b border-r border-[var(--border)] transition ${
                  !isCurrentMonth ? "bg-[var(--background)]/50" : "hover:bg-[var(--card-hover)]/50"
                } ${today ? "ring-2 ring-inset ring-[var(--accent)]" : ""}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`text-sm font-medium ${
                      today ? "w-7 h-7 rounded-full bg-[var(--accent)] text-black flex items-center justify-center" :
                      isCurrentMonth ? "text-[var(--foreground)]" : "text-[var(--muted)]"
                    }`}
                  >
                    {format(day, "d")}
                  </span>
                  {/* Priority dots summary */}
                  {dayTasks.length > 0 && (
                    <div className="flex gap-0.5">
                      {dayTasks.slice(0, 4).map((t) => (
                        <span key={t.id} className={`w-2 h-2 rounded-full ${priorityDots[t.priority] || priorityDots.medium}`}></span>
                      ))}
                      {dayTasks.length > 4 && <span className="text-xs text-[var(--muted)]">+</span>}
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  {dayTasks.slice(0, 3).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setModalTask(t)}
                      className={`block w-full text-left text-xs px-2 py-1 rounded border truncate hover:opacity-80 transition ${priorityBg[t.priority] || priorityBg.medium}`}
                    >
                      <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1 ${priorityDots[t.priority]}`}></span>
                      {t.title}
                    </button>
                  ))}
                  {dayTasks.length > 3 && (
                    <span className="text-xs text-[var(--muted)] pl-2">
                      ещё {dayTasks.length - 3}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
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
