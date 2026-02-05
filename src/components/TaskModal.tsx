"use client";

import { useState, useRef, useEffect } from "react";
import { PRIORITY_LABELS, STATUS_LABELS } from "@/types";
import type { Task, TaskAttachment, User } from "@/types";
import { useFolderContext } from "@/contexts/FolderContext";

type TaskModalProps = {
  task: Task | null;
  onClose: () => void;
  onSave: () => void;
  mode: "create" | "edit" | "view";
  defaultFolderId?: string | null;
  defaultParentId?: string | null;
};

export default function TaskModal({
  task,
  onClose,
  onSave,
  mode,
  defaultFolderId,
  defaultParentId,
}: TaskModalProps) {
  const { folders } = useFolderContext();
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [priority, setPriority] = useState(task?.priority ?? "medium");
  const [status, setStatus] = useState(task?.status ?? "todo");
  const [deadline, setDeadline] = useState(
    task?.deadline ? task.deadline.slice(0, 10) : ""
  );
  const [folderId, setFolderId] = useState<string | null>(task?.folderId ?? defaultFolderId ?? null);
  const [parentId, setParentId] = useState<string | null>(task?.parentId ?? defaultParentId ?? null);
  const [assignedToId, setAssignedToId] = useState<string | null>(task?.assignedTo?.id ?? null);
  const [rootTasks, setRootTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [responseText, setResponseText] = useState("");
  const [responseFile, setResponseFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [submittingResponse, setSubmittingResponse] = useState(false);
  const [editing, setEditing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Check if task already has a response (first attachment)
  const existingResponse = task?.attachments?.[0] || null;
  const hasResponse = !!existingResponse;
  const isDone = task?.status === "done";
  
  // Режим редактирования: только при создании или после нажатия "Редактировать"
  const isEdit = mode === "create" || (!!task && editing);

  useEffect(() => {
    setEditing(false);
  }, [task?.id]);

  useEffect(() => {
    const fid = folderId || "";
    const url = fid ? `/api/tasks?folderId=${fid}&parentId=null` : "/api/tasks?parentId=null";
    fetch(url)
      .then((r) => r.json())
      .then((d) => setRootTasks(d.tasks || []))
      .catch(() => setRootTasks([]));
  }, [folderId]);

  useEffect(() => {
    fetch("/api/users")
      .then((r) => r.json())
      .then((d) => setUsers(d.users || []))
      .catch(() => setUsers([]));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      if (mode === "create") {
        const res = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || null,
            priority,
            deadline: deadline || null,
            folderId: folderId || null,
            parentId: parentId || null,
            assignedToId: assignedToId || null,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || "Ошибка создания задачи");
      } else if (task) {
        const res = await fetch(`/api/tasks/${task.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || null,
            priority,
            status,
            deadline: deadline || null,
            folderId: folderId || null,
            parentId: parentId || null,
            assignedToId: assignedToId || null,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || "Ошибка сохранения");
      }
      onSave();
      onClose();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  }

  function handleFileSelect(files: FileList | null) {
    if (files?.length) {
      setResponseFile(files[0]);
    }
  }

  async function submitResponse() {
    if (!task) return;
    if (!responseText.trim() && !responseFile) {
      alert("Добавьте текст ответа или файл");
      return;
    }
    
    setSubmittingResponse(true);
    try {
      // If there's a file, upload it first
      if (responseFile) {
        const form = new FormData();
        form.append("file", responseFile);
        const type = responseFile.type.startsWith("image/")
          ? "image"
          : responseFile.type.startsWith("video/")
          ? "video"
          : "file";
        form.append("type", type);
        // Add text to the file upload if provided
        if (responseText.trim()) {
          form.append("description", responseText.trim());
        }
        const uploadRes = await fetch(`/api/tasks/${task.id}/upload`, {
          method: "POST",
          body: form,
        });
        if (!uploadRes.ok) throw new Error((await uploadRes.json()).error || "Ошибка загрузки файла");
      } else {
        // Text-only response
        const res = await fetch(`/api/tasks/${task.id}/attachments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "text", content: responseText.trim() }),
        });
        if (!res.ok) throw new Error("Ошибка добавления ответа");
      }
      
      // Mark task as done
      const statusRes = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "done" }),
      });
      if (!statusRes.ok) throw new Error("Ошибка закрытия задачи");
      
      setResponseText("");
      setResponseFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onSave();
      onClose();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Ошибка отправки ответа");
    } finally {
      setSubmittingResponse(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-xl animate-fadeInScale"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-[var(--border)] flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold truncate">
            {mode === "create" ? "Новая задача" : (isEdit ? "Редактирование" : task?.title)}
          </h2>
          <div className="flex items-center gap-2 shrink-0">
            {task && !isEdit && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-black text-sm font-medium hover:bg-[var(--accent-dim)] transition"
              >
                Редактировать
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-[var(--muted)] hover:text-[var(--foreground)] p-1"
            >
              ✕
            </button>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm text-[var(--muted)] mb-1">Название</label>
            {isEdit ? (
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            ) : (
              <p className="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] min-h-[42px]">{task?.title || title || "—"}</p>
            )}
          </div>
          <div>
            <label className="block text-sm text-[var(--muted)] mb-1">Описание</label>
            {isEdit ? (
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] resize-none"
              />
            ) : (
              <p className="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] min-h-[60px] whitespace-pre-wrap">{task?.description || description || "—"}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-[var(--muted)] mb-1">Важность</label>
              {isEdit ? (
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                >
                  {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              ) : (
                <p className="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] min-h-[42px]">{PRIORITY_LABELS[task?.priority ?? priority] || "—"}</p>
              )}
            </div>
            {task && (
              <div>
                <label className="block text-sm text-[var(--muted)] mb-1">Статус</label>
                {isEdit ? (
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as Task["status"])}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  >
                    {Object.entries(STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                ) : (
                  <p className="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] min-h-[42px]">{STATUS_LABELS[task?.status ?? status] || "—"}</p>
                )}
              </div>
            )}
          </div>
          <div>
            <label className="block text-sm text-[var(--muted)] mb-1">Дедлайн</label>
            {isEdit ? (
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            ) : (
              <p className="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] min-h-[42px]">
                {task?.deadline ? new Date(task.deadline).toLocaleDateString("ru-RU") : (deadline || "—")}
              </p>
            )}
          </div>
          {isEdit && (
            <>
              <div>
                <label className="block text-sm text-[var(--muted)] mb-1">Для кого</label>
                <select
                  value={assignedToId ?? ""}
                  onChange={(e) => setAssignedToId(e.target.value || null)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                >
                  <option value="">Не назначено</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name || u.email}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[var(--muted)] mb-1">Папка</label>
                  <select
                    value={folderId ?? ""}
                    onChange={(e) => { setFolderId(e.target.value || null); setParentId(null); }}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  >
                    <option value="">Без папки</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-[var(--muted)] mb-1">Родительская задача</label>
                  <select
                    value={parentId ?? ""}
                    onChange={(e) => setParentId(e.target.value || null)}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  >
                    <option value="">Корневая задача</option>
                    {rootTasks.filter((t) => !task || t.id !== task.id).map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}
          {task && (
            <>
              <div className="text-sm text-[var(--muted)] space-y-1">
                <p>Создал: <span className="text-[var(--foreground)]">{task.createdBy.name || task.createdBy.email}</span></p>
                {task.assignedTo && (
                  <p>Для: <span className="text-blue-400">{task.assignedTo.name || task.assignedTo.email}</span></p>
                )}
                {task.completedBy && (
                  <p>Выполнил: <span className="text-green-400">{task.completedBy.name || task.completedBy.email}</span></p>
                )}
              </div>
              
              <div className="border-t border-[var(--border)] pt-4">
                {hasResponse ? (
                  // Show existing response
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-green-400">✓ Ответ</span>
                      {task.completedBy && (
                        <span className="text-xs text-[var(--muted)]">
                          от {task.completedBy.name || task.completedBy.email}
                        </span>
                      )}
                    </div>
                    <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-4">
                      <ResponseBlock attachment={existingResponse} />
                    </div>
                    <button
                      type="button"
                      onClick={onClose}
                      className="w-full py-2.5 rounded-lg border border-[var(--border)] font-medium hover:bg-[var(--card-hover)] transition"
                    >
                      Закрыть
                    </button>
                  </div>
                ) : isDone ? (
                  // Task is done but no response attached
                  <div className="space-y-3">
                    <p className="text-sm text-[var(--muted)]">Задача выполнена без ответа</p>
                    <button
                      type="button"
                      onClick={onClose}
                      className="w-full py-2.5 rounded-lg border border-[var(--border)] font-medium hover:bg-[var(--card-hover)] transition"
                    >
                      Закрыть
                    </button>
                  </div>
                ) : (
                  // Form to submit response
                  <div className="space-y-3">
                    <p className="text-sm font-medium">Отправить ответ</p>
                    <p className="text-xs text-[var(--muted)]">
                      После отправки ответа задача будет автоматически закрыта
                    </p>
                    <textarea
                      placeholder="Напишите ответ или комментарий..."
                      value={responseText}
                      onChange={(e) => setResponseText(e.target.value)}
                      rows={3}
                      className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] resize-none"
                    />
                    
                    <div className="flex items-center gap-3">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,video/*,.pdf,.doc,.docx,.txt,.zip,.rar"
                        onChange={(e) => handleFileSelect(e.target.files)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-2 rounded-lg border border-[var(--border)] text-sm hover:bg-[var(--card-hover)] transition"
                      >
                        📎 Прикрепить файл
                      </button>
                      {responseFile && (
                        <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
                          <span className="truncate max-w-[150px]">{responseFile.name}</span>
                          <button
                            type="button"
                            onClick={() => { setResponseFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                            className="text-[var(--danger)] hover:text-red-400"
                          >
                            ✕
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={submitResponse}
                        disabled={submittingResponse || (!responseText.trim() && !responseFile)}
                        className="flex-1 py-2.5 rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                      >
                        {submittingResponse ? "Отправка…" : "Отправить ответ и закрыть"}
                      </button>
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2.5 rounded-lg border border-[var(--border)] font-medium hover:bg-[var(--card-hover)] transition"
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
          {isEdit && (
            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[var(--accent)] text-black font-semibold hover:bg-[var(--accent-dim)] disabled:opacity-50"
              >
                {saving ? "Сохранение…" : mode === "create" ? "Создать задачу" : "Сохранить"}
              </button>
              <button
                type="button"
                onClick={() => mode === "create" ? onClose() : setEditing(false)}
                className="px-4 py-2 rounded-lg border border-[var(--border)] font-medium hover:bg-[var(--card-hover)]"
              >
                {mode === "create" ? "Отмена" : "Отмена"}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

function ResponseBlock({ attachment }: { attachment: TaskAttachment }) {
  return (
    <div className="space-y-3">
      {/* Who answered */}
      {attachment.user && (
        <p className="text-xs text-[var(--muted)]">
          Ответил: <span className="text-[var(--foreground)]">{attachment.user.name || attachment.user.email}</span>
        </p>
      )}

      {/* Description text (for file attachments) */}
      {attachment.description && (
        <p className="text-sm text-[var(--foreground)] whitespace-pre-wrap">{attachment.description}</p>
      )}

      {/* Text content */}
      {attachment.type === "text" && (
        <p className="text-sm text-[var(--foreground)] whitespace-pre-wrap">{attachment.content}</p>
      )}
      
      {/* Image - eslint-disable: base64 data URLs not supported by next/image */}
      {attachment.type === "image" && attachment.content.startsWith("data:") && (
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={attachment.content}
            alt={attachment.filename || "Изображение"}
            className="max-h-64 rounded-lg object-contain"
          />
          {attachment.filename && (
            <p className="text-xs text-[var(--muted)]">{attachment.filename}</p>
          )}
        </div>
      )}
      
      {/* Video */}
      {attachment.type === "video" && attachment.content.startsWith("data:") && (
        <div className="space-y-2">
          <video
            src={attachment.content}
            controls
            className="max-h-64 rounded-lg w-full"
          />
          {attachment.filename && (
            <p className="text-xs text-[var(--muted)]">{attachment.filename}</p>
          )}
        </div>
      )}
      
      {/* File download */}
      {attachment.type === "file" && (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--background)]">
          <span className="text-2xl">📄</span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{attachment.filename || "Файл"}</p>
            <a
              href={attachment.content.startsWith("data:") ? attachment.content : "#"}
              download={attachment.filename}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-[var(--accent)] hover:underline"
            >
              Скачать
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
