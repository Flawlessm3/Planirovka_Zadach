import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { createToken, setAuthCookie } from "@/lib/auth";

function getErrorMessage(e: unknown): string {
  if (e && typeof e === "object" && "message" in e && typeof (e as { message: string }).message === "string") {
    const msg = (e as { message: string }).message;
    if (/connect|connection|ECONNREFUSED|timeout|getaddrinfo/.test(msg)) {
      return "База данных недоступна. Проверьте, что в .env указан правильный DATABASE_URL (например, из neon.tech), и что приложение перезапущено после изменения .env.";
    }
    if (/Unique constraint|unique|duplicate/.test(msg)) {
      return "Пользователь с таким email уже зарегистрирован.";
    }
    return msg;
  }
  return "Ошибка регистрации";
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const name = typeof body?.name === "string" ? body.name.trim() : null;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email и пароль обязательны" },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Пароль должен быть не короче 6 символов" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Пользователь с таким email уже зарегистрирован" },
        { status: 400 }
      );
    }
    const roleId = typeof body?.roleId === "string" ? body.roleId.trim() : null;
    let roleConnect: { id: string }[] | undefined;
    if (roleId) {
      const role = await prisma.role.findFirst({
        where: { id: roleId, isDefault: true, name: { not: "Owner" } },
      });
      if (role) roleConnect = [{ id: role.id }];
    }
    const hashed = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        email,
        password: hashed,
        name: name || null,
        roles: roleConnect ? { connect: roleConnect } : undefined,
      },
    });
    const token = await createToken({ userId: user.id, email: user.email });
    await setAuthCookie(token);
    return NextResponse.json({
      user: { id: user.id, email: user.email, name: user.name },
    });
  } catch (e) {
    console.error("Register error:", e);
    const message = getErrorMessage(e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
