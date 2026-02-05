/** Role name for full access */
export const ROLE_OWNER_NAME = "Owner";

/**
 * Permission service for Flawlessme task platform.
 * Actions: task:create | task:edit | task:delete | task:view | task:status | task:attachment
 *          folder:create | folder:edit | folder:delete | folder:view
 *          role:manage
 * Scope: own | all
 */
import { prisma } from "./db";

export const PERMISSION_ACTIONS = [
  "task:create",
  "task:edit",
  "task:delete",
  "task:view",
  "task:status",
  "task:attachment",
  "folder:create",
  "folder:edit",
  "folder:delete",
  "folder:view",
  "role:manage",
] as const;

export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];
export type PermissionScope = "own" | "all";

export async function getRolesForUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: {
        include: {
          permissions: true,
        },
      },
    },
  });
  return user?.roles ?? [];
}

export async function isOwner(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { roles: true },
  });
  return user?.roles.some((r) => r.isOwner) ?? false;
}

/**
 * Check if user has permission for action. Optionally check scope and resource.
 */
export async function can(
  userId: string,
  action: PermissionAction,
  options?: {
    scope?: PermissionScope;
    resourceType?: "task" | "folder";
    resourceId?: string;
    resourceCreatedById?: string;
    folderId?: string;
    taskCreatedById?: string;
  }
): Promise<boolean> {
  const roles = await getRolesForUser(userId);
  if (roles.length === 0) return false;

  const isOwnerUser = roles.some((r) => r.isOwner);
  if (isOwnerUser) return true;

  const createdById = options?.resourceCreatedById ?? options?.taskCreatedById;

  if (options?.folderId && ["folder:view", "folder:edit", "folder:delete"].includes(action)) {
    const accessibleIds = await getAccessibleFolderIds(userId);
    if (accessibleIds === null) return true;
    if (!accessibleIds.includes(options.folderId)) return false;
  }

  for (const role of roles) {
    const hasPerm = role.permissions.some(
      (p) => p.action === action && (options?.scope ? p.scope === options.scope : true)
    );
    if (!hasPerm) continue;

    const perm = role.permissions.find((p) => p.action === action)!;
    if (perm.scope === "all") return true;
    if (perm.scope === "own" && createdById === userId) return true;
    if (perm.scope === "own" && !createdById) return true;
  }
  return false;
}

/**
 * Get folder IDs the user can access for TASKS. If folder has no roles = all users.
 * Owner gets all. Users without task:view (e.g. Guest) get [] — видят папки, но не задачи.
 */
export async function getAccessibleFolderIds(userId: string): Promise<string[] | null> {
  const roles = await getRolesForUser(userId);
  if (roles.length === 0) return [];

  if (roles.some((r) => r.isOwner)) return null; // null = all folders (no filter)

  const hasTaskView = roles.some((r) =>
    r.permissions.some((p) => p.action === "task:view")
  );
  if (!hasTaskView) return []; // Guest и подобные — видят папки, но не задачи

  const folders = await prisma.folder.findMany({
    where: {
      OR: [
        { roles: { none: {} } },
        { roles: { some: { id: { in: roles.map((r) => r.id) } } } },
      ],
    },
    select: { id: true },
  });
  return folders.map((f) => f.id);
}

/** Same as getAccessibleFolderIds but returns string[] (all ids for Owner) */
export async function getAccessibleFolderIdsArray(userId: string): Promise<string[]> {
  const ids = await getAccessibleFolderIds(userId);
  if (ids === null) {
    const all = await prisma.folder.findMany({ select: { id: true } });
    return all.map((f) => f.id);
  }
  return ids;
}

/**
 * Filter folder IDs - return only those user can access.
 */
export function filterFoldersByAccess<T extends { id: string }>(
  folders: T[],
  accessibleIds: string[] | null
): T[] {
  if (accessibleIds === null) return folders;
  const set = new Set(accessibleIds);
  return folders.filter((f) => set.has(f.id));
}
