import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:3123',
];

export function buildCorsOptions(rawOrigins?: string): CorsOptions {
  const allowedOrigins = (rawOrigins ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  const origins =
    allowedOrigins.length > 0 ? allowedOrigins : DEFAULT_DEV_ORIGINS;

  return {
    origin: (origin, callback) => {
      if (!origin || origins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`Origin não permitida pelo CORS: ${origin}`), false);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'X-Correlation-Id',
    ],
    exposedHeaders: ['X-Correlation-Id'],
    maxAge: 86400,
  };
}
