import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getAccessibleFolderIds } from "@/lib/permissions";

export const dynamic = "force-dynamic";

async function canAccessTask(userId: string, task: { folderId: string | null }): Promise<boolean> {
  const ids = await getAccessibleFolderIds(userId);
  if (ids === null) return true; // Owner
  if (ids.length === 0) return false; // Guest — нет доступа ни к каким задачам
  if (!task.folderId) return true; // задача без папки — доступна если есть task:view
  return ids.includes(task.folderId);
}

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
      assignedTo: { select: { id: true, email: true, name: true } },
      attachments: { include: { user: { select: { id: true, email: true, name: true } } } },
      children: { include: { createdBy: { select: { id: true, email: true, name: true } }, completedBy: { select: { id: true, email: true, name: true } }, assignedTo: { select: { id: true, email: true, name: true } }, attachments: { include: { user: { select: { id: true, email: true, name: true } } } } } },
    },
  });
  if (!task) {
    return NextResponse.json({ error: "Задача не найдена" }, { status: 404 });
  }
  if (!(await canAccessTask(user.userId, task))) {
    return NextResponse.json({ error: "Нет доступа к этой задаче" }, { status: 403 });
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
  const { can } = await import("@/lib/permissions");
  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Задача не найдена" }, { status: 404 });
  }
  if (!(await canAccessTask(user.userId, existing))) {
    return NextResponse.json({ error: "Нет доступа к этой задаче" }, { status: 403 });
  }
  const body = await req.json();
  const hasStatusChange = typeof body?.status === "string";
  const canEdit = await can(user.userId, "task:edit", {
    resourceCreatedById: existing.createdById,
  });
  const canStatus = await can(user.userId, "task:status", {
    resourceCreatedById: existing.createdById,
  });
  const allowed = hasStatusChange ? (canStatus || canEdit) : canEdit;
  if (!allowed) {
    return NextResponse.json({ error: "Нет прав на изменение задачи" }, { status: 403 });
  }
  try {
    const data: Record<string, unknown> = {};
    if (typeof body.title === "string") data.title = body.title.trim();
    if (typeof body.description === "string") data.description = body.description.trim();
    if (["low", "medium", "high", "urgent"].includes(body.priority)) data.priority = body.priority;
    if (["todo", "in_progress", "done"].includes(body.status)) {
      data.status = body.status;
      if (body.status === "done") data.completedById = user.userId;
      else data.completedById = null;
    }
    if (body.deadline !== undefined) data.deadline = body.deadline ? new Date(body.deadline) : null;
    if (typeof body.order === "number") data.order = body.order;
    if (body.folderId !== undefined) data.folderId = body.folderId || null;
    if (body.parentId !== undefined) data.parentId = body.parentId || null;
    if (body.assignedToId !== undefined) data.assignedToId = body.assignedToId || null;

    const task = await prisma.task.update({
      where: { id },
      data,
      include: {
        folder: true,
        parent: { select: { id: true, title: true } },
        createdBy: { select: { id: true, email: true, name: true } },
        completedBy: { select: { id: true, email: true, name: true } },
        assignedTo: { select: { id: true, email: true, name: true } },
        attachments: { include: { user: { select: { id: true, email: true, name: true } } } },
      },
    });
    return NextResponse.json({ task });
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
  const { can } = await import("@/lib/permissions");
  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Задача не найдена" }, { status: 404 });
  }
  if (!(await canAccessTask(user.userId, existing))) {
    return NextResponse.json({ error: "Нет доступа к этой задаче" }, { status: 403 });
  }
  if (!(await can(user.userId, "task:delete", { resourceCreatedById: existing.createdById }))) {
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
