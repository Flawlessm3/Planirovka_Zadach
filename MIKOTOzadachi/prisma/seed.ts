import { PrismaClient } from "@prisma/client";
import { PERMISSION_ACTIONS, PERMISSION_SCOPES, ROLE_OWNER_NAME } from "../src/lib/permissions";

const prisma = new PrismaClient();

const PERMISSION_ACTIONS_LIST = Object.values(PERMISSION_ACTIONS);

async function main() {
  // Создаём все комбинации action × scope для Permission
  const permissions: { action: string; scope: string }[] = [];
  for (const action of PERMISSION_ACTIONS_LIST) {
    for (const scope of PERMISSION_SCOPES) {
      permissions.push({ action, scope });
    }
  }
  for (const p of permissions) {
    await prisma.permission.upsert({
      where: { action_scope: { action: p.action, scope: p.scope } },
      create: p,
      update: {},
    });
  }

  const allPermissions = await prisma.permission.findMany();
  const byKey = (action: string, scope: string) =>
    allPermissions.find((x) => x.action === action && x.scope === scope)!;

  // Owner: все права (all)
  const ownerPerms = allPermissions.filter((p) => p.scope === "all");
  await prisma.role.upsert({
    where: { name: ROLE_OWNER_NAME },
    create: {
      name: ROLE_OWNER_NAME,
      description: "Полный доступ ко всему, управление ролями",
      isDefault: false,
      permissions: { connect: ownerPerms.map((p) => ({ id: p.id })) },
    },
    update: {
      permissions: { set: ownerPerms.map((p) => ({ id: p.id })) },
    },
  });

  // Admin: всё кроме role:manage
  const adminPerms = allPermissions.filter(
    (p) => p.scope === "all" && p.action !== "role:manage"
  );
  await prisma.role.upsert({
    where: { name: "Admin" },
    create: {
      name: "Admin",
      description: "Почти полный доступ, без управления ролями",
      isDefault: true,
      permissions: { connect: adminPerms.map((p) => ({ id: p.id })) },
    },
    update: {
      permissions: { set: adminPerms.map((p) => ({ id: p.id })) },
    },
  });

  // Moderator: folder + task все действия в разрешённых папках, scope all для task
  const modActions = [
    "folder:view",
    "folder:create",
    "folder:edit",
    "folder:delete",
    "task:view",
    "task:create",
    "task:edit",
    "task:delete",
    "task:status",
    "task:attachment",
  ];
  const modPerms = modActions.flatMap((action) => [
    byKey(action, "own"),
    byKey(action, "all"),
  ].filter(Boolean));
  await prisma.role.upsert({
    where: { name: "Moderator" },
    create: {
      name: "Moderator",
      description: "Редактирование/удаление любых задач в разрешённых папках",
      isDefault: true,
      permissions: { connect: modPerms.map((p) => ({ id: p.id })) },
    },
    update: {
      permissions: { set: modPerms.map((p) => ({ id: p.id })) },
    },
  });

  // Member: task create, edit/delete own, view; folder view (только свои папки по привязке)
  const memberPerms = [
    byKey("folder:view", "own"),
    byKey("task:view", "own"),
    byKey("task:view", "all"),
    byKey("task:create", "own"),
    byKey("task:edit", "own"),
    byKey("task:delete", "own"),
    byKey("task:status", "own"),
    byKey("task:attachment", "own"),
  ].filter(Boolean);
  await prisma.role.upsert({
    where: { name: "Member" },
    create: {
      name: "Member",
      description: "Создание задач, редактирование только своих",
      isDefault: true,
      permissions: { connect: memberPerms.map((p) => ({ id: p.id })) },
    },
    update: {
      permissions: { set: memberPerms.map((p) => ({ id: p.id })) },
    },
  });

  // Guest: только task:view (own) — просмотр отдельных задач при явном доступе
  const guestPerms = [
    byKey("task:view", "own"),
  ].filter(Boolean);
  await prisma.role.upsert({
    where: { name: "Guest" },
    create: {
      name: "Guest",
      description: "Только просмотр задач при явном доступе",
      isDefault: true,
      permissions: { connect: guestPerms.map((p) => ({ id: p.id })) },
    },
    update: {
      permissions: { set: guestPerms.map((p) => ({ id: p.id })) },
    },
  });

  console.log("Seed: roles and permissions created.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
