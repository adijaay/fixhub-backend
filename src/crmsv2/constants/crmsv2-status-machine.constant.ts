export const CRMSv2_STATUS_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['IN_REVIEW', 'CANCELLED'],
  IN_REVIEW: ['IN_APPROVAL', 'REJECTED', 'CANCELLED'],
  IN_APPROVAL: ['IN_PROGRESS', 'REJECTED', 'CANCELLED'],
  IN_PROGRESS: ['TESTING', 'CANCELLED'],
  TESTING: ['IMPLEMENTED', 'CANCELLED'],
  IMPLEMENTED: ['CANCELLED'], // CLOSED handled by auto-close cron
  CLOSED: [],
  CANCELLED: [],
};

export function isValidTransition(from: string, to: string): boolean {
  const allowed = CRMSv2_STATUS_TRANSITIONS[from];
  return allowed ? allowed.includes(to) : false;
}
