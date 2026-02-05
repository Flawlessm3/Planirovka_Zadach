import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getAccessibleFolderIds } from "@/lib/permission.service";

export async function GET() {
  const payload = await getCurrentUser();
  if (!payload) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      email: true,
      name: true,
      roles: {
        select: {
          id: true,
          name: true,
          permissions: { select: { action: true, scope: true } },
        },
      },
    },
  });
  if (!user) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  const accessibleFolderIds = await getAccessibleFolderIds(payload.userId);
  const roles = user.roles.map((r) => ({
    id: r.id,
    name: r.name,
    permissions: r.permissions,
  }));
  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      roles,
    },
    accessibleFolderIds,
  });
}
