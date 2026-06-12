export const CRMSv2_STATUS_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['SUBMITTED', 'CANCELLED'],
  SUBMITTED: ['IN_REVIEW', 'CANCELLED'],
  IN_REVIEW: ['REVIEWED', 'REJECTED', 'CANCELLED'],
  REVIEWED: ['IN_APPROVAL', 'CANCELLED'],
  IN_APPROVAL: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['IN_PROGRESS', 'CANCELLED'],
  REJECTED: ['DRAFT', 'CANCELLED'],
  IN_PROGRESS: ['TESTING', 'CANCELLED'],
  TESTING: ['IMPLEMENTED', 'CANCELLED'],
  IMPLEMENTED: ['VERIFIED', 'CANCELLED'],
  VERIFIED: ['CLOSED', 'CANCELLED'],
  CLOSED: [],
  CANCELLED: [],
};

export function isValidTransition(from: string, to: string): boolean {
  const allowed = CRMSv2_STATUS_TRANSITIONS[from];
  return allowed ? allowed.includes(to) : false;
}
