import type { Customer } from '../entities/customer.entity';
import type { CustomerHistory } from '../interfaces/customer-history.interface';
import type { CustomerRegistration } from '../interfaces/customer-registration.interface';
import type { CustomerUpdate } from '../interfaces/customer-update.interface';

export const CUSTOMER_REPOSITORY = Symbol('CUSTOMER_REPOSITORY');

export interface CustomerRepository {
  findOrCreate(tenantId: string, input: CustomerRegistration, consentSource: string): Promise<Customer>;
  list(tenantId: string, search?: string): Promise<Customer[]>;
  findById(tenantId: string, id: string): Promise<Customer | null>;
  findByPhone(tenantId: string, phoneE164: string): Promise<Customer | null>;
  history(tenantId: string, id: string, professionalId?: string): Promise<CustomerHistory>;
  update(tenantId: string, id: string, input: CustomerUpdate): Promise<Customer | null>;
}
