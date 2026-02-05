import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can, getAccessibleFolderIds } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const MAX_SIZE = 4 * 1024 * 1024; // 4MB (Vercel body limit ~4.5MB)

async function canAccessTask(userId: string, task: { folderId: string | null }): Promise<boolean> {
  if (!task.folderId) return true;
  const ids = await getAccessibleFolderIds(userId);
  if (ids === null) return true;
  return ids.includes(task.folderId);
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
  if (!(await canAccessTask(user.userId, task))) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }
  if (!(await can(user.userId, "task:attachment", { resourceCreatedById: task.createdById }))) {
    return NextResponse.json({ error: "Нет прав на загрузку файлов" }, { status: 403 });
  }
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const type = (formData.get("type") as string) || "file";
    const description = (formData.get("description") as string) || null;
    if (!file) {
      return NextResponse.json({ error: "Файл не передан" }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "Файл слишком большой (макс. 4 МБ)" },
        { status: 400 }
      );
    }
    const buffer = await file.arrayBuffer();
    const base64 = Buffer.from(buffer).toString("base64");
    const dataUri = `data:${file.type || "application/octet-stream"};base64,${base64}`;
    const attachment = await prisma.taskAttachment.create({
      data: {
        taskId,
        userId: user.userId,
        type: ["image", "video", "file"].includes(type) ? type : "file",
        content: dataUri,
        description: description?.trim() || null,
        filename: file.name,
        mimeType: file.type || null,
      },
    });
    return NextResponse.json({ attachment });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Ошибка загрузки файла" }, { status: 500 });
  }
}
