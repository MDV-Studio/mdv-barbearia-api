---
description: Arquitetura do monorepo Turborepo, fronteiras dos módulos NestJS e desacoplamento via Ports & Adapters.
---

# Regra 01 — Arquitetura e Monorepo

## Fronteiras do Monorepo
- `packages/shared` **não pode importar** nada de `apps/api` nem de `apps/web`, nem depender de NestJS, Prisma, React ou Node APIs específicas. Deve conter apenas código TypeScript puro (enums, tipos, schemas de validação, motor de preços, utilitários monetários).
- `apps/web` **nunca** acessa o banco de dados diretamente; toda leitura/escrita passa pela API REST em `apps/api`.
- `apps/api` importa enums, contratos e o motor de preços diretamente de `@barber-saas/shared`.

## Monolito Modular NestJS (`apps/api/src/modules/*`)
- Cada módulo (`auth`, `tenants`, `catalog`, `staff`, `scheduling`, `customers`, `payments`, `pos`, `cash-register`, `messaging`, `reports`, `billing`) é dono exclusivo das suas tabelas e regras.
- Comunicação entre módulos deve ocorrer via:
  1. **Serviços públicos exportados** pelo módulo (chamadas síncronas quando há invariante transacional); ou
  2. **Eventos de domínio internos** (`EventEmitter2` / barramento interno) para efeitos colaterais assíncronos (notificações, lembretes, métricas).
- Proibido acoplar controladores de um módulo diretamente a repositórios/tabelas privadas de outro módulo.

## Ports & Adapters para Provedores Externos
- **Pagamentos online e QR Pix de balcão:** sempre por trás da interface `PaymentProvider`. Nenhum módulo fora de `payments/providers/*` pode importar SDKs do Asaas, Mercado Pago ou Pagar.me.
- **Maquinetas Smart POS (Fase 2):** sempre por trás da interface `PosProvider` em `pos/providers/*`. O MVP opera via `ManualPosStrategy` com `pos_fee_rules`.
- **WhatsApp:** sempre por trás da interface `MessagingProvider` (Meta Cloud API oficial; **proibido** usar bibliotecas não oficiais como Baileys/whatsapp-web.js).

## Processamento Assíncrono (BullMQ + Redis)
- Envio de WhatsApp, lembretes (24h/2h), expiração de `hold`, expiração de QR Pix de balcão e jobs de conciliação devem rodar em workers BullMQ com retentativa exponencial e dead-letter queue (DLQ).
- Rotas HTTP nunca devem bloquear aguardando entrega de mensagem ou e-mail externo.
