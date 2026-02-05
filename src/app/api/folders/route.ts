import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const folders = await prisma.folder.findMany({
    orderBy: { order: "asc" },
    include: { roles: { select: { id: true, name: true } } },
  });
  return NextResponse.json({ folders });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  if (!(await can(user.userId, "folder:create"))) {
    return NextResponse.json({ error: "Нет прав на создание папок" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const roleIds = Array.isArray(body?.roleIds) ? body.roleIds : [];
    if (!name) {
      return NextResponse.json({ error: "Название папки обязательно" }, { status: 400 });
    }
    const maxOrder = await prisma.folder.aggregate({ _max: { order: true } });
    const folder = await prisma.folder.create({
      data: {
        name,
        order: (maxOrder._max.order ?? -1) + 1,
        roles: roleIds.length ? { connect: roleIds.map((id: string) => ({ id })) } : undefined,
      },
      include: { roles: true },
    });
    return NextResponse.json({ folder });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : "Ошибка создания папки";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
