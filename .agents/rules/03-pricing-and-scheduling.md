---
description: Regras estritas do motor de preços, descontos, promoções, snapshots, disponibilidade e anti-overbooking.
---

# Regra 03 — Motor de Preços e Agenda

## Motor de Preços (`packages/shared/src/pricing`)
- Deve ser uma **função pura e determinística** (sem I/O, sem `new Date()` implícito — receba `now` como parâmetro) reutilizada pelo backend no site, link de pagamento, PDV e futuro chatbot.
- Ordem obrigatória por item (RN07):
  1. **Promoção/combo ativo?** → usa `promo_price_cents`, `discount_cents = 0`, `discount_skipped_reason = 'PROMO_ATIVA'`.
  2. **Senão**, `payment_mode === 'prepaid_full'` AND `channel === 'online_psp'` AND método elegível AND percentual efetivo > 0? → `discount_cents = Math.floor((price_gross_cents * percent) / 100)` e `price_net_cents = price_gross_cents - discount_cents`.
  3. **Senão** → `discount_cents = 0`, `price_net_cents = price_gross_cents`, preenchendo `discount_skipped_reason`.
- **Resolução do percentual (D3/RN06):**
  - `service.prepay_discount_mode === 'none'` → `0`
  - `service.prepay_discount_mode === 'custom'` → `service.prepay_discount_percent ?? 0`
  - `service.prepay_discount_mode === 'inherit'` → usa `prepay_discount_pix_percent` (se método `pix` e configurado) senão `default_prepay_discount_percent`.
- Em carrinho misto (RN08), calcule linha a linha: itens sem promoção continuam elegíveis mesmo quando outro item do carrinho está em promoção.

## Snapshots e Serviços Extras
- Ao criar um agendamento, congele todos os valores calculados em `appointment_items` e os totais em `appointments` (RN10).
- Ao adicionar um serviço extra na cadeira (`POST /admin/appointments/:id/items`), grave com `is_extra = true`, `discount_cents = 0`, `discount_skipped_reason = 'SERVICO_EXTRA_LOCAL'`, **sem modificar** os itens originais já congelados (RN23).

## Agenda, Disponibilidade e Anti-Overbooking
- Armazene `starts_at` e `ends_at` sempre em UTC (`timestamptz`). Converta para `tenant.timezone` (padrão `America/Maceio`) ao cruzar com `working_hours`.
- Nunca permita criar `hold`, `confirmed` ou `in_progress` sobrepondo outro atendimento ativo do mesmo profissional. A constraint `appointments_no_overlap` (`EXCLUDE USING gist`) no PostgreSQL é obrigatória; capture o erro `23P01` (exclusion violation) e traduza para HTTP `409 Conflict` (`SLOT_UNAVAILABLE`).
- Holds online (`status = 'hold'`) sempre têm `hold_expires_at` e job agendado para transicionar para `expired` caso o pagamento não seja confirmado a tempo.
- Atendimentos `source = 'walk_in'` ignoram antecedência mínima, mas ainda gravam profissional, duração e entram no histórico e no caixa.
