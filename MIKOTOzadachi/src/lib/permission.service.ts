import { prisma } from "@/lib/db";
import { ROLE_OWNER_NAME } from "@/lib/permissions";
import type { PermissionAction, PermissionScope } from "@/lib/permissions";

export type CanOptions = {
  scope?: PermissionScope;
  resourceType?: "task" | "folder";
  resourceId?: string;
  taskCreatedById?: string;
  folderId?: string;
};

/**
 * Проверяет, может ли пользователь выполнить действие.
 * @param userId — id пользователя
 * @param action — действие (task:create, folder:view, role:manage и т.д.)
 * @param options — scope (own/all), resourceId, taskCreatedById (для own), folderId (для доступа к папке)
 */
export async function can(
  userId: string,
  action: PermissionAction | string,
  options: CanOptions = {}
): Promise<boolean> {
  const { scope = "own", resourceType, resourceId, taskCreatedById, folderId } = options;

  const userWithRoles = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: {
        include: {
          permissions: true,
        },
      },
    },
  });
  if (!userWithRoles) return false;

  const isOwner = userWithRoles.roles.some((r) => r.name === ROLE_OWNER_NAME);
  if (isOwner) return true;

  const allPermissions = userWithRoles.roles.flatMap((r) => r.permissions);
  const hasAction = (a: string, s: string) =>
    allPermissions.some((p) => p.action === a && (s === "all" ? p.scope === "all" : true));

  switch (action) {
    case "role:manage":
      return isOwner;

    case "folder:view":
    case "folder:create":
    case "folder:edit":
    case "folder:delete": {
      if (action === "folder:create") {
        return hasAction("folder:create", "own") || hasAction("folder:create", "all");
      }
      if (!folderId && !resourceId) {
        return hasAction("folder:view", "all") || hasAction("folder:view", "own");
      }
      const fid = folderId ?? (resourceType === "folder" ? resourceId : undefined);
      if (!fid) return hasAction("folder:view", "all");
      const folder = await prisma.folder.findUnique({
        where: { id: fid },
        include: { roles: true },
      });
      if (!folder) return false;
      // Папка без привязанных ролей — только Owner
      if (folder.roles.length === 0) return isOwner;
      const userRoleIds = userWithRoles.roles.map((r) => r.id);
      const folderAllowed = folder.roles.some((r) => userRoleIds.includes(r.id));
      if (!folderAllowed) return false;
      if (action === "folder:view") return true;
      if (action === "folder:edit") return hasAction("folder:edit", "own") || hasAction("folder:edit", "all");
      if (action === "folder:delete") return hasAction("folder:delete", "own") || hasAction("folder:delete", "all");
      return false;
    }

    case "task:view":
    case "task:create":
    case "task:edit":
    case "task:delete":
    case "task:status":
    case "task:attachment": {
      if (action === "task:create") {
        if (!folderId) return hasAction("task:create", "own") || hasAction("task:create", "all");
        const canAccessFolder = await can(userId, "folder:view", { folderId });
        if (!canAccessFolder) return false;
        return hasAction("task:create", "own") || hasAction("task:create", "all");
      }
      const effectiveScope = taskCreatedById && taskCreatedById !== userId ? "all" : scope;
      const hasPerm = hasAction(action, "all") || (effectiveScope === "own" && hasAction(action, "own"));
      if (!hasPerm) return false;
      if (resourceType === "task" && resourceId) {
        const task = await prisma.task.findUnique({
          where: { id: resourceId },
          select: { folderId: true, createdById: true },
        });
        if (!task) return false;
        if (task.folderId) {
          const folderAccess = await can(userId, "folder:view", { folderId: task.folderId });
          if (!folderAccess) return false;
        }
        if (action === "task:edit" || action === "task:delete") {
          const needAll = task.createdById !== userId;
          if (needAll && !hasAction(action, "all")) return false;
        }
      }
      return true;
    }

    default:
      return false;
  }
}

/** Роли пользователя (id, name, permissions) */
export async function getRolesForUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: {
        include: { permissions: true },
      },
    },
  });
  return user?.roles ?? [];
}

/** Папки, к которым у роли есть доступ (через FolderToRole) */
export async function getFoldersForRole(roleId: string) {
  return prisma.folder.findMany({
    where: { roles: { some: { id: roleId } } },
    orderBy: { order: "asc" },
  });
}

/** ID папок, которые пользователь может видеть (по своим ролям) */
export async function getAccessibleFolderIds(userId: string): Promise<string[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { roles: true },
  });
  if (!user) return [];
  const isOwner = user.roles.some((r) => r.name === ROLE_OWNER_NAME);
  if (isOwner) {
    const all = await prisma.folder.findMany({ select: { id: true } });
    return all.map((f) => f.id);
  }
  // Папки, к которым привязана хотя бы одна роль пользователя
  const roleIds = user.roles.map((r) => r.id);
  const folders = await prisma.folder.findMany({
    where: { roles: { some: { id: { in: roleIds } } } },
    select: { id: true },
  });
  return folders.map((f) => f.id);
}

/** Есть ли у пользователя роль Owner */
export async function isOwner(userId: string): Promise<boolean> {
  const roles = await getRolesForUser(userId);
  return roles.some((r) => r.name === ROLE_OWNER_NAME);
}
