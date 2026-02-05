import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can } from "@/lib/permission.service";
import { ROLE_OWNER_NAME } from "@/lib/permissions";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const allowed = await can(user.userId, "role:manage");
  if (!allowed) {
    return NextResponse.json({ error: "Доступ запрещён" }, { status: 403 });
  }
  const { id } = await params;
  const role = await prisma.role.findUnique({
    where: { id },
    include: {
      permissions: { select: { id: true, action: true, scope: true } },
    },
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
  const allowed = await can(user.userId, "role:manage");
  if (!allowed) {
    return NextResponse.json({ error: "Доступ запрещён. Только Owner может редактировать роли." }, { status: 403 });
  }
  const { id } = await params;
  const role = await prisma.role.findUnique({ where: { id } });
  if (!role) {
    return NextResponse.json({ error: "Роль не найдена" }, { status: 404 });
  }
  if (role.name === ROLE_OWNER_NAME) {
    return NextResponse.json({ error: "Редактирование роли Owner запрещено" }, { status: 400 });
  }
  try {
    const body = await req.json();
    const data: { name?: string; description?: string | null; isDefault?: boolean; permissions?: { set: { id: string }[] } } = {};
    if (typeof body?.name === "string" && body.name.trim()) {
      if (body.name.trim() === ROLE_OWNER_NAME) {
        return NextResponse.json({ error: "Имя Owner зарезервировано" }, { status: 400 });
      }
      data.name = body.name.trim();
    }
    if (typeof body?.description === "string") data.description = body.description.trim() || null;
    if (typeof body?.isDefault === "boolean") data.isDefault = body.isDefault;
    if (Array.isArray(body?.permissionIds)) {
      const ids = body.permissionIds.filter((x: unknown) => typeof x === "string");
      data.permissions = { set: ids.map((id: string) => ({ id })) };
    }
    const updated = await prisma.role.update({
      where: { id },
      data,
      include: {
        permissions: { select: { id: true, action: true, scope: true } },
      },
    });
    return NextResponse.json({ role: updated });
  } catch (e) {
    if (e && typeof e === "object" && "code" in e && (e as { code: string }).code === "P2002") {
      return NextResponse.json({ error: "Роль с таким именем уже существует" }, { status: 400 });
    }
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
  const allowed = await can(user.userId, "role:manage");
  if (!allowed) {
    return NextResponse.json({ error: "Доступ запрещён. Только Owner может удалять роли." }, { status: 403 });
  }
  const { id } = await params;
  const role = await prisma.role.findUnique({ where: { id } });
  if (!role) {
    return NextResponse.json({ error: "Роль не найдена" }, { status: 404 });
  }
  if (role.name === ROLE_OWNER_NAME) {
    return NextResponse.json({ error: "Удаление роли Owner запрещено" }, { status: 400 });
  }
  try {
    await prisma.role.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка удаления роли" }, { status: 500 });
  }
}
