import type {
  Professional as PrismaProfessional,
  ProfessionalService as PrismaProfessionalService,
  TimeOff as PrismaTimeOff,
  WorkingHour as PrismaWorkingHour,
} from '@prisma/client';
import {
  Professional,
  ProfessionalServiceLink,
  TimeOffEntry,
  WorkingHourEntry,
} from '../../../domain/entities';

export class StaffMapper {
  static professionalToDomain(raw: PrismaProfessional): Professional {
    return new Professional({
      id: raw.id,
      tenantId: raw.tenantId,
      name: raw.name,
      bio: raw.bio,
      photoUrl: raw.photoUrl,
      active: raw.active,
      sortOrder: raw.sortOrder,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  }

  static serviceLinkToDomain(
    raw: PrismaProfessionalService,
  ): ProfessionalServiceLink {
    return new ProfessionalServiceLink({
      id: raw.id,
      tenantId: raw.tenantId,
      professionalId: raw.professionalId,
      serviceId: raw.serviceId,
      durationOverrideMin: raw.durationOverrideMin,
      priceOverrideCents: raw.priceOverrideCents,
    });
  }

  static workingHourToDomain(raw: PrismaWorkingHour): WorkingHourEntry {
    return new WorkingHourEntry({
      id: raw.id,
      tenantId: raw.tenantId,
      professionalId: raw.professionalId,
      weekday: raw.weekday,
      startTime: raw.startTime,
      endTime: raw.endTime,
      breakStart: raw.breakStart,
      breakEnd: raw.breakEnd,
    });
  }

  static timeOffToDomain(raw: PrismaTimeOff): TimeOffEntry {
    return new TimeOffEntry({
      id: raw.id,
      tenantId: raw.tenantId,
      professionalId: raw.professionalId,
      startsAt: raw.startsAt,
      endsAt: raw.endsAt,
      reason: raw.reason,
      createdAt: raw.createdAt,
    });
  }
}
