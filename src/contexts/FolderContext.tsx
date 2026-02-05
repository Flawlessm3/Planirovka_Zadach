"use client";

import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";
import type { Folder } from "@/types";

type FolderContextType = {
  folders: Folder[];
  currentFolderId: string | null;
  setCurrentFolderId: (id: string | null) => void;
  fetchFolders: () => Promise<void>;
  createFolder: (name: string, roleIds?: string[]) => Promise<Folder | null>;
  deleteFolder: (id: string) => Promise<void>;
  renameFolder: (id: string, name: string) => Promise<void>;
  pinFolderForSelf: (id: string, pin: boolean) => Promise<void>;
  pinFolderForAll: (id: string, pin: boolean) => Promise<void>;
};

const FolderContext = createContext<FolderContextType | null>(null);

export function FolderProvider({ children }: { children: ReactNode }) {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);

  const fetchFolders = useCallback(async () => {
    const res = await fetch("/api/folders");
    if (!res.ok) return;
    const data = await res.json();
    setFolders(data.folders || []);
  }, []);

  const createFolder = useCallback(async (name: string, roleIds?: string[]): Promise<Folder | null> => {
    const res = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: String(name).trim(),
        roleIds: Array.isArray(roleIds) ? roleIds : [],
      }),
      credentials: "same-origin",
    });
    let data: { folder?: Folder; error?: string } = {};
    try {
      data = await res.json();
    } catch {
      throw new Error("Ошибка ответа сервера");
    }
    if (!res.ok) {
      throw new Error(data.error || "Не удалось создать папку");
    }
    if (!data.folder || !data.folder.id) {
      throw new Error("Сервер не вернул папку");
    }
    setFolders((prev) => [...prev, data.folder!].sort((a, b) => a.order - b.order));
    return data.folder;
  }, []);

  const deleteFolder = useCallback(async (id: string) => {
    const res = await fetch(`/api/folders/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setFolders((prev) => prev.filter((f) => f.id !== id));
    if (currentFolderId === id) setCurrentFolderId(null);
  }, [currentFolderId]);

  const renameFolder = useCallback(async (id: string, name: string) => {
    const res = await fetch(`/api/folders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data.folder) {
      setFolders((prev) => prev.map((f) => (f.id === id ? { ...f, ...data.folder } : f)));
    }
  }, []);

  const pinFolderForSelf = useCallback(async (id: string, pin: boolean) => {
    const res = await fetch(`/api/folders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinForSelf: pin }),
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data.folder) {
      setFolders((prev) => prev.map((f) => (f.id === id ? { ...f, ...data.folder } : f)));
    }
  }, []);

  const pinFolderForAll = useCallback(async (id: string, pin: boolean) => {
    const res = await fetch(`/api/folders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinnedForAll: pin }),
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data.folder) {
      setFolders((prev) => prev.map((f) => (f.id === id ? { ...f, ...data.folder } : f)));
    }
  }, []);

  useEffect(() => {
    fetchFolders();
  }, [fetchFolders]);

  return (
    <FolderContext.Provider
      value={{
        folders,
        currentFolderId,
        setCurrentFolderId,
        fetchFolders,
        createFolder,
        deleteFolder,
        renameFolder,
        pinFolderForSelf,
        pinFolderForAll,
      }}
    >
      {children}
    </FolderContext.Provider>
  );
}

export function useFolderContext() {
  const ctx = useContext(FolderContext);
  if (!ctx) throw new Error("useFolderContext must be used within FolderProvider");
  return ctx;
}
