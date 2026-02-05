import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = await getCurrentUser();
  if (!payload) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    include: {
      roles: { include: { permissions: true } },
    },
  });
  if (!user) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  const { password, ...safe } = user;
  void password;
  return NextResponse.json({ user: safe });
}
