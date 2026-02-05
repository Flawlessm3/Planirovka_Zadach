"use client";

import { useState, useRef, useEffect } from "react";
import type { Folder } from "@/types";

type FolderMenuProps = {
  folder: Folder;
  currentUserId: string;
  canEdit: boolean;
  canDelete: boolean;
  canPinForAll: boolean;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onPinForSelf: (id: string, pin: boolean) => void;
  onPinForAll: (id: string, pin: boolean) => void;
};

export default function FolderMenu({
  folder,
  currentUserId,
  canEdit,
  canDelete,
  canPinForAll,
  onRename,
  onDelete,
  onPinForSelf,
  onPinForAll,
}: FolderMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [newName, setNewName] = useState(folder.name);
  const menuRef = useRef<HTMLDivElement>(null);

  const isPinnedForSelf = folder.pinnedByUsers?.includes(currentUserId) ?? false;
  const isPinnedForAll = folder.pinnedForAll ?? false;

  // Закрытие меню при клике вне
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  function handleRename() {
    const trimmed = newName.trim();
    if (trimmed && trimmed !== folder.name) {
      onRename(folder.id, trimmed);
    }
    setRenameModalOpen(false);
    setMenuOpen(false);
  }

  function handleDelete() {
    onDelete(folder.id);
    setDeleteModalOpen(false);
    setMenuOpen(false);
  }

  // Если нет прав ни на что - не показываем меню
  if (!canEdit && !canDelete) {
    return null;
  }

  return (
    <div className="relative" ref={menuRef}>
      {/* Кнопка 3 точки */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen(!menuOpen);
        }}
        className="p-1 rounded hover:bg-[var(--card-hover)] text-[var(--muted)] hover:text-[var(--foreground)] transition"
        title="Меню папки"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <circle cx="12" cy="5" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="12" cy="19" r="2" />
        </svg>
      </button>

      {/* Выпадающее меню */}
      {menuOpen && (
        <div className="absolute top-full right-0 mt-1 w-52 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-xl z-50 py-1 animate-fadeIn">
          {/* Закрепить для себя */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPinForSelf(folder.id, !isPinnedForSelf);
              setMenuOpen(false);
            }}
            className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--card-hover)] flex items-center gap-2"
          >
            {isPinnedForSelf ? (
              <>
                <span className="text-yellow-500">★</span>
                Открепить для себя
              </>
            ) : (
              <>
                <span className="text-[var(--muted)]">☆</span>
                Закрепить для себя
              </>
            )}
          </button>

          {/* Закрепить для всех (только с правами) */}
          {canPinForAll && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPinForAll(folder.id, !isPinnedForAll);
                setMenuOpen(false);
              }}
              className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--card-hover)] flex items-center gap-2"
            >
              {isPinnedForAll ? (
                <>
                  <span className="text-blue-500">★</span>
                  Открепить для всех
                </>
              ) : (
                <>
                  <span className="text-[var(--muted)]">☆</span>
                  Закрепить для всех
                </>
              )}
            </button>
          )}

          <div className="border-t border-[var(--border)] my-1" />

          {/* Переименовать */}
          {canEdit && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setNewName(folder.name);
                setRenameModalOpen(true);
                setMenuOpen(false);
              }}
              className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--card-hover)] flex items-center gap-2"
            >
              <span>✏️</span>
              Переименовать
            </button>
          )}

          {/* Удалить */}
          {canDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDeleteModalOpen(true);
                setMenuOpen(false);
              }}
              className="w-full px-4 py-2 text-left text-sm hover:bg-red-500/10 text-red-400 flex items-center gap-2"
            >
              <span>🗑️</span>
              Удалить папку
            </button>
          )}
        </div>
      )}

      {/* Модальное окно переименования */}
      {renameModalOpen && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100]"
          onClick={() => setRenameModalOpen(false)}
        >
          <div
            className="bg-[var(--card)] rounded-xl p-6 w-full max-w-sm border border-[var(--border)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold mb-4">Переименовать папку</h3>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Новое название..."
              className="w-full px-4 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] mb-4"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") handleRename();
                if (e.key === "Escape") setRenameModalOpen(false);
              }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-[var(--card-hover)] text-[var(--foreground)] hover:bg-[var(--border)] transition"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleRename}
                className="px-4 py-2 rounded-lg bg-[var(--accent)] text-black font-semibold hover:bg-[var(--accent-dim)] transition"
              >
                Сохранить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Модальное окно подтверждения удаления */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100]"
          onClick={() => setDeleteModalOpen(false)}
        >
          <div
            className="bg-[var(--card)] rounded-xl p-6 w-full max-w-sm border border-[var(--border)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold mb-2 text-red-400">Удалить папку?</h3>
            <p className="text-[var(--muted)] mb-4">
              Вы уверены? Все данные внутри папки <strong className="text-[var(--foreground)]">&quot;{folder.name}&quot;</strong> будут безвозвратно удалены.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-[var(--card-hover)] text-[var(--foreground)] hover:bg-[var(--border)] transition"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="px-4 py-2 rounded-lg bg-red-500 text-white font-semibold hover:bg-red-600 transition"
              >
                Удалить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
