import { Controller, Get } from '@nestjs/common';
import { Public } from '../../../../../shared/presentation/http/decorators';
import { ListPublicSlugsUseCase } from '../../../application/use-cases/list-public-slugs.use-case';
import { PublicSlugsResponse } from '../responses/public-slugs.response';

@Public()
@Controller('public')
export class PublicSlugsController {
  constructor(private readonly listPublicSlugs: ListPublicSlugsUseCase) {}

  @Get('slugs')
  async list(): Promise<PublicSlugsResponse> {
    return new PublicSlugsResponse(await this.listPublicSlugs.execute());
  }
}
