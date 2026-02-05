export type User = {
  id: string;
  email: string;
  name: string | null;
};

export type Folder = {
  id: string;
  name: string;
  order: number;
  pinnedForAll: boolean;
  pinnedByUsers: string[];
  createdAt: string;
  updatedAt: string;
};

export type TaskAttachment = {
  id: string;
  type: "text" | "file" | "image" | "video";
  content: string;
  description: string | null;
  filename: string | null;
  mimeType: string | null;
  createdAt: string;
  user?: User;
};

export type Task = {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  status: "todo" | "in_progress" | "done";
  deadline: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
  folderId: string | null;
  folder?: Folder | null;
  parentId: string | null;
  parent?: { id: string; title: string } | null;
  children?: Task[];
  createdBy: User;
  completedBy: User | null;
  assignedTo: User | null;
  attachments: TaskAttachment[];
};

export const PRIORITY_LABELS: Record<string, string> = {
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
  urgent: "Срочный",
};

export const STATUS_LABELS: Record<string, string> = {
  todo: "К выполнению",
  in_progress: "В работе",
  done: "Выполнено",
};
