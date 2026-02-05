import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can } from "@/lib/permission.service";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const { id: taskId } = await params;
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) {
    return NextResponse.json({ error: "Задача не найдена" }, { status: 404 });
  }
  const canView = await can(user.userId, "task:view", {
    resourceType: "task",
    resourceId: taskId,
    folderId: task.folderId ?? undefined,
    taskCreatedById: task.createdById,
  });
  if (!canView) {
    return NextResponse.json({ error: "Нет доступа к задаче" }, { status: 403 });
  }
  const attachments = await prisma.taskAttachment.findMany({
    where: { taskId },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ attachments });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const { id: taskId } = await params;
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) {
    return NextResponse.json({ error: "Задача не найдена" }, { status: 404 });
  }
  const canAttach = await can(user.userId, "task:attachment", {
    resourceType: "task",
    resourceId: taskId,
    folderId: task.folderId ?? undefined,
    taskCreatedById: task.createdById,
  });
  if (!canAttach) {
    return NextResponse.json({ error: "Нет прав на добавление вложений" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const { type, content, filename, mimeType } = body;
    const allowedTypes = ["text", "file", "image", "video"];
    if (!type || !allowedTypes.includes(type) || typeof content !== "string") {
      return NextResponse.json(
        { error: "Укажите type (text|file|image|video) и content" },
        { status: 400 }
      );
    }
    const attachment = await prisma.taskAttachment.create({
      data: {
        taskId,
        userId: user.userId,
        type,
        content,
        filename: filename || null,
        mimeType: mimeType || null,
      },
    });
    return NextResponse.json({ attachment });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка добавления вложения" }, { status: 500 });
  }
}
