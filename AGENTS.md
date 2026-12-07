---
description: Regras globais de engenharia, domínio e segurança do monorepo Barber SaaS.
---

# AGENTS.md — Barber SaaS

Este arquivo define as regras obrigatórias para qualquer agente ou desenvolvedor atuando neste repositório. Antes de implementar qualquer funcionalidade, consulte as especificações em `specs/`.

## 1. Mapa de Documentação (Fonte de Verdade)
- Índice e decisões fechadas (`D1–D12`): `specs/README.md`
- Requisitos funcionais (`RF01–RF73`), NFRs e User Stories: `specs/01-product-requirements.md`
- Regras de negócio (`RN01–RN32`): `specs/02-business-rules.md`
- Arquitetura e módulos NestJS: `specs/03-architecture.md`
- Modelo de dados PostgreSQL + RLS: `specs/04-data-model.md`
- Guia de Pagamentos, Maquinetas (POS), Pix Avulso e Caixa: `specs/05-payments-pos-and-cash.md`
- Contratos REST e Webhooks: `specs/06-api-contracts.md`

Regras especializadas complementares em `.agents/rules/`:
- `.agents/rules/01-architecture-and-monorepo.md`
- `.agents/rules/02-security-multitenancy-rls.md`
- `.agents/rules/03-pricing-and-scheduling.md`
- `.agents/rules/04-payments-pos-reconciliation.md`
- `.agents/rules/05-frontend-ux-and-pwa.md`
- `.agents/rules/06-testing-and-quality.md`

## 2. Stack e Estrutura
- **Monorepo:** Turborepo + npm workspaces (`apps/web`, `apps/api`, `packages/shared`).
- **Frontend (`apps/web`):** Next.js (App Router), TypeScript strict, Tailwind CSS, PWA mobile-first em `/admin/*` e SSR/ISR com SEO em `/{slug}`.
- **Backend (`apps/api`):** NestJS (monolito modular), TypeScript strict, PostgreSQL (Prisma + migrações SQL para RLS e constraints `EXCLUDE USING gist`), Redis + BullMQ.
- **Compartilhado (`packages/shared`):** Enums de domínio, tipos de contrato e **motor de preços puro**.

## 3. Invariantes Inegociáveis (Nunca Violar)
1. **Dinheiro é sempre inteiro em centavos (`*_cents: number`)** — nunca use `float` para valores monetários.
2. **Backend é a única fonte de verdade de preço** (RN09) — nunca confie em totais ou descontos enviados pelo frontend.
3. **Promoção e desconto antecipado nunca acumulam** (D4/RN07) e **desconto antecipado só vale para pagamento integral online via PSP** (D2/RN05). Pagamento no local (maquineta, QR Pix balcão, Pix avulso, dinheiro) nunca recebe desconto de antecipação automático.
4. **Isolamento multi-tenant obrigatório** (RF05) — toda tabela de negócio possui `tenant_id` com PostgreSQL RLS ativo e toda transação define `SET LOCAL app.tenant_id`.
5. **Anti-overbooking no banco** (RN01) — jamais dependa apenas de `SELECT` em memória; preserve a constraint `EXCLUDE USING gist` em `appointments`.
6. **Datas sempre em UTC no banco** (`timestamptz`) e convertidas para o fuso do tenant (padrão `America/Maceio`) na exibição e nos cálculos de expediente/caixa (RN04).
7. **Visão dupla Reserva + Financeiro** (D11/RN20) — nunca misture `appointments.status` (agenda) com `appointments.financial_status` (comanda/pagamentos). Suporte sempre múltiplos `payments` por agendamento (pagamento misto), serviços extras na cadeira e `walk_in`.
8. **Idempotência total** (RN16) — webhooks (`/webhooks/*`) e criação de cobranças/pagamentos/intents POS devem ser estritamente idempotentes via `webhook_events` e `idempotency_key`.
9. **Pix avulso (Nubank/conta externa) exige conferência** (RN26/RN32) — quando lançado por barbeiro ou recepção, nasce como `reconciliation_status = pending_review` até aprovação do `owner`.
10. **Auditoria obrigatória** — alterações de preço/desconto, descontos manuais/cortesia, estornos, aprovações/divergências de Pix avulso e fechamento de caixa devem gerar entrada imutável em `audit_logs`.
11. **Segredos e LGPD** — tokens externos (PSP, WhatsApp, Smart POS, Google) sempre criptografados em repouso (AES-256-GCM); opt-in de WhatsApp desmarcado por padrão; opt-out (`SAIR`) imediato.

## 4. Idioma e Convenções de Código
- **Código, identificadores, rotas, enums e schema:** inglês (`camelCase` em TS, `snake_case` em SQL/colunas).
- **UI, mensagens ao usuário final, specs e documentação de negócio:** português do Brasil (`pt-BR`) claro e direto.
- Evite acoplamento direto a fornecedores: toda integração externa passa por interfaces (`PaymentProvider`, `PosProvider`, `MessagingProvider`).
