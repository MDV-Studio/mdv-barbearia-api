import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import { userInviteDataSchema, type UserInviteData } from '../schemas';

export class UserInviteResponse extends ApiSuccessResponse<UserInviteData> {
  constructor(
    data: UserInviteData,
    message = 'Convite criado com sucesso.',
  ) {
    super(data, message, HttpStatus.CREATED, userInviteDataSchema);
  }
}
