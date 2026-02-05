import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Список пользователей (доступен всем авторизованным) */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      responsibility: true,
      createdAt: true,
      roles: { select: { id: true, name: true, isOwner: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ users });
}
