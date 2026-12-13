import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import type { Storefront } from '../../../domain/interfaces/storefront.interface';
import { storefrontDataSchema } from '../../../application/dto/storefront-data.schema';

export class StorefrontResponse extends ApiSuccessResponse<Storefront> {
  constructor(data: Storefront) {
    super(data, 'Vitrine consultada com sucesso.', HttpStatus.OK, storefrontDataSchema);
  }
}
