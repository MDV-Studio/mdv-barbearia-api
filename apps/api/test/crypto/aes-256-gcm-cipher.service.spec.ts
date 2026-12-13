import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ConfigService } from '@nestjs/config';
import { Aes256GcmCipherService } from '../../src/shared/infra/crypto/aes-256-gcm-cipher.service';

function createCipher(): Aes256GcmCipherService {
  const config = {
    get<T>(): T {
      return '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef' as T;
    },
  } as unknown as ConfigService;

  return new Aes256GcmCipherService(config);
}

describe('Aes256GcmCipherService', () => {
  it('encrypts with random IVs and decrypts back to original secret', () => {
    const cipher = createCipher();
    const secret = 'EAAG_WHATSAPP_PERMANENT_TOKEN_123456';

    const first = cipher.encrypt(secret);
    const second = cipher.encrypt(secret);

    assert.notEqual(first, second);
    assert.equal(cipher.decrypt(first), secret);
    assert.equal(cipher.decrypt(second), secret);
  });

  it('throws when ciphertext or auth tag is tampered', () => {
    const cipher = createCipher();
    const encrypted = cipher.encrypt('top-secret-token');
    const [iv, tag, payload] = encrypted.split(':');
    const tampered = `${iv}:${tag}:${payload.slice(0, -2)}AA`;

    assert.throws(() => cipher.decrypt(tampered));
  });
});
