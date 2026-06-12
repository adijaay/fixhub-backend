import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { validateTransition } from '../helpers/workflow.helper';

@Injectable()
export class Crmsv2WorkflowGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const id = request.params?.id || request.query?.id;
    const targetStatus =
      request.body?.status || request.query?.status || request.params?.status;

    if (id && targetStatus) {
      const changeRequest = await this.prisma.cRMSv2_ChangeRequest.findUnique({
        where: { id },
        select: { status: true },
      });

      if (!changeRequest) {
        throw new NotFoundException('Change request not found');
      }

      validateTransition(changeRequest.status, targetStatus);
    }

    return true;
  }
}
