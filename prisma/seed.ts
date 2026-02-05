import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function getOrCreatePerm(action: string, scope: string) {
  return prisma.permission.upsert({
    where: { action_scope: { action, scope } },
    update: {},
    create: { action, scope },
  });
}

async function main() {
  const [tCreateO, tEditO, tDeleteO, tViewA, tStatusO, tAttachO, tEditA, tDeleteA, tStatusA] =
    await Promise.all([
      getOrCreatePerm("task:create", "own"),
      getOrCreatePerm("task:edit", "own"),
      getOrCreatePerm("task:delete", "own"),
      getOrCreatePerm("task:view", "all"),
      getOrCreatePerm("task:status", "own"),
      getOrCreatePerm("task:attachment", "own"),
      getOrCreatePerm("task:edit", "all"),
      getOrCreatePerm("task:delete", "all"),
      getOrCreatePerm("task:status", "all"),
    ]);

  const [fCreateA, fEditA, fDeleteA, fViewA, roleManageA] = await Promise.all([
    getOrCreatePerm("folder:create", "all"),
    getOrCreatePerm("folder:edit", "all"),
    getOrCreatePerm("folder:delete", "all"),
    getOrCreatePerm("folder:view", "all"),
    getOrCreatePerm("role:manage", "all"),
  ]);

  const allPerms = [
    tCreateO, tEditO, tDeleteO, tViewA, tStatusO, tAttachO, tEditA, tDeleteA, tStatusA,
    fCreateA, fEditA, fDeleteA, fViewA, roleManageA,
  ];

  await prisma.role.upsert({
    where: { name: "Owner" },
    update: {},
    create: {
      name: "Owner",
      description: "Полный доступ ко всему",
      isDefault: false,
      isOwner: true,
      permissions: { connect: allPerms.map((p) => ({ id: p.id })) },
    },
  });

  const memberPerms = [tCreateO, tEditO, tDeleteO, tViewA, tStatusO, tAttachO, fViewA];
  await prisma.role.upsert({
    where: { name: "Member" },
    update: { isDefault: false },
    create: {
      name: "Member",
      description: "Создаёт задачи, редактирует только свои",
      isDefault: false,
      isOwner: false,
      permissions: { connect: memberPerms.map((p) => ({ id: p.id })) },
    },
  });

  const moderatorPerms = [
    ...memberPerms,
    tEditA, tDeleteA, tStatusA,
    fCreateA, fEditA, fDeleteA,
  ];
  await prisma.role.upsert({
    where: { name: "Moderator" },
    update: {},
    create: {
      name: "Moderator",
      description: "Может редактировать/удалять любые задачи в разрешённых папках",
      isDefault: false,
      isOwner: false,
      permissions: { connect: moderatorPerms.map((p) => ({ id: p.id })) },
    },
  });

  const adminPerms = allPerms.filter((p) => p.action !== "role:manage");
  await prisma.role.upsert({
    where: { name: "Admin" },
    update: {},
    create: {
      name: "Admin",
      description: "Почти полный доступ, кроме управления ролями",
      isDefault: false,
      isOwner: false,
      permissions: { connect: adminPerms.map((p) => ({ id: p.id })) },
    },
  });

  // Guest: видит папки, но не видит задачи (нет доступа)
  await prisma.role.upsert({
    where: { name: "Guest" },
    update: { isDefault: true },
    create: {
      name: "Guest",
      description: "Видит папки, но не имеет доступа к задачам",
      isDefault: true,
      isOwner: false,
      permissions: { connect: [{ id: fViewA.id }] },
    },
  });

  const ownerRole = await prisma.role.findUnique({ where: { name: "Owner" } });
  const guestRole = await prisma.role.findUnique({ where: { name: "Guest" } });

  // Удалить пользователя Mizyk1a если он существует
  const mizyk1aUser = await prisma.user.findFirst({
    where: { name: { equals: "mizyk1a", mode: "insensitive" } },
  });
  if (mizyk1aUser) {
    await prisma.user.delete({ where: { id: mizyk1aUser.id } });
    console.log("User Mizyk1a deleted");
  }

  const OWNER_NICKNAMES = ["kazax", "eniiitein", "frenki"];

  const allUsers = await prisma.user.findMany({ select: { id: true, name: true } });
  const usersToMakeOwner = allUsers.filter(
    (u) => u.name && OWNER_NICKNAMES.includes(u.name.toLowerCase())
  );
  if (ownerRole && usersToMakeOwner.length > 0) {
    for (const u of usersToMakeOwner) {
      await prisma.user.update({
        where: { id: u.id },
        data: { roles: { set: [{ id: ownerRole.id }] } },
      });
      console.log(`Owner assigned to: ${u.name}`);
    }
  }

  const usersWithoutRoles = await prisma.user.findMany({
    where: { roles: { none: {} } },
  });
  if (usersWithoutRoles.length > 0 && guestRole) {
    for (const u of usersWithoutRoles) {
      await prisma.user.update({
        where: { id: u.id },
        data: { roles: { connect: { id: guestRole.id } } },
      });
    }
  }

  const anyOwner = await prisma.user.findFirst({
    where: { roles: { some: { isOwner: true } } },
  });
  if (!anyOwner && ownerRole) {
    const first = await prisma.user.findFirst();
    if (first) {
      await prisma.user.update({
        where: { id: first.id },
        data: { roles: { connect: { id: ownerRole.id } } },
      });
      console.log("First user assigned Owner role.");
    }
  }

  console.log("Seed completed: roles and permissions created.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
