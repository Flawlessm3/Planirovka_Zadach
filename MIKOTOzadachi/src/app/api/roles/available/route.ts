import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ROLE_OWNER_NAME } from "@/lib/permissions";

/** Роли, доступные при регистрации (isDefault = true, кроме Owner) */
export async function GET() {
  const roles = await prisma.role.findMany({
    where: { isDefault: true, name: { not: ROLE_OWNER_NAME } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, description: true },
  });
  return NextResponse.json({ roles });
}
