import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ListPublicSlugsUseCase } from '../../src/modules/public-booking/application/use-cases/list-public-slugs.use-case';
import type { PublicBookingRepository } from '../../src/modules/public-booking/domain/repositories/public-booking.repository';
import { PublicSlugsResponse } from '../../src/modules/public-booking/presentation/http/responses/public-slugs.response';

describe('ListPublicSlugsUseCase', () => {
  it('returns active slugs wrapped in ApiSuccessResponse', async () => {
    const repo = {
      listActiveSlugs: async () => ['almir-barber', 'barbearia-ponta-verde'],
    } as unknown as PublicBookingRepository;

    const useCase = new ListPublicSlugsUseCase(repo);
    const data = await useCase.execute();
    const response = new PublicSlugsResponse(data);

    assert.equal(response.status, 200);
    assert.deepEqual(response.data, {
      slugs: ['almir-barber', 'barbearia-ponta-verde'],
    });
  });
});
