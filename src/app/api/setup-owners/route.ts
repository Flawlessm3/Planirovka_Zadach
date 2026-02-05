import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const OWNER_NICKNAMES = ["kazax", "eniiitein", "frenki"];

/** Одноразовый эндпоинт: назначить Owner всем пользователям с этими никами */
export async function POST() {
  try {
    const ownerRole = await prisma.role.findUnique({ where: { name: "Owner" } });
    if (!ownerRole) {
      return NextResponse.json({ error: "Роль Owner не найдена" }, { status: 500 });
    }

    const allUsers = await prisma.user.findMany({ select: { id: true, name: true } });
    const toUpdate = allUsers.filter(
      (u) => u.name && OWNER_NICKNAMES.includes(u.name.toLowerCase().trim())
    );

    for (const u of toUpdate) {
      await prisma.user.update({
        where: { id: u.id },
        data: { roles: { set: [{ id: ownerRole.id }] } },
      });
    }

    return NextResponse.json({
      ok: true,
      updated: toUpdate.map((u) => u.name),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка" }, { status: 500 });
  }
}
