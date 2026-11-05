import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_COLUMNS = [
  { name: 'Backlog', color: '#6b7280', is_default: true },
  { name: 'To Do', color: '#003B71', is_default: false },
  { name: 'In Progress', color: '#FFD700', is_default: false },
  { name: 'Review', color: '#001F3F', is_default: false },
  { name: 'Done', color: '#002B5C', is_default: false },
];

async function seedColumns() {
  console.log('Seeding workspace columns...');

  const workspaces = await prisma.workspace.findMany({
    select: { id: true, name: true },
  });

  console.log(`Found ${workspaces.length} workspaces`);

  for (const workspace of workspaces) {
    const existingColumns = await prisma.workspaceColumn.count({
      where: { workspace_id: workspace.id },
    });

    if (existingColumns > 0) {
      console.log(`Workspace "${workspace.name}" already has columns, skipping...`);
      continue;
    }

    console.log(`Creating default columns for "${workspace.name}"...`);

    for (let i = 0; i < DEFAULT_COLUMNS.length; i++) {
      await prisma.workspaceColumn.create({
        data: {
          workspace_id: workspace.id,
          ...DEFAULT_COLUMNS[i],
          order: i,
        },
      });
    }

    console.log(`✓ Created ${DEFAULT_COLUMNS.length} columns for "${workspace.name}"`);
  }

  console.log('Column seeding completed!');
}

seedColumns()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
