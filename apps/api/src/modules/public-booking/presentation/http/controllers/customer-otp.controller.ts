import { Body, Controller, Header, HttpCode, HttpStatus, Ip, Param, Post } from '@nestjs/common';
import { Public } from '../../../../../shared/presentation/http/decorators';
import { RequestCustomerOtpCommand } from '../../../application/commands/request-customer-otp.command';
import { VerifyCustomerOtpCommand } from '../../../application/commands/verify-customer-otp.command';
import { RequestCustomerOtpUseCase } from '../../../application/use-cases/request-customer-otp.use-case';
import { VerifyCustomerOtpUseCase } from '../../../application/use-cases/verify-customer-otp.use-case';
import { CustomerOtpRequestedResponse } from '../responses/customer-otp-requested.response';
import { CustomerOtpTokenResponse } from '../responses/customer-otp-token.response';

@Public()
@Controller('public/:slug/otp')
export class CustomerOtpController {
  constructor(
    private readonly requestOtp: RequestCustomerOtpUseCase,
    private readonly verifyOtp: VerifyCustomerOtpUseCase,
  ) {}

  @Post('request')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async request(@Param('slug') slug: string, @Ip() ip: string, @Body() body: unknown) {
    await this.requestOtp.execute(slug, ip, new RequestCustomerOtpCommand(body));
    return new CustomerOtpRequestedResponse();
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async verify(@Param('slug') slug: string, @Body() body: unknown) {
    return new CustomerOtpTokenResponse(await this.verifyOtp.execute(slug, new VerifyCustomerOtpCommand(body)));
  }
}
