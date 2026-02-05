import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PERMISSION_ACTIONS } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const permissions = await prisma.permission.findMany({
    orderBy: [{ action: "asc" }, { scope: "asc" }],
  });
  const actions = [...PERMISSION_ACTIONS];
  return NextResponse.json({ permissions, actions });
}
