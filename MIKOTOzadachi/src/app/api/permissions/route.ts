import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can } from "@/lib/permission.service";

/** Список всех прав (action × scope) для матрицы в UI ролей (только Owner) */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const allowed = await can(user.userId, "role:manage");
  if (!allowed) {
    return NextResponse.json({ error: "Доступ запрещён" }, { status: 403 });
  }
  const permissions = await prisma.permission.findMany({
    orderBy: [{ action: "asc" }, { scope: "asc" }],
  });
  return NextResponse.json({ permissions });
}
