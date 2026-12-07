---
description: Regras de pagamentos online, maquinetas (POS manual e Smart POS), Pix de balcão, Pix avulso (Nubank), pagamento misto e caixa diário.
---

# Regra 04 — Pagamentos, Maquinetas (POS), Pix Avulso e Caixa

## Canais e Métodos Permitidos
Todo pagamento deve especificar explicitamente `channel` e `method`:
- `online_psp` (`pix`, `credit_card`): reserva online antecipada ou link de pagamento. Único canal elegível ao desconto de antecipação (RN05).
- `balcao_psp_pix` (`pix`): QR Code Pix dinâmico gerado no balcão via PSP. Baixa automática por webhook (`auto_reconciled`), **sem desconto de antecipação**.
- `pos_manual` (`debit_card`, `credit_card`, `pix`): maquineta comum sem integração. Exige `pos_terminal_id`; aplica taxa estimada de `pos_fee_rules` (`fee_source = 'estimated_profile'`) e congela `psp_fee_cents` + `net_cents` no ato.
- `pos_integrated` (`debit_card`, `credit_card`, `pix`) *(Fase 2)*: Smart POS Cloud-to-Terminal via `PosProvider`. Cria `pos_payment_intents`, bloqueia concorrência no terminal e só marca `paid` via webhook/consulta validada (`fee_source = 'provider_actual'`, `reconciliation_status = 'auto_reconciled'`).
- `manual_direct_pix` (`pix`): Pix avulso em chave estática (ex.: Nubank). Exige `external_account_id`. Se registrado por `owner` → `reconciled`; se registrado por `professional`/`reception` → `pending_review` (RN26).
- `cash_register` (`cash`): dinheiro físico. Exige sessão de caixa aberta (`cash_session_id`), suporta `cash_tendered_cents` e calcula `cash_change_cents = cash_tendered_cents - gross_cents`.

## Visão Dupla: Reserva vs Financeiro (RN20–RN22)
- Nunca confunda `appointments.status` com `appointments.financial_status`.
- Toda criação, confirmação, aprovação/divergência ou estorno de pagamento deve recalcular `appointments.paid_total_cents` e `appointments.financial_status` **na mesma transação SQL**:
  - `paid_total_cents` = soma de `gross_cents` dos pagamentos com `status = 'paid'` e `reconciliation_status != 'divergent'`.
  - Se há pagamentos `paid` cobrindo `total_net_cents` **e** existe algum pagamento `pending_review` → `financial_status = 'pending_review'`.
  - Se cobre `total_net_cents` e todos estão `auto_reconciled` ou `reconciled` → `financial_status = 'paid'`.
  - Se `0 < paid_total_cents < total_net_cents` → `financial_status = 'partially_paid'`.
  - Se `paid_total_cents === 0` → `financial_status = 'unpaid'`.
- Suporte sempre **pagamento misto/dividido** (múltiplos `payments` por `appointment_id`), impedindo que a soma de `gross_cents` exceda o saldo restante da comanda.

## Idempotência e Webhooks (RN16)
- Todo `POST` de pagamento, QR Pix de balcão, intent POS ou estorno exige `Idempotency-Key` único.
- Todo webhook (`/webhooks/psp/*`, `/webhooks/pos/*`) deve:
  1. Verificar assinatura criptográfica usando o `rawBody`;
  2. Inserir em `webhook_events (provider, event_id)` com `ON CONFLICT DO NOTHING` — se já existir, retornar `200 OK` imediatamente sem reprocessar;
  3. Executar a transição de estado dentro de transação atômica com lock otimista/linha (`SELECT ... FOR UPDATE`).

## Sessão de Caixa Diária (`cash_sessions`)
- No máximo uma sessão `open` por tenant (garantida por índice único parcial no PostgreSQL).
- No fechamento:
  - `expected_cash_cents = opening_float_cents + sum(cash_payments.gross_cents) + sum(supply) - sum(withdrawal) - sum(cash_out_refund)`.
  - `cash_difference_cents = counted_cash_cents - expected_cash_cents`.
  - Congelar `summary_snapshot` com totais por canal, por maquineta (`pos_terminal_id`), por conta externa (`external_account_id`) e contagem/soma de Pix avulsos ainda em `pending_review`.
- Estorno em dinheiro com caixa aberto gera automaticamente `cash_movements` com `type = 'cash_out_refund'`.
