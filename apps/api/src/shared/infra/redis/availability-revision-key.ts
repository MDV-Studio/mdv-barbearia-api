export function availabilityRevisionKey(tenantId: string, professionalId: string): string {
  return `availability_revision:${tenantId}:${professionalId}`;
}
