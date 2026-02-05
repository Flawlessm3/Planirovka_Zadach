import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can } from "@/lib/permission.service";

/** Список всех ролей (только Owner) */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const allowed = await can(user.userId, "role:manage");
  if (!allowed) {
    return NextResponse.json({ error: "Доступ запрещён. Только Owner может просматривать роли." }, { status: 403 });
  }
  const roles = await prisma.role.findMany({
    orderBy: { name: "asc" },
    include: {
      permissions: { select: { id: true, action: true, scope: true } },
    },
  });
  return NextResponse.json({ roles });
}

/** Создать роль (только Owner) */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const allowed = await can(user.userId, "role:manage");
  if (!allowed) {
    return NextResponse.json({ error: "Доступ запрещён. Только Owner может создавать роли." }, { status: 403 });
  }
  try {
    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const description = typeof body?.description === "string" ? body.description.trim() : null;
    const isDefault = Boolean(body?.isDefault);
    const permissionIds = Array.isArray(body?.permissionIds) ? body.permissionIds.filter((x: unknown) => typeof x === "string") : [];

    if (!name) {
      return NextResponse.json({ error: "Название роли обязательно" }, { status: 400 });
    }
    if (name === "Owner") {
      return NextResponse.json({ error: "Роль Owner зарезервирована" }, { status: 400 });
    }

    const role = await prisma.role.create({
      data: {
        name,
        description,
        isDefault,
        permissions: permissionIds.length ? { connect: permissionIds.map((id: string) => ({ id })) } : undefined,
      },
      include: {
        permissions: { select: { id: true, action: true, scope: true } },
      },
    });
    return NextResponse.json({ role });
  } catch (e) {
    if (e && typeof e === "object" && "code" in e && (e as { code: string }).code === "P2002") {
      return NextResponse.json({ error: "Роль с таким именем уже существует" }, { status: 400 });
    }
    console.error(e);
    return NextResponse.json({ error: "Ошибка создания роли" }, { status: 500 });
  }
}
