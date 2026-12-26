import { Module } from '@nestjs/common';
import { CouponsAdminController } from './coupons.controller';

@Module({
  controllers: [CouponsAdminController],
})
export class CouponsModule {}
