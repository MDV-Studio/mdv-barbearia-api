import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Carrega apps/api/.env (prioridade) e .env da raiz do repositório, igual ao ConfigModule do NestJS
const envCandidates = [
  resolve(import.meta.dirname, '..', 'apps', 'api', '.env'),
  resolve(import.meta.dirname, '..', '.env'),
];
for (const envPath of envCandidates) {
  try {
    const raw = readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      const key = match[1];
      const value = match[2].replace(/^["']|["']$/g, '').trim();
      if (!process.env[key] && value) process.env[key] = value;
    }
  } catch {
    // segue para o próximo arquivo candidato
  }
}

const webhookUrl = (
  process.env.DISCORD_LOG_WEBHOOK_URL ||
  process.env.DISCORD_WEBHOOK_URL ||
  ''
).trim();

if (!webhookUrl) {
  console.error(
    '❌ Nenhum webhook configurado!\n' +
      'Preencha DISCORD_WEBHOOK_URL (ou DISCORD_LOG_WEBHOOK_URL) em:\n' +
      `  ${envCandidates[0]}\n` +
      'ou:\n' +
      `  ${envCandidates[1]}\n\n` +
      'Exemplo:\n' +
      '  DISCORD_WEBHOOK_URL="https://discord.com/api/webhooks/SEU_ID/SEU_TOKEN"\n' +
      'Depois execute novamente:\n' +
      '  node postman/test-discord-logs.mjs',
  );
  process.exit(1);
}

const samples = [
  {
    level: 'INFO',
    emoji: '📘',
    color: 0x3498db,
    category: 'backend',
    context: 'DiscordLogTest',
    message: 'Conexão com o servidor de testes do Discord estabelecida com sucesso!',
    method: 'POST',
    path: '/api/v1/admin/observability/discord-test',
    statusCode: 200,
    durationMs: 42,
  },
  {
    level: 'WARN',
    emoji: '⚠️',
    color: 0xf1c40f,
    category: 'http',
    context: 'GlobalExceptionFilter',
    message: 'Exemplo de aviso: tentativa de acesso a horário já ocupado (SLOT_UNAVAILABLE).',
    method: 'POST',
    path: '/api/v1/public/demo-barber/bookings',
    statusCode: 409,
    durationMs: 85,
  },
  {
    level: 'ERROR',
    emoji: '🟠',
    color: 0xe67e22,
    category: 'infra',
    context: 'PaymentsService',
    message: 'Exemplo de erro: falha simulada de timeout ao consultar gateway externo.',
    method: 'POST',
    path: '/api/v1/admin/appointments/demo/payments/counter-pix',
    statusCode: 502,
    durationMs: 4012,
  },
  {
    level: 'FATAL',
    emoji: '🚨',
    color: 0xed4245,
    category: 'infra',
    context: 'GlobalExceptionFilter',
    message: 'Exemplo crítico: alerta imediato para erros 500 ou eventos de segurança.',
    method: 'GET',
    path: '/api/v1/admin/reports/dashboard',
    statusCode: 500,
    durationMs: 120,
  },
];

console.log('=== ENVIANDO LOGS DE TESTE PARA O DISCORD ===');

for (const sample of samples) {
  const payload = {
    username: 'MDV Barbearia Logs',
    embeds: [
      {
        title: `${sample.emoji} [${sample.level}] ${sample.context}`,
        description: sample.message,
        color: sample.color,
        fields: [
          { name: 'Ambiente', value: `\`${process.env.NODE_ENV ?? 'development'}\``, inline: true },
          { name: 'Nível', value: `\`${sample.level}\``, inline: true },
          { name: 'Categoria', value: `\`${sample.category}\``, inline: true },
          { name: 'HTTP Status', value: `\`${sample.statusCode}\``, inline: true },
          { name: 'Latência', value: `\`${sample.durationMs}ms\``, inline: true },
          { name: 'Endpoint', value: `\`${sample.method} ${sample.path}\``, inline: false },
        ],
        footer: { text: `mdv-barbearia-api • teste automatizado` },
        timestamp: new Date().toISOString(),
      },
    ],
  };

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(5000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error(`✖ Falha ao enviar [${sample.level}] (HTTP ${res.status}): ${body}`);
    process.exit(1);
  }

  console.log(`✔ Log [${sample.level}] enviado ao Discord (HTTP ${res.status})`);
  // Pequeno espaçamento para respeitar rate limit do Discord
  await new Promise((r) => setTimeout(r, 450));
}

console.log('\n🎉 Todos os 4 logs de teste foram enviados! Confira o canal no seu servidor do Discord.');
