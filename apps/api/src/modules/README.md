# Módulos do Monolito Modular NestJS (Clean Architecture)

Cada diretório abaixo corresponde a um domínio isolado conforme `specs/03-architecture.md`, `.agents/rules/01-architecture-and-monorepo.md` e `.agents/rules/07-nestjs-clean-architecture.md`.

## Estrutura Interna de Cada Módulo

```text
<modulo>/
├── domain/          # Entidades, VOs, enums (*.enum.ts), interfaces (*.interface.ts), portas (+ DI Symbols), eventos e erros (TS puro)
├── application/     # Commands validados com Zod (BaseCommand), casos de uso (use-cases/) e portas de aplicação
├── infra/           # Repositórios Prisma + mappers, gateways concretos (PSP/POS/WhatsApp) e filas BullMQ
├── presentation/    # Controllers HTTP/Webhooks, schemas Zod (schemas/) e responses herdando de ApiSuccessResponse<T> (responses/)
└── <modulo>.module.ts
```

## Módulos de Domínio

- `auth/` — Login, JWT/refresh, RBAC (`owner`, `professional`, `reception`) e OTP de cliente.
- `tenants/` — Barbearia, slug, vitrine (`tenant_profiles`) e `tenant_settings`.
- `catalog/` — Serviços, promoções, combos e uso do motor de preços de `@mdv-barbearia-api/shared`.
- `staff/` — Profissionais, expediente semanal e folgas/bloqueios.
- `scheduling/` — Disponibilidade, holds, agendamentos, anti-overbooking (`EXCLUDE USING gist`), walk-in e serviços extras.
- `customers/` — Cadastro automático deduplicado por telefone E.164, histórico e opt-in/opt-out LGPD.
- `payments/` — PSP online (`PaymentProvider`), QR Pix de balcão, links de pagamento, baixas presenciais, pagamento misto, conciliação e estornos.
- `pos/` — Maquinetas (`pos_terminals`), perfis de taxa (`pos_fee_rules`), contas externas (`external_bank_accounts`) e `PosProvider` (Smart POS Fase 2).
- `cash-register/` — Sessões de caixa (`cash_sessions`), sangrias/suprimentos (`cash_movements`) e fechamento diário.
- `messaging/` — WhatsApp Cloud API (`MessagingProvider`), templates aprovados e filas BullMQ.
- `reports/` — Dashboards financeiros (bruto, descontos, taxas reais/estimadas, líquido e pendências).
- `billing/` — Planos SaaS, trial e assinaturas.
