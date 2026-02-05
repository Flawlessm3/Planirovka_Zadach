import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getAccessibleFolderIds } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const priority = searchParams.get("priority");
  const completed = searchParams.get("completed");
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const folderId = searchParams.get("folderId");
  const parentId = searchParams.get("parentId");
  const tree = searchParams.get("tree");
  const assignedToId = searchParams.get("assignedToId");

  const accessibleFolderIds = await getAccessibleFolderIds(user.userId);

  const where: Record<string, unknown> = {};
  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (completed === "true") where.status = "done";
  if (completed === "false") where.status = { not: "done" };
  if (folderId !== undefined && folderId !== null) {
    const fid = folderId === "" || folderId === "null" ? null : folderId;
    if (fid && accessibleFolderIds !== null && !accessibleFolderIds.includes(fid)) {
      return NextResponse.json({ tasks: [], noAccess: true });
    }
    where.folderId = fid;
  } else if (accessibleFolderIds !== null) {
    where.AND = [
      {
        OR: [
          { folderId: null },
          { folderId: { in: accessibleFolderIds } },
        ],
      },
    ];
  }
  if (parentId !== undefined && parentId !== null) {
    where.parentId = parentId === "" || parentId === "null" ? null : parentId;
  }
  if (from || to) {
    where.deadline = {};
    if (from) (where.deadline as Record<string, Date>).gte = new Date(from);
    if (to) (where.deadline as Record<string, Date>).lte = new Date(to);
  }
  if (assignedToId) {
    where.assignedToId = assignedToId;
  }

  if (accessibleFolderIds !== null && accessibleFolderIds.length === 0) {
    return NextResponse.json({ tasks: [], noAccess: true });
  }

  const includeChildren = tree === "true";
  const tasks = await prisma.task.findMany({
    where,
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
    include: includeChildren
      ? {
          folder: true,
          parent: { select: { id: true, title: true } },
          createdBy: { select: { id: true, email: true, name: true } },
          completedBy: { select: { id: true, email: true, name: true } },
          assignedTo: { select: { id: true, email: true, name: true } },
          attachments: { include: { user: { select: { id: true, email: true, name: true } } } },
          children: {
            include: {
              createdBy: { select: { id: true, email: true, name: true } },
              completedBy: { select: { id: true, email: true, name: true } },
              assignedTo: { select: { id: true, email: true, name: true } },
              attachments: { include: { user: { select: { id: true, email: true, name: true } } } },
            },
          },
        }
      : {
          folder: true,
          parent: { select: { id: true, title: true } },
          createdBy: { select: { id: true, email: true, name: true } },
          completedBy: { select: { id: true, email: true, name: true } },
          assignedTo: { select: { id: true, email: true, name: true } },
          attachments: { include: { user: { select: { id: true, email: true, name: true } } } },
        },
  });
  return NextResponse.json({ tasks });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const { can, getAccessibleFolderIds } = await import("@/lib/permissions");
  if (!(await can(user.userId, "task:create"))) {
    return NextResponse.json({ error: "Нет прав на создание задач" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const { title, description, priority, deadline, folderId, parentId, assignedToId } = body;
    if (!title || typeof title !== "string") {
      return NextResponse.json({ error: "Название задачи обязательно" }, { status: 400 });
    }
    const fid = folderId || null;
    if (fid) {
      const accessible = await getAccessibleFolderIds(user.userId);
      if (accessible !== null && !accessible.includes(fid)) {
        return NextResponse.json({ error: "Нет доступа к этой папке" }, { status: 403 });
      }
    }
    const where: { folderId?: string | null; parentId?: string | null } = {};
    if (folderId !== undefined) where.folderId = folderId || null;
    if (parentId !== undefined) where.parentId = parentId || null;
    const maxOrder = await prisma.task.aggregate({
      _max: { order: true },
      where: { status: body.status || "todo", ...where },
    });
    const task = await prisma.task.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        priority: ["low", "medium", "high", "urgent"].includes(priority) ? priority : "medium",
        status: "todo",
        deadline: deadline ? new Date(deadline) : null,
        order: (maxOrder._max.order ?? -1) + 1,
        folderId: folderId || null,
        parentId: parentId || null,
        createdById: user.userId,
        assignedToId: assignedToId || null,
      },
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
    const message = e instanceof Error ? e.message : "Ошибка создания задачи";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
