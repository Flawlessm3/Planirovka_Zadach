import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isOwner } from "@/lib/permissions";

export const dynamic = "force-dynamic";

/** Обновить пользователя (только Owner)
 * - roleIds: массив ID ролей (нельзя редактировать роли других Owner)
 * - responsibility: зона ответственности (можно редактировать у всех, включая Owner)
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  if (!(await isOwner(currentUser.userId))) {
    return NextResponse.json({ error: "Только Owner может редактировать пользователей" }, { status: 403 });
  }
  const { id: targetUserId } = await params;
  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    include: { roles: true },
  });
  if (!targetUser) {
    return NextResponse.json({ error: "Пользователь не найден" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const targetIsOwner = targetUser.roles.some((r) => r.isOwner);

    // Данные для обновления
    const updateData: { responsibility?: string; roles?: { set: { id: string }[] } } = {};

    // Обновление зоны ответственности (можно для всех, включая Owner)
    if (typeof body?.responsibility === "string") {
      updateData.responsibility = body.responsibility;
    }

    // Обновление ролей (нельзя для других Owner)
    if (Array.isArray(body?.roleIds)) {
      if (targetIsOwner) {
        return NextResponse.json(
          { error: "Нельзя редактировать роли другого Owner" },
          { status: 403 }
        );
      }
      const roleIds = body.roleIds;
      if (roleIds.length === 0) {
        return NextResponse.json({ error: "У пользователя должна быть хотя бы одна роль" }, { status: 400 });
      }
      const roles = await prisma.role.findMany({
        where: { id: { in: roleIds }, isOwner: false },
      });
      if (roles.length !== roleIds.length) {
        return NextResponse.json({ error: "Указана недопустимая роль (Owner нельзя назначать)" }, { status: 400 });
      }
      updateData.roles = { set: roles.map((r) => ({ id: r.id })) };
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "Нет данных для обновления" }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: targetUserId },
      data: updateData,
    });

    const updated = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        name: true,
        responsibility: true,
        roles: { select: { id: true, name: true, isOwner: true } },
      },
    });
    return NextResponse.json({ user: updated });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка обновления" }, { status: 500 });
  }
}
