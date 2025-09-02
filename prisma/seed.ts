import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding permissions roles start!');

  const rolesStructure = {
    superadmin: {
      permission: 'c,r,u,d',
      suppliers: 'c,r,u,d',
      permission_user: 'c,r,u,d',
      standard_policy: 'c,r,u,d',
      role: 'c,r,u,d',
      users: 'c,r,u,d',
      incident: 'c,r,u,d,x',
      problem: 'c,r,u,d,x',
      changes: 'c,r,u,d,x',
      service_desk: 'c,r,u,d,x',
      assets: 'c,r,u,d',
      announcement: 'c,r,u,d',
      knowledge: 'c,r,u,d',
      dashboard: 'c,r,u,d',
      projects: 'c,r,u,d',
      computers: 'c,r,u,d',
      documents: 'c,r,u,d',
      licenses: 'c,r,u,d',
      settings: 'c,r,u,d',
      roles: 'c,r,u,d',
      dashboard_asset: 'r',
      dashboard_ticket: 'r',
      dashboard_project: 'r',
      logs_super: 'x',
      domains: 'c,r,u,d',
      owner: 'c,r,u,d',
      ats: 'c,r,u,d',
      rooms: 'c,r,u,d',
      roombooking: 'c,r,u,d',
      position: 'c,r,u,d',
      skills: 'c,r,u,d',
      user_details: 'c,r,u,d',
    },
    admin: {
      permission: 'c,r,u',
      suppliers: 'c,r,u',
      permission_user: 'c,r,u',
      standard_policy: 'c,r,u',
      role: 'c,r,u',
      users: 'c,r,u',
      incident: 'c,r,u,x',
      problem: 'c,r,u,x',
      changes: 'c,r,u,x',
      service_desk: 'c,r,u,x',
      assets: 'c,r,u',
      announcement: 'c,r,u',
      knowledge: 'c,r,u',
      dashboard: 'c,r,u',
      projects: 'c,r,u',
      computers: 'c,r,u',
      documents: 'c,r,u',
      licenses: 'c,r,u',
      settings: 'c,r,u',
      roles: 'c,r,u',
      dashboard_asset: 'r',
      dashboard_ticket: 'r',
      dashboard_project: 'r',
      // logs_super: 'x',
      domains: 'c,r,u',
      owner: 'c,r,u',
      ats: 'c,r,u',
      rooms: 'c,r,u,d',
      roombooking: 'c,r,u,d',
    },
    user: {
      // incident: 'c,r',
      // problem: 'c,r',
      // service_desk: 'c,r',
      changes: 'c,r',
      // assets: 'c,r',
      announcement: 'r',
      knowledge: 'r',
      documents: 'r',
      standard_policy: 'r',
      rooms: 'c,r',
      roombooking: 'c,r',
    },
  };

  for (const [roleName, permissions] of Object.entries(rolesStructure)) {
    console.log('Seeding role ' + roleName);
    const role = await prisma.role.upsert({
      where: { name: roleName },
      create: { id: roleName === 'superadmin' ? 1 : undefined, name: roleName },
      update: {},
    });

    for (const [module, actions] of Object.entries(permissions)) {
      const existingPermission = await prisma.permission.findFirst({
        where: { roleId: role.id, module },
      });

      if (!existingPermission) {
        await prisma.permission.create({
          data: {
            module,
            actions,
            roleId: role.id,
          },
        });
      } else {
        await prisma.permission.update({
          where: { id: existingPermission.id },
          data: { actions },
        });
      }
    }
  }

  console.log('Seeding permissions roles completed!');
  console.log('\n');
  // console.log('Seeding settings start');

  // const settingsData = [
  //   {
  //     key: 'pic_reminder_asset',
  //     value: 'guntursatya812@gmail.com',
  //   },
  // ];

  // for (const setting of settingsData) {
  //   console.log('Seeding setting ' + setting.key);
  //   await prisma.settings.upsert({
  //     where: { key: setting.key },
  //     create: setting,
  //     update: setting,
  //   });
  // }

  // console.log('Seeding settings completed!');

  console.log('Checking if superadmin user exists...');
  const superAdminRole = await prisma.role.findUnique({
    where: { name: 'superadmin' },
  });

  const existingUser = await prisma.user.findUnique({
    where: { email: 'superadmin@fixhub.com' },
  });

  if (!existingUser && superAdminRole) {
    console.log('Seeding superadmin user...');

    const passwordHash = await bcrypt.hash('superadmin123', 10);

    await prisma.user.create({
      data: {
        name: 'Super Admin',
        email: 'superadmin@fixhub.com',
        password: passwordHash,
        role: superAdminRole.id,
        image: '',
      },
    });

    console.log('Superadmin user created successfully.');
  } else {
    console.log(
      'Superadmin user already exists or role not found. Skipping user creation.',
    );
  }

  console.log('Updating users without a role...');
  const userRole = await prisma.role.findUnique({
    where: { name: 'user' },
  });

  if (userRole) {
    await prisma.user.updateMany({
      where: {
        role: null,
      },
      data: {
        role: userRole.id,
      },
    });

    console.log('All users without a role have been updated to "user" role.');
  } else {
    console.log('Role "user" not found. Skipping user role update.');
  }

  console.log('Seeding item statuses for licenses, computers, and projects...');
  const statuses = ['Active', 'Inactive'];
  // const statusTypes = ['licenses_status', 'computer_status', 'project_status'];
  const statusTypes = ['licenses_status', 'computer_status'];

  await Promise.all(
    statusTypes.flatMap((statusType) =>
      statuses.map((status) =>
        prisma.mD_Status.upsert({
          where: {
            name_item_status: {
              name: status,
              item_status: statusType,
            },
          },
          create: { name: status, item_status: statusType },
          update: {},
        }),
      ),
    ),
  );
  console.log('Item statuses seeded successfully!');

  console.log('Seeding role_project start...');

  const roleProjectsData = [
    { name: 'Program Manager Owner', load: 3 },
    { name: 'Program Manager Executor / Project Manager', load: 5 },
    { name: 'Project Manager (khusus SmartCard)', load: 4 },
    { name: 'Co-Project Manager (khusus Smartcard)', load: 2 },
    { name: 'Project Manager (khusus COTS)', load: 2 },
    { name: 'Co-Project Manager (khusus COTS)', load: 1 },
    { name: 'Co-Project Manager / Junior Project Manager', load: 3 },
    { name: 'Junior Technical Project Manager', load: 4 },
    { name: 'Technical Writer', load: 2 },
    { name: 'Supervisor', load: 2 },
    { name: 'PMO', load: 3 },
    { name: 'Engineer', load: 5 },
    { name: 'Business Analyst (Solution Design)', load: 5 },
    { name: 'Business Analyst (PoC)', load: 1 },
    { name: 'Business Analyst (Delivery)', load: 4 },
    { name: 'Solution Analyst (Solution Design)', load: 5 },
    { name: 'Solution Analyst (PoC)', load: 1 },
    { name: 'Solution Analyst (Delivery)', load: 4 },
  ];

  for (const roleProject of roleProjectsData) {
    console.log('Seeding role_project ' + roleProject.name);
    await prisma.roleProject.upsert({
      where: { name: roleProject.name },
      create: roleProject,
      update: { load: roleProject.load },
    });
  }

  console.log('Seeding role_project completed!');

  console.log('All Seeding completed!');
}

main()
  .catch(e => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

