export const CUSTOMER_OPT_OUT_REPOSITORY = Symbol(
  'CUSTOMER_OPT_OUT_REPOSITORY',
);

export interface CustomerOptOutRepository {
  isOptedIn(tenantId: string, phoneE164: string): Promise<boolean>;
  markOptedOut(tenantId: string, phoneE164: string): Promise<void>;
}
