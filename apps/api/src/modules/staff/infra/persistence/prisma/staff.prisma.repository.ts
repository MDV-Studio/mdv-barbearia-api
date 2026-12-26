import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import type {
  Professional,
  ProfessionalServiceLink,
  TimeOffEntry,
  WorkingHourEntry,
} from '../../../domain/entities';
import type {
  CreateProfessionalRecordInput,
  CreateTimeOffRecordInput,
  ReplaceProfessionalServiceItem,
  ReplaceWorkingHourItem,
  StaffRepository,
  UpdateProfessionalRecordInput,
} from '../../../domain/repositories';
import { StaffMapper } from '../mappers/staff.mapper';

@Injectable()
export class StaffPrismaRepository implements StaffRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAllProfessionals(
    tenantId: string,
    includeInactive: boolean,
  ): Promise<Professional[]> {
    const rows = await this.prisma.client.professional.findMany({
      where: {
        tenantId,
        ...(includeInactive ? {} : { active: true }),
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return rows.map((row) => StaffMapper.professionalToDomain(row));
  }

  async findProfessionalById(
    tenantId: string,
    professionalId: string,
  ): Promise<Professional | null> {
    const row = await this.prisma.client.professional.findFirst({
      where: {
        id: professionalId,
        tenantId,
      },
    });

    return row ? StaffMapper.professionalToDomain(row) : null;
  }

  async createProfessional(
    input: CreateProfessionalRecordInput,
  ): Promise<Professional> {
    const created = await this.prisma.client.professional.create({
      data: {
        tenantId: input.tenantId,
        name: input.name,
        bio: input.bio,
        photoUrl: input.photoUrl,
        active: input.active,
        sortOrder: input.sortOrder,
      },
    });

    return StaffMapper.professionalToDomain(created);
  }

  async updateProfessional(
    tenantId: string,
    professionalId: string,
    input: UpdateProfessionalRecordInput,
  ): Promise<Professional> {
    const updated = await this.prisma.client.professional.update({
      where: {
        id: professionalId,
        tenantId,
      },
      data: {
        name: input.name,
        bio: input.bio,
        photoUrl: input.photoUrl,
        active: input.active,
        sortOrder: input.sortOrder,
      },
    });

    return StaffMapper.professionalToDomain(updated);
  }

  async replaceProfessionalServices(
    tenantId: string,
    professionalId: string,
    items: readonly ReplaceProfessionalServiceItem[],
  ): Promise<ProfessionalServiceLink[]> {
    await this.prisma.client.professionalService.deleteMany({
      where: {
        tenantId,
        professionalId,
      },
    });

    if (items.length === 0) {
      return [];
    }

    await this.prisma.client.professionalService.createMany({
      data: items.map((item) => ({
        tenantId,
        professionalId,
        serviceId: item.serviceId,
        durationOverrideMin: item.durationOverrideMin,
        priceOverrideCents: item.priceOverrideCents,
      })),
    });

    const saved = await this.prisma.client.professionalService.findMany({
      where: {
        tenantId,
        professionalId,
      },
    });

    return saved.map((row) => StaffMapper.serviceLinkToDomain(row));
  }

  async replaceWorkingHours(
    tenantId: string,
    professionalId: string,
    items: readonly ReplaceWorkingHourItem[],
  ): Promise<WorkingHourEntry[]> {
    await this.prisma.client.workingHour.deleteMany({
      where: {
        tenantId,
        professionalId,
      },
    });

    if (items.length === 0) {
      return [];
    }

    await this.prisma.client.workingHour.createMany({
      data: items.map((item) => ({
        tenantId,
        professionalId,
        weekday: item.weekday,
        startTime: item.startTime,
        endTime: item.endTime,
        breakStart: item.breakStart,
        breakEnd: item.breakEnd,
      })),
    });

    const saved = await this.prisma.client.workingHour.findMany({
      where: {
        tenantId,
        professionalId,
      },
      orderBy: { weekday: 'asc' },
    });

    return saved.map((row) => StaffMapper.workingHourToDomain(row));
  }

  async listTimeOffs(
    tenantId: string,
    professionalId: string,
    range?: { from?: Date; to?: Date },
  ): Promise<TimeOffEntry[]> {
    const rows = await this.prisma.client.timeOff.findMany({
      where: {
        tenantId,
        professionalId,
        ...(range?.from ? { endsAt: { gt: range.from } } : {}),
        ...(range?.to ? { startsAt: { lt: range.to } } : {}),
      },
      orderBy: { startsAt: 'asc' },
    });

    return rows.map((row) => StaffMapper.timeOffToDomain(row));
  }

  async createTimeOff(input: CreateTimeOffRecordInput): Promise<TimeOffEntry> {
    const created = await this.prisma.client.timeOff.create({
      data: {
        tenantId: input.tenantId,
        professionalId: input.professionalId,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        reason: input.reason,
      },
    });

    return StaffMapper.timeOffToDomain(created);
  }

  async deleteTimeOff(
    tenantId: string,
    professionalId: string,
    timeOffId: string,
  ): Promise<boolean> {
    const result = await this.prisma.client.timeOff.deleteMany({
      where: {
        id: timeOffId,
        tenantId,
        professionalId,
      },
    });

    return result.count > 0;
  }
}
