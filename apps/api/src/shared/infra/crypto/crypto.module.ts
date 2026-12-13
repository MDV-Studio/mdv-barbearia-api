import { Global, Module } from '@nestjs/common';
import { SECRETS_CIPHER } from '../../domain/ports';
import { Aes256GcmCipherService } from './aes-256-gcm-cipher.service';

@Global()
@Module({
  providers: [
    {
      provide: SECRETS_CIPHER,
      useClass: Aes256GcmCipherService,
    },
  ],
  exports: [SECRETS_CIPHER],
})
export class CryptoModule {}
