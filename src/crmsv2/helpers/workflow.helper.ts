import { BadRequestException } from '@nestjs/common';
import { isValidTransition } from '../constants/crmsv2-status-machine.constant';

export function validateTransition(currentStatus: string, targetStatus: string): void {
  if (!isValidTransition(currentStatus, targetStatus)) {
    throw new BadRequestException(
      `Cannot transition from '${currentStatus}' to '${targetStatus}'`,
    );
  }
}

export function canCancel(status: string): boolean {
  return !['CLOSED', 'CANCELLED'].includes(status);
}
