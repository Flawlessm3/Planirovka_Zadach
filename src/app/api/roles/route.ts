import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isOwner } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const roles = await prisma.role.findMany({
    include: { permissions: true, folders: { select: { id: true, name: true } } },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ roles });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  if (!(await isOwner(user.userId))) {
    return NextResponse.json({ error: "Только Owner может создавать роли" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const { name, description, isDefault, permissionIds, folderIds } = body;
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Название роли обязательно" }, { status: 400 });
    }
    const existing = await prisma.role.findUnique({ where: { name: name.trim() } });
    if (existing) {
      return NextResponse.json({ error: "Роль с таким названием уже существует" }, { status: 400 });
    }
    const role = await prisma.role.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        isDefault: !!isDefault,
        isOwner: false,
        permissions: Array.isArray(permissionIds)
          ? { connect: permissionIds.map((id: string) => ({ id })) }
          : undefined,
        folders: Array.isArray(folderIds)
          ? { connect: folderIds.map((id: string) => ({ id })) }
          : undefined,
      },
      include: { permissions: true, folders: { select: { id: true, name: true } } },
    });
    return NextResponse.json({ role });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка создания роли" }, { status: 500 });
  }
}
