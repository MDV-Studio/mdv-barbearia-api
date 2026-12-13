import { Body, Controller, Header, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import { Public } from '../../../../../shared/presentation/http/decorators';
import { ConfirmPasswordResetCommand } from '../../../application/commands/confirm-password-reset.command';
import { RequestPasswordResetCommand } from '../../../application/commands/request-password-reset.command';
import { ConfirmPasswordResetUseCase } from '../../../application/use-cases/confirm-password-reset.use-case';
import { RequestPasswordResetUseCase } from '../../../application/use-cases/request-password-reset.use-case';
import { PasswordResetResponse } from '../responses/password-reset.response';

@Public()
@Controller('auth/password-reset')
export class PasswordResetController {
  constructor(
    private readonly requestReset: RequestPasswordResetUseCase,
    private readonly confirmReset: ConfirmPasswordResetUseCase,
  ) {}

  @Post('request')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async request(@Body() body: unknown, @Ip() ip: string) {
    await this.requestReset.execute(new RequestPasswordResetCommand(body), ip);
    return new PasswordResetResponse('Se a conta estiver ativa, você receberá o link de recuperação por e-mail.');
  }

  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async confirm(@Body() body: unknown) {
    await this.confirmReset.execute(new ConfirmPasswordResetCommand(body));
    return new PasswordResetResponse('Senha atualizada. Entre novamente no painel.');
  }
}
