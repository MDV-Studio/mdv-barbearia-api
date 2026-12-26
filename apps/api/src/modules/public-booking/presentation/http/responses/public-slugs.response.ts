import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import {
  publicSlugsDataSchema,
  type PublicSlugsData,
} from '../schemas/public-slugs-data.schema';

export class PublicSlugsResponse extends ApiSuccessResponse<PublicSlugsData> {
  constructor(data: PublicSlugsData) {
    super(
      data,
      'Barbearias ativas consultadas com sucesso.',
      HttpStatus.OK,
      publicSlugsDataSchema,
    );
  }
}
