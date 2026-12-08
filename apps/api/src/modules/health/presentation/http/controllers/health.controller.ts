import { Controller, Get } from '@nestjs/common';
import { Public } from '../../../../../shared/presentation/http/decorators';
import { HealthCheckResponse } from '../responses';

@Controller('health')
export class HealthController {
  @Public()
  @Get()
  check(): HealthCheckResponse {
    return new HealthCheckResponse({
      status: 'ok',
      service: 'barber-saas-api',
      timestamp: new Date().toISOString(),
    });
  }
}
