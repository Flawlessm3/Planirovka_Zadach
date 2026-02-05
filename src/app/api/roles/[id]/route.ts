import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isOwner } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const { id } = await params;
  const role = await prisma.role.findUnique({
    where: { id },
    include: { permissions: true, folders: { select: { id: true, name: true } } },
  });
  if (!role) {
    return NextResponse.json({ error: "Роль не найдена" }, { status: 404 });
  }
  return NextResponse.json({ role });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  if (!(await isOwner(user.userId))) {
    return NextResponse.json({ error: "Только Owner может редактировать роли" }, { status: 403 });
  }
  const { id } = await params;
  const role = await prisma.role.findUnique({ where: { id } });
  if (!role) {
    return NextResponse.json({ error: "Роль не найдена" }, { status: 404 });
  }
  if (role.isOwner) {
    return NextResponse.json({ error: "Нельзя редактировать роль Owner" }, { status: 400 });
  }
  try {
    const body = await req.json();
    const { name, description, isDefault, permissionIds, folderIds } = body;
    const data: Record<string, unknown> = {};
    if (typeof name === "string" && name.trim()) {
      const existing = await prisma.role.findFirst({
        where: { name: name.trim(), NOT: { id } },
      });
      if (existing) {
        return NextResponse.json({ error: "Роль с таким названием уже существует" }, { status: 400 });
      }
      data.name = name.trim();
    }
    if (typeof description === "string") data.description = description.trim() || null;
    if (typeof isDefault === "boolean") data.isDefault = isDefault;
    if (Array.isArray(permissionIds)) {
      data.permissions = { set: permissionIds.map((pid: string) => ({ id: pid })) };
    }
    if (Array.isArray(folderIds)) {
      data.folders = { set: folderIds.map((fid: string) => ({ id: fid })) };
    }
    const updated = await prisma.role.update({
      where: { id },
      data,
      include: { permissions: true, folders: { select: { id: true, name: true } } },
    });
    return NextResponse.json({ role: updated });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка обновления роли" }, { status: 500 });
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
  if (!(await isOwner(user.userId))) {
    return NextResponse.json({ error: "Только Owner может удалять роли" }, { status: 403 });
  }
  const { id } = await params;
  const role = await prisma.role.findUnique({ where: { id } });
  if (!role) {
    return NextResponse.json({ error: "Роль не найдена" }, { status: 404 });
  }
  if (role.isOwner) {
    return NextResponse.json({ error: "Нельзя удалить роль Owner" }, { status: 400 });
  }
  try {
    await prisma.role.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка удаления роли" }, { status: 500 });
  }
}
