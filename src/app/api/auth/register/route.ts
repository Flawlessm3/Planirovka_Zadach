import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { createToken, setAuthCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

function getErrorMessage(e: unknown): string {
  if (e && typeof e === "object" && "message" in e && typeof (e as { message: string }).message === "string") {
    const msg = (e as { message: string }).message;
    if (/connect|connection|ECONNREFUSED|timeout|getaddrinfo/.test(msg)) {
      return "База данных недоступна. Проверьте, что в .env указан правильный DATABASE_URL (например, из neon.tech), и что приложение перезапущено после изменения .env.";
    }
    if (/Unique constraint|unique|duplicate/.test(msg)) {
      if (/name|никнейм/i.test(msg)) return "Никнейм уже занят.";
      return "Email уже зарегистрирован.";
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
    const name = typeof body?.name === "string" ? body.name.trim() : "";

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: "Email, никнейм и пароль обязательны" },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Пароль должен быть не короче 6 символов" },
        { status: 400 }
      );
    }

    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      return NextResponse.json(
        { error: "Пользователь с таким email уже зарегистрирован" },
        { status: 400 }
      );
    }

    const existingName = await prisma.user.findFirst({ where: { name } });
    if (existingName) {
      return NextResponse.json(
        { error: "Никнейм уже занят" },
        { status: 400 }
      );
    }

    const defaultRole = await prisma.role.findFirst({
      where: { isDefault: true, isOwner: false },
    });

    const hashed = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        email,
        password: hashed,
        name,
        roles: defaultRole ? { connect: [defaultRole] } : undefined,
      },
      include: { roles: { include: { permissions: true } } },
    });
    const token = await createToken({ userId: user.id, email: user.email });
    await setAuthCookie(token);
    const { password: _pw, ...safe } = user;
    void _pw;
    return NextResponse.json({ user: safe });
  } catch (e) {
    console.error("Register error:", e);
    const message = getErrorMessage(e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
