import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../../shared/infra/prisma/prisma.service';
import {
  TenantOverview,
  type TenantProfile,
  type TenantSettings,
} from '../../../domain/entities';
import type { TenantStatus } from '../../../domain/enums';
import type {
  TenantRepository,
  UpdateTenantProfileInput,
  UpdateTenantSettingsInput,
} from '../../../domain/repositories';
import { TenantProfileMapper } from '../mappers/tenant-profile.mapper';
import { TenantSettingsMapper } from '../mappers/tenant-settings.mapper';

@Injectable()
export class TenantPrismaRepository implements TenantRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findOverviewById(tenantId: string): Promise<TenantOverview | null> {
    const tenant = await this.prisma.client.tenant.findUnique({
      where: { id: tenantId },
      include: {
        profile: true,
        settings: true,
      },
    });

    if (!tenant) {
      return null;
    }

    return new TenantOverview({
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      status: tenant.status as TenantStatus,
      timezone: tenant.timezone,
      trialEndsAt: tenant.trialEndsAt,
      profile: tenant.profile
        ? TenantProfileMapper.toDomain(tenant.profile)
        : null,
      settings: tenant.settings
        ? TenantSettingsMapper.toDomain(tenant.settings)
        : null,
    });
  }

  async findSettingsByTenantId(
    tenantId: string,
  ): Promise<TenantSettings | null> {
    const settings = await this.prisma.client.tenantSettings.findUnique({
      where: { tenantId },
    });

    return settings ? TenantSettingsMapper.toDomain(settings) : null;
  }

  async upsertProfile(
    tenantId: string,
    input: UpdateTenantProfileInput,
  ): Promise<TenantProfile> {
    const data: Prisma.TenantProfileUncheckedUpdateInput = {
      description: input.description,
      address: input.address,
      city: input.city,
      state: input.state,
      postalCode: input.postalCode,
      latitude: input.latitude,
      longitude: input.longitude,
      whatsappNumber: input.whatsappNumber,
      instagramUrl: input.instagramUrl,
      otherLinks:
        input.otherLinks === undefined
          ? undefined
          : input.otherLinks === null
            ? Prisma.JsonNull
            : (input.otherLinks as Prisma.InputJsonValue),
      openingHours:
        input.openingHours === undefined
          ? undefined
          : input.openingHours === null
            ? Prisma.JsonNull
            : (input.openingHours as Prisma.InputJsonValue),
      logoUrl: input.logoUrl,
      coverUrl: input.coverUrl,
      gallery:
        input.gallery === undefined
          ? undefined
          : input.gallery === null
            ? Prisma.JsonNull
            : (input.gallery as Prisma.InputJsonValue),
    };

    const updated = await this.prisma.client.tenantProfile.upsert({
      where: { tenantId },
      create: {
        tenantId,
        description: input.description ?? null,
        address: input.address ?? null,
        city: input.city ?? null,
        state: input.state ?? null,
        postalCode: input.postalCode ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        whatsappNumber: input.whatsappNumber ?? null,
        instagramUrl: input.instagramUrl ?? null,
        otherLinks: input.otherLinks
          ? (input.otherLinks as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        openingHours: input.openingHours
          ? (input.openingHours as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        logoUrl: input.logoUrl ?? null,
        coverUrl: input.coverUrl ?? null,
        gallery: input.gallery
          ? (input.gallery as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
      update: data,
    });

    return TenantProfileMapper.toDomain(updated);
  }

  async upsertSettings(
    tenantId: string,
    input: UpdateTenantSettingsInput,
  ): Promise<TenantSettings> {
    const updated = await this.prisma.client.tenantSettings.upsert({
      where: { tenantId },
      create: {
        tenantId,
        defaultPrepayDiscountPercent: input.defaultPrepayDiscountPercent ?? 0,
        prepayDiscountMethods: input.prepayDiscountMethods ?? ['pix'],
        prepayDiscountPixPercent: input.prepayDiscountPixPercent ?? null,
        holdMinutes: input.holdMinutes ?? 10,
        counterPixExpiresMinutes: input.counterPixExpiresMinutes ?? 15,
        minNoticeMinutes: input.minNoticeMinutes ?? 30,
        maxAdvanceDays: input.maxAdvanceDays ?? 30,
        cancelDeadlineHours: input.cancelDeadlineHours ?? 4,
        lateCancelPolicy: input.lateCancelPolicy ?? 'retain_full',
        requirePaymentToComplete: input.requirePaymentToComplete ?? false,
        receptionManualDiscountLimitCents: input.receptionManualDiscountLimitCents,
        commissionBase: input.commissionBase ?? 'gross_after_discount',
        marginAlertPercent: input.marginAlertPercent ?? null,
      },
      update: {
        defaultPrepayDiscountPercent: input.defaultPrepayDiscountPercent,
        prepayDiscountMethods: input.prepayDiscountMethods,
        prepayDiscountPixPercent: input.prepayDiscountPixPercent,
        holdMinutes: input.holdMinutes,
        counterPixExpiresMinutes: input.counterPixExpiresMinutes,
        minNoticeMinutes: input.minNoticeMinutes,
        maxAdvanceDays: input.maxAdvanceDays,
        cancelDeadlineHours: input.cancelDeadlineHours,
        lateCancelPolicy: input.lateCancelPolicy,
        requirePaymentToComplete: input.requirePaymentToComplete,
        receptionManualDiscountLimitCents: input.receptionManualDiscountLimitCents,
        commissionBase: input.commissionBase,
        marginAlertPercent: input.marginAlertPercent,
      },
    });

    return TenantSettingsMapper.toDomain(updated);
  }
}
