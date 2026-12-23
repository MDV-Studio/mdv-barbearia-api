import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCorsOptions } from '../../src/shared/presentation/http/config/build-cors-options';

function evaluateOrigin(
  corsOptions: ReturnType<typeof buildCorsOptions>,
  origin: string | undefined,
): Promise<{ error: Error | null; allowed: boolean }> {
  return new Promise((resolve) => {
    const checker = corsOptions.origin;
    if (typeof checker !== 'function') {
      resolve({ error: null, allowed: Boolean(checker) });
      return;
    }
    checker(origin, (error, allow) => {
      resolve({ error, allowed: Boolean(allow) });
    });
  });
}

describe('buildCorsOptions', () => {
  it('enables credentials and required headers for frontend integration', () => {
    const options = buildCorsOptions('http://localhost:3000,https://mdv.app');

    assert.equal(options.credentials, true);
    assert.ok(Array.isArray(options.allowedHeaders));
    for (const header of [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'X-Correlation-Id',
    ]) {
      assert.ok(options.allowedHeaders.includes(header));
    }
    assert.ok(
      Array.isArray(options.exposedHeaders) &&
        options.exposedHeaders.includes('X-Correlation-Id'),
    );
    assert.ok(Array.isArray(options.methods) && options.methods.includes('HEAD'));
    assert.ok(options.methods.includes('OPTIONS'));
  });

  it('allows configured origins and server-to-server requests without Origin', async () => {
    const options = buildCorsOptions('http://localhost:3000,http://localhost:3123');

    assert.deepEqual(await evaluateOrigin(options, 'http://localhost:3000'), {
      error: null,
      allowed: true,
    });
    assert.deepEqual(await evaluateOrigin(options, 'http://localhost:3123'), {
      error: null,
      allowed: true,
    });
    assert.deepEqual(await evaluateOrigin(options, undefined), {
      error: null,
      allowed: true,
    });
  });

  it('rejects origins outside the allowlist', async () => {
    const options = buildCorsOptions('http://localhost:3000');

    const result = await evaluateOrigin(options, 'https://evil.example.com');
    assert.equal(result.allowed, false);
    assert.ok(result.error instanceof Error);
  });

  it('falls back to local dev origins when CORS_ORIGINS is empty', async () => {
    const options = buildCorsOptions('');

    assert.deepEqual(await evaluateOrigin(options, 'http://localhost:3000'), {
      error: null,
      allowed: true,
    });
    assert.deepEqual(await evaluateOrigin(options, 'http://127.0.0.1:3000'), {
      error: null,
      allowed: true,
    });
    assert.deepEqual(await evaluateOrigin(options, 'http://localhost:3123'), {
      error: null,
      allowed: true,
    });
  });
});
