import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuditLogEntry } from '../../domain/interfaces';
import type { AuditLogger } from '../../domain/ports';
import { PrismaService } from './prisma.service';

@Injectable()
export class PrismaAuditLogger implements AuditLogger {
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditLogEntry): Promise<void> {
    await this.prisma.client.auditLog.create({
      data: {
        tenantId: entry.tenantId,
        userId: entry.userId ?? null,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId,
        before: entry.before
          ? (entry.before as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        after: entry.after
          ? (entry.after as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
  }
}
