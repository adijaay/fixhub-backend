import { PrismaService } from 'src/prisma';

export async function generateRequestNumber(prisma: PrismaService): Promise<string> {
  const now = new Date();
  const year = now.getFullYear().toString();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const prefix = `CRMSV2-${year}${month}-`;

  const lastRecord = await prisma.cRMSv2_ChangeRequest.findFirst({
    where: {
      requestNumber: { startsWith: prefix },
    },
    orderBy: { requestNumber: 'desc' },
    select: { requestNumber: true },
  });

  let nextSeq = 1;
  if (lastRecord) {
    const lastSeq = parseInt(lastRecord.requestNumber.split('-').pop() || '0', 10);
    nextSeq = lastSeq + 1;
  }

  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}
