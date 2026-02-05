/**
 * Действия и области видимости для модульной системы прав Flawlessme.
 * Расширяемо: можно добавлять task:comment, attachment:delete и т.д.
 */
export const PERMISSION_ACTIONS = {
  ROLE_MANAGE: "role:manage",
  FOLDER_VIEW: "folder:view",
  FOLDER_CREATE: "folder:create",
  FOLDER_EDIT: "folder:edit",
  FOLDER_DELETE: "folder:delete",
  TASK_VIEW: "task:view",
  TASK_CREATE: "task:create",
  TASK_EDIT: "task:edit",
  TASK_DELETE: "task:delete",
  TASK_STATUS: "task:status",
  TASK_ATTACHMENT: "task:attachment",
} as const;

export type PermissionAction = (typeof PERMISSION_ACTIONS)[keyof typeof PERMISSION_ACTIONS];

export const PERMISSION_SCOPES = ["own", "all"] as const;
export type PermissionScope = (typeof PERMISSION_SCOPES)[number];

export const ROLE_OWNER_NAME = "Owner";

export const PERMISSION_LABELS: Record<string, string> = {
  "role:manage": "Управление ролями",
  "folder:view": "Просмотр папок",
  "folder:create": "Создание папок",
  "folder:edit": "Редактирование папок",
  "folder:delete": "Удаление папок",
  "task:view": "Просмотр задач",
  "task:create": "Создание задач",
  "task:edit": "Редактирование задач",
  "task:delete": "Удаление задач",
  "task:status": "Изменение статуса задач",
  "task:attachment": "Вложения и комментарии",
};

export const SCOPE_LABELS: Record<PermissionScope, string> = {
  own: "Только свои",
  all: "Все",
};
