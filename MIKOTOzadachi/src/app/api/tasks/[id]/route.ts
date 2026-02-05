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
  const { id } = await params;
  const task = await prisma.task.findUnique({
    where: { id },
    include: {
      folder: true,
      parent: { select: { id: true, title: true } },
      createdBy: { select: { id: true, email: true, name: true } },
      completedBy: { select: { id: true, email: true, name: true } },
      attachments: { include: { user: { select: { id: true, email: true, name: true } } } },
      children: { include: { createdBy: { select: { id: true, email: true, name: true } }, completedBy: { select: { id: true, email: true, name: true } }, attachments: { include: { user: { select: { id: true, email: true, name: true } } } } } },
    },
  });
  if (!task) {
    return NextResponse.json({ error: "Задача не найдена" }, { status: 404 });
  }
  const canView = await can(user.userId, "task:view", {
    resourceType: "task",
    resourceId: id,
    folderId: task.folderId ?? undefined,
    taskCreatedById: task.createdById,
  });
  if (!canView) {
    return NextResponse.json({ error: "Нет доступа к задаче" }, { status: 403 });
  }
  return NextResponse.json({ task });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const { id } = await params;
  const task = await prisma.task.findUnique({ where: { id }, select: { createdById: true, folderId: true } });
  if (!task) return NextResponse.json({ error: "Задача не найдена" }, { status: 404 });
  const canEdit = await can(user.userId, "task:edit", {
    resourceType: "task",
    resourceId: id,
    taskCreatedById: task.createdById,
    folderId: task.folderId ?? undefined,
  });
  if (!canEdit) {
    return NextResponse.json({ error: "Нет прав на редактирование задачи" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (typeof body.title === "string") data.title = body.title.trim();
    if (typeof body.description === "string") data.description = body.description.trim();
    if (["low", "medium", "high", "urgent"].includes(body.priority)) data.priority = body.priority;
    if (["todo", "in_progress", "done"].includes(body.status)) {
      const canStatus = await can(user.userId, "task:status", {
        resourceType: "task",
        resourceId: id,
        taskCreatedById: task.createdById,
        folderId: task.folderId ?? undefined,
      });
      if (!canStatus) {
        return NextResponse.json({ error: "Нет прав на изменение статуса" }, { status: 403 });
      }
      data.status = body.status;
      if (body.status === "done") data.completedById = user.userId;
      else data.completedById = null;
    }
    if (body.deadline !== undefined) data.deadline = body.deadline ? new Date(body.deadline) : null;
    if (typeof body.order === "number") data.order = body.order;
    if (body.folderId !== undefined) data.folderId = body.folderId || null;
    if (body.parentId !== undefined) data.parentId = body.parentId || null;

    const updatedTask = await prisma.task.update({
      where: { id },
      data,
      include: {
        folder: true,
        parent: { select: { id: true, title: true } },
        createdBy: { select: { id: true, email: true, name: true } },
        completedBy: { select: { id: true, email: true, name: true } },
        attachments: { include: { user: { select: { id: true, email: true, name: true } } } },
      },
    });
    return NextResponse.json({ task: updatedTask });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка обновления задачи" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const { id } = await params;
  const task = await prisma.task.findUnique({ where: { id }, select: { createdById: true, folderId: true } });
  if (!task) return NextResponse.json({ error: "Задача не найдена" }, { status: 404 });
  const canDelete = await can(user.userId, "task:delete", {
    resourceType: "task",
    resourceId: id,
    taskCreatedById: task.createdById,
    folderId: task.folderId ?? undefined,
  });
  if (!canDelete) {
    return NextResponse.json({ error: "Нет прав на удаление задачи" }, { status: 403 });
  }
  try {
    await prisma.task.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка удаления задачи" }, { status: 500 });
  }
}
