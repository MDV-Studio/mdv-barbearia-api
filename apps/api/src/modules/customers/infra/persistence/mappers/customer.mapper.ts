import type { Customer as CustomerRow } from '@prisma/client';
import type { Customer } from '../../../domain/entities/customer.entity';

export class CustomerMapper {
  static toDomain(row: CustomerRow): Customer {
    return {
      id: row.id,
      name: row.name,
      phoneE164: row.phoneE164,
      email: row.email,
      birthday: row.birthday?.toISOString().slice(0, 10) ?? null,
      notes: row.notes,
      whatsappOptIn: row.whatsappOptIn,
      optInAt: row.optInAt?.toISOString() ?? null,
      optOutAt: row.optOutAt?.toISOString() ?? null,
      optInSource: row.optInSource,
    };
  }
}
