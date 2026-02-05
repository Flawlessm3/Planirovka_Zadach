import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Публичный список ролей, доступных при регистрации (isDefault, не Owner) */
export async function GET() {
  const roles = await prisma.role.findMany({
    where: { isDefault: true, isOwner: false },
    select: { id: true, name: true, description: true },
  });
  return NextResponse.json({ roles });
}
