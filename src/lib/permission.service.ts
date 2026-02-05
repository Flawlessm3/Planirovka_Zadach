/** Re-export for compatibility. Use @/lib/permissions */
import { getAccessibleFolderIds as _getIds } from "./permissions";
import { prisma } from "./db";

export { can, isOwner } from "./permissions";

/** Returns string[] for use in Prisma where.in (Owner = all folder ids) */
export async function getAccessibleFolderIds(userId: string): Promise<string[]> {
  const ids = await _getIds(userId);
  if (ids === null) {
    const all = await prisma.folder.findMany({ select: { id: true } });
    return all.map((f) => f.id);
  }
  return ids;
}
