import { UserRole } from '@mdv-barbearia-api/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import type { Coupon } from '@prisma/client';
import { z } from 'zod';
import { DomainErrorCode, Permission } from '../../shared/domain/enums';
import { DomainError, ResourceNotFoundError } from '../../shared/domain/errors';

class CouponValidationError extends DomainError {
  constructor(message: string) {
    super(DomainErrorCode.VALIDATION_ERROR, message);
  }
}

class CouponConflictError extends DomainError {
  constructor(message: string) {
    super(DomainErrorCode.CONFLICT, message);
  }
}
import type { AuthenticatedUser } from '../../shared/domain/interfaces';
import { UNIT_OF_WORK, type UnitOfWork } from '../../shared/domain/ports';
import { PrismaService } from '../../shared/infra/prisma/prisma.service';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../../shared/presentation/http/decorators';
import { ApiSuccessResponse } from '../../shared/presentation/http/responses';
import {
  computeCouponStatus,
  generateCouponCode,
} from './domain/coupon-helpers';

const timeSchema = z.string().regex(/^\d{2}:\d{2}$/, 'Informe o horário no formato HH:mm.');
const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.');

const couponCreateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{3,20}$/, 'Use apenas letras e números (3 a 20 caracteres).')
      .optional()
      .or(z.literal('').transform(() => undefined)),
    kind: z.enum(['percent', 'fixed']),
    value: z.number().int().positive(),
    startsOn: dateKeySchema,
    endsOn: dateKeySchema,
    startsTime: timeSchema.optional().default('00:00'),
    endsTime: timeSchema.optional().default('23:59'),
    serviceIds: z.array(z.string().uuid()).min(1).nullable().optional().default(null),
    maxUses: z.number().int().min(1).nullable().optional().default(null),
    oncePerCustomer: z.boolean().optional().default(true),
    paused: z.boolean().optional().default(false),
    title: z
      .string()
      .trim()
      .max(40)
      .nullable()
      .optional()
      .transform((v) => (v ? v : null)),
    color: z.enum(['wine', 'black', 'blue', 'green']).optional().default('wine'),
  })
  .refine((c) => (c.kind === 'percent' ? c.value <= 90 : c.value >= 100), {
    message: 'Percentual até 90% ou valor a partir de R$ 1,00.',
    path: ['value'],
  });

const couponUpdateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{3,20}$/)
      .optional(),
    kind: z.enum(['percent', 'fixed']).optional(),
    value: z.number().int().positive().optional(),
    startsOn: dateKeySchema.optional(),
    endsOn: dateKeySchema.optional(),
    startsTime: timeSchema.optional(),
    endsTime: timeSchema.optional(),
    serviceIds: z.array(z.string().uuid()).min(1).nullable().optional(),
    maxUses: z.number().int().min(1).nullable().optional(),
    oncePerCustomer: z.boolean().optional(),
    paused: z.boolean().optional(),
    title: z
      .string()
      .trim()
      .max(40)
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? undefined : v || null)),
    color: z.enum(['wine', 'black', 'blue', 'green']).optional(),
  });

function toMaceioParts(date: Date): { dateKey: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Maceio',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return {
    dateKey: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

function fromMaceioWallTime(dateKey: string, time: string): Date {
  return new Date(`${dateKey}T${time}:00-03:00`);
}

function serializeCoupon(coupon: Coupon) {
  const startLocal = toMaceioParts(coupon.startsAt);
  const endLocal = toMaceioParts(coupon.endsAt);
  return {
    id: coupon.id,
    code: coupon.code,
    kind: coupon.kind as 'percent' | 'fixed',
    value: coupon.value,
    starts_on: startLocal.dateKey,
    ends_on: endLocal.dateKey,
    starts_time: startLocal.time,
    ends_time: endLocal.time,
    starts_at: coupon.startsAt.toISOString(),
    ends_at: coupon.endsAt.toISOString(),
    service_ids: coupon.serviceIds.length > 0 ? coupon.serviceIds : null,
    max_uses: coupon.maxUses,
    uses: coupon.uses,
    discount_given_cents: coupon.discountGivenCents,
    once_per_customer: coupon.oncePerCustomer,
    paused: coupon.paused,
    title: coupon.title,
    color: coupon.color as 'wine' | 'black' | 'blue' | 'green',
    status: computeCouponStatus(coupon),
  };
}

@Controller('admin/coupons')
export class CouponsAdminController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  @Get()
  @Roles(UserRole.OWNER, UserRole.RECEPTION)
  async list(@CurrentUser() user: AuthenticatedUser) {
    const rows = await this.unitOfWork.runInTenantTransaction(
      user.tenantId,
      () =>
        this.prisma.client.coupon.findMany({
          where: { tenantId: user.tenantId },
          orderBy: { createdAt: 'desc' },
        }),
    );

    return new ApiSuccessResponse(
      { coupons: rows.map(serializeCoupon) },
      'Cupons listados com sucesso.',
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.CATALOG_MANAGE)
  async create(@CurrentUser() user: AuthenticatedUser, @Body() body: unknown) {
    const parsed = couponCreateSchema.parse(body ?? {});
    const startsAt = fromMaceioWallTime(parsed.startsOn, parsed.startsTime);
    const endsAt = fromMaceioWallTime(parsed.endsOn, parsed.endsTime);

    if (endsAt.getTime() <= startsAt.getTime()) {
      throw new CouponValidationError(
        'A data e hora de expiração devem ser posteriores ao início.',
      );
    }

    const created = await this.unitOfWork.runInTenantTransaction(
      user.tenantId,
      async () => {
        let finalCode = parsed.code;

        if (!finalCode) {
          for (let attempt = 0; attempt < 6; attempt += 1) {
            const candidate = generateCouponCode(
              parsed.title,
              parsed.kind,
              parsed.value,
            );
            const exists = await this.prisma.client.coupon.findFirst({
              where: { tenantId: user.tenantId, code: candidate },
              select: { id: true },
            });
            if (!exists) {
              finalCode = candidate;
              break;
            }
          }
          if (!finalCode) {
            finalCode = generateCouponCode('CUPOM', parsed.kind, parsed.value);
          }
        } else {
          const exists = await this.prisma.client.coupon.findFirst({
            where: { tenantId: user.tenantId, code: finalCode },
            select: { id: true },
          });
          if (exists) {
            throw new CouponConflictError(
              'Já existe um cupom com esse código.',
            );
          }
        }

        return this.prisma.client.coupon.create({
          data: {
            tenantId: user.tenantId,
            code: finalCode,
            title: parsed.title,
            color: parsed.color,
            kind: parsed.kind,
            value: parsed.value,
            startsAt,
            endsAt,
            serviceIds: parsed.serviceIds ?? [],
            maxUses: parsed.maxUses,
            oncePerCustomer: parsed.oncePerCustomer,
            paused: parsed.paused,
          },
        });
      },
    );

    return new ApiSuccessResponse(
      serializeCoupon(created),
      'Cupom criado com código gerado automaticamente.',
      HttpStatus.CREATED,
    );
  }

  @Patch(':id')
  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.CATALOG_MANAGE)
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const parsed = couponUpdateSchema.parse(body ?? {});

    const updated = await this.unitOfWork.runInTenantTransaction(
      user.tenantId,
      async () => {
        const existing = await this.prisma.client.coupon.findFirst({
          where: { id, tenantId: user.tenantId },
        });
        if (!existing) {
          throw new ResourceNotFoundError('Cupom não encontrado.');
        }

        const startLocal = toMaceioParts(existing.startsAt);
        const endLocal = toMaceioParts(existing.endsAt);

        const startsAt = fromMaceioWallTime(
          parsed.startsOn ?? startLocal.dateKey,
          parsed.startsTime ?? startLocal.time,
        );
        const endsAt = fromMaceioWallTime(
          parsed.endsOn ?? endLocal.dateKey,
          parsed.endsTime ?? endLocal.time,
        );

        if (endsAt.getTime() <= startsAt.getTime()) {
          throw new CouponValidationError(
            'A data e hora de expiração devem ser posteriores ao início.',
          );
        }

        return this.prisma.client.coupon.update({
          where: { id, tenantId: user.tenantId },
          data: {
            ...(parsed.code !== undefined && existing.uses === 0
              ? { code: parsed.code }
              : {}),
            ...(parsed.title !== undefined ? { title: parsed.title } : {}),
            ...(parsed.color !== undefined ? { color: parsed.color } : {}),
            ...(parsed.kind !== undefined ? { kind: parsed.kind } : {}),
            ...(parsed.value !== undefined ? { value: parsed.value } : {}),
            startsAt,
            endsAt,
            ...(parsed.serviceIds !== undefined
              ? { serviceIds: parsed.serviceIds ?? [] }
              : {}),
            ...(parsed.maxUses !== undefined ? { maxUses: parsed.maxUses } : {}),
            ...(parsed.oncePerCustomer !== undefined
              ? { oncePerCustomer: parsed.oncePerCustomer }
              : {}),
            ...(parsed.paused !== undefined ? { paused: parsed.paused } : {}),
          },
        });
      },
    );

    return new ApiSuccessResponse(
      serializeCoupon(updated),
      'Cupom atualizado com sucesso.',
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.CATALOG_MANAGE)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.unitOfWork.runInTenantTransaction(user.tenantId, async () => {
      const existing = await this.prisma.client.coupon.findFirst({
        where: { id, tenantId: user.tenantId },
        select: { id: true },
      });
      if (!existing) {
        throw new ResourceNotFoundError('Cupom não encontrado.');
      }
      await this.prisma.client.coupon.delete({
        where: { id, tenantId: user.tenantId },
      });
    });

    return new ApiSuccessResponse({ id }, 'Cupom removido com sucesso.');
  }
}
