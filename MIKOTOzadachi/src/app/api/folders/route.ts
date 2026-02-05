import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getAccessibleFolderIds, can } from "@/lib/permission.service";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const accessibleIds = await getAccessibleFolderIds(user.userId);
  const folders = await prisma.folder.findMany({
    where: { id: { in: accessibleIds } },
    orderBy: { order: "asc" },
  });
  return NextResponse.json({ folders });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const allowed = await can(user.userId, "folder:create");
  if (!allowed) {
    return NextResponse.json({ error: "Нет прав на создание папок" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json({ error: "Название папки обязательно" }, { status: 400 });
    }
    const maxOrder = await prisma.folder.aggregate({ _max: { order: true } });
    const folder = await prisma.folder.create({
      data: {
        name,
        order: (maxOrder._max.order ?? -1) + 1,
      },
    });
    return NextResponse.json({ folder });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : "Ошибка создания папки";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
