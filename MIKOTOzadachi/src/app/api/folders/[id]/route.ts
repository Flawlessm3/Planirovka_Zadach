import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can } from "@/lib/permission.service";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const { id } = await params;
  const allowed = await can(user.userId, "folder:edit", { folderId: id });
  if (!allowed) {
    return NextResponse.json({ error: "Нет прав на редактирование папки" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (typeof body.name === "string") data.name = body.name.trim();
    if (typeof body.order === "number") data.order = body.order;
    if (Array.isArray(body.roleIds)) {
      const roleIds = body.roleIds.filter((x: unknown) => typeof x === "string");
      (data as { roles?: { set: { id: string }[] } }).roles = { set: roleIds.map((rid: string) => ({ id: rid })) };
    }
    const folder = await prisma.folder.update({
      where: { id },
      data,
      include: { roles: { select: { id: true, name: true } } },
    });
    return NextResponse.json({ folder });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка обновления папки" }, { status: 500 });
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const { id } = await params;
  const allowed = await can(user.userId, "folder:view", { folderId: id });
  if (!allowed) {
    return NextResponse.json({ error: "Нет доступа к папке" }, { status: 403 });
  }
  const folder = await prisma.folder.findUnique({
    where: { id },
    include: { roles: { select: { id: true, name: true } } },
  });
  if (!folder) return NextResponse.json({ error: "Папка не найдена" }, { status: 404 });
  return NextResponse.json({ folder });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const { id } = await params;
  const allowed = await can(user.userId, "folder:delete", { folderId: id });
  if (!allowed) {
    return NextResponse.json({ error: "Нет прав на удаление папки" }, { status: 403 });
  }
  try {
    await prisma.folder.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка удаления папки" }, { status: 500 });
  }
}
