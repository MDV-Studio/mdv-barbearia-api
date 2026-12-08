export const UNIT_OF_WORK = Symbol('UNIT_OF_WORK');

/**
 * Porta para coordenação de transações atômicas com isolamento multi-tenant (RLS).
 */
export interface UnitOfWork {
  runInTenantTransaction<TResult>(
    tenantId: string,
    work: () => Promise<TResult>,
  ): Promise<TResult>;
  runInTransaction<TResult>(work: () => Promise<TResult>): Promise<TResult>;
}
