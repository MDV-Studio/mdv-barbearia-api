import * as assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { UserRole } from '@mdv-barbearia-api/shared';
import { GetBarberDashboardCommand } from '../../src/modules/reports/application/commands';
import { GetBarberDashboardUseCase } from '../../src/modules/reports/application/use-cases';
import { MetricsSource, ReportPeriod } from '../../src/modules/reports/domain/enums';
import type { MetricsCacheGateway } from '../../src/modules/reports/domain/gateways';
import type { BarberDashboardMetrics } from '../../src/modules/reports/domain/interfaces';
import type { ReportsMetricsRepository } from '../../src/modules/reports/domain/repositories';
import { Permission } from '../../src/shared/domain/enums';
import { ForbiddenError } from '../../src/shared/domain/errors';
import type { AuthenticatedUser } from '../../src/shared/domain/interfaces';
import type { UnitOfWork } from '../../src/shared/domain/ports';

describe('GetBarberDashboardUseCase', () => {
  it('blocks professional from querying another professional metrics (RBAC scope)', async () => {
    const tenantId = randomUUID();
    const myProfessionalId = randomUUID();
    const otherProfessionalId = randomUUID();

    const unitOfWork: UnitOfWork = {
      async runInTenantTransaction(_id, work) {
        return work();
      },
      async runInTransaction(work) {
        return work();
      },
    };

    const repository = {} as ReportsMetricsRepository;
    const cache: MetricsCacheGateway = {
      async getDashboardMetrics() {
        return null;
      },
      async setDashboardMetrics() {},
    };

    const useCase = new GetBarberDashboardUseCase(unitOfWork, repository, cache);

    const professionalActor: AuthenticatedUser = {
      userId: randomUUID(),
      tenantId,
      role: UserRole.PROFESSIONAL,
      professionalId: myProfessionalId,
      canRegisterPayments: false,
      permissions: [Permission.REPORT_READ_OWN_COMMISSIONS],
    };

    await assert.rejects(
      () =>
        useCase.execute(
          professionalActor,
          new GetBarberDashboardCommand({
            period: ReportPeriod.DAY,
            professionalId: otherProfessionalId,
          }),
        ),
      ForbiddenError,
    );
  });

  it('returns cached snapshot without hitting database on cache hit', async () => {
    const tenantId = randomUUID();
    let dbCalled = false;

    const cachedSnapshot: BarberDashboardMetrics = {
      tenantId,
      professionalId: null,
      period: ReportPeriod.DAY,
      timezone: 'America/Maceio',
      rangeStart: '2026-12-09T03:00:00.000Z',
      rangeEnd: '2026-12-10T03:00:00.000Z',
      generatedAt: '2026-12-09T12:00:00.000Z',
      source: MetricsSource.CACHE,
      summary: {
        clientsServedCount: 7,
        appointmentsCompletedCount: 7,
        cutsCount: 9,
        grossRevenueCents: 42000,
        discountsCents: 2000,
        feesCents: 500,
        netProfitCents: 41500,
        pendingReviewCents: 0,
        averageTicketCents: 6000,
      },
      timeline: [],
      topServices: [],
      revenueByChannel: [],
      revenueByMethod: [],
    };

    const unitOfWork: UnitOfWork = {
      async runInTenantTransaction(_id, work) {
        dbCalled = true;
        return work();
      },
      async runInTransaction(work) {
        return work();
      },
    };

    const repository = {} as ReportsMetricsRepository;
    const cache: MetricsCacheGateway = {
      async getDashboardMetrics() {
        return cachedSnapshot;
      },
      async setDashboardMetrics() {},
    };

    const useCase = new GetBarberDashboardUseCase(unitOfWork, repository, cache);

    const ownerActor: AuthenticatedUser = {
      userId: randomUUID(),
      tenantId,
      role: UserRole.OWNER,
      professionalId: null,
      canRegisterPayments: true,
      permissions: Object.values(Permission),
    };

    const result = await useCase.execute(
      ownerActor,
      new GetBarberDashboardCommand({ period: ReportPeriod.DAY }),
    );

    assert.equal(dbCalled, false);
    assert.equal(result.source, MetricsSource.CACHE);
    assert.equal(result.summary.clientsServedCount, 7);
    assert.equal(result.summary.netProfitCents, 41500);
  });
});
