import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can, getAccessibleFolderIds } from "@/lib/permissions";

export const dynamic = "force-dynamic";

async function checkFolderAccess(userId: string, folderId: string): Promise<boolean> {
  const ids = await getAccessibleFolderIds(userId);
  if (ids === null) return true;
  return ids.includes(folderId);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  if (!(await can(user.userId, "folder:edit"))) {
    return NextResponse.json({ error: "Нет прав на редактирование папок" }, { status: 403 });
  }
  const { id } = await params;
  if (!(await checkFolderAccess(user.userId, id))) {
    return NextResponse.json({ error: "Нет доступа к этой папке" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (typeof body.name === "string") data.name = body.name.trim();
    if (typeof body.order === "number") data.order = body.order;
    if (typeof body.pinnedForAll === "boolean") data.pinnedForAll = body.pinnedForAll;
    if (Array.isArray(body.roleIds)) {
      data.roles = { set: body.roleIds.map((rid: string) => ({ id: rid })) };
    }

    // Закрепить/открепить для себя
    if (typeof body.pinForSelf === "boolean") {
      const folder = await prisma.folder.findUnique({ where: { id }, select: { pinnedByUsers: true } });
      if (folder) {
        const users = new Set(folder.pinnedByUsers);
        if (body.pinForSelf) {
          users.add(user.userId);
        } else {
          users.delete(user.userId);
        }
        data.pinnedByUsers = Array.from(users);
      }
    }

    const folder = await prisma.folder.update({
      where: { id },
      data,
      include: { roles: true },
    });
    return NextResponse.json({ folder });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка обновления папки" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  if (!(await can(user.userId, "folder:delete"))) {
    return NextResponse.json({ error: "Нет прав на удаление папок" }, { status: 403 });
  }
  const { id } = await params;
  if (!(await checkFolderAccess(user.userId, id))) {
    return NextResponse.json({ error: "Нет доступа к этой папке" }, { status: 403 });
  }
  try {
    // Сначала удаляем все задачи в папке (каскадное удаление)
    await prisma.task.deleteMany({ where: { folderId: id } });
    // Затем удаляем саму папку
    await prisma.folder.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка удаления папки" }, { status: 500 });
  }
}
