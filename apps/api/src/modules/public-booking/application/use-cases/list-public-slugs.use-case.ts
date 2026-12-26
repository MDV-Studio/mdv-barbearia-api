import { Inject, Injectable } from '@nestjs/common';
import {
  PUBLIC_BOOKING_REPOSITORY,
  type PublicBookingRepository,
} from '../../domain/repositories/public-booking.repository';

@Injectable()
export class ListPublicSlugsUseCase {
  constructor(
    @Inject(PUBLIC_BOOKING_REPOSITORY)
    private readonly repository: PublicBookingRepository,
  ) {}

  async execute(): Promise<{ slugs: string[] }> {
    const slugs = await this.repository.listActiveSlugs();
    return { slugs };
  }
}
