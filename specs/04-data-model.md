# 04 — Modelo de Dados (PostgreSQL + RLS)

Convenções obrigatórias:
- Todas as chaves primárias são `uuid` (`gen_random_uuid()`).
- Todas as tabelas de negócio possuem `tenant_id uuid NOT NULL` com **Row Level Security (RLS)** habilitada.
- Datas e horários são sempre `timestamptz` em **UTC** (`created_at`, `updated_at`).
- Valores monetários são sempre **inteiros em centavos** (`*_cents int`, nunca `float`/`double`).

---

## 1. Plataforma e Acesso

### `tenants`
| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | `uuid PK` | |
| `name` | `text` | Nome da barbearia |
| `slug` | `text unique` | Slug público da URL (`/{slug}`) |
| `status` | `enum` | `trial`, `active`, `suspended` |
| `timezone` | `text` | Padrão `America/Maceio` |
| `plan_id` | `uuid FK` | Plano SaaS |
| `trial_ends_at` | `timestamptz` | |

### `users`
| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | `uuid PK` | |
| `tenant_id` | `uuid FK` | |
| `email` | `citext` | Único por `(tenant_id, email)` |
| `password_hash` | `text` | Argon2id |
| `role` | `enum` | `owner`, `professional`, `reception` |
| `professional_id` | `uuid FK null` | Vínculo quando `role = professional` |
| `can_register_payments` | `bool` | Permite barbeiro registrar baixa presencial |
| `active` | `bool` | |

### `tenant_profiles` (vitrine)
- `tenant_id (PK/FK)`, `description`, `address`, `city`, `state`, `postal_code`, `latitude`, `longitude`, `whatsapp_number`, `instagram_url`, `other_links (jsonb)`, `opening_hours (jsonb)`, `logo_url`, `cover_url`, `gallery (jsonb)`.

### `subscriptions`
- `id`, `tenant_id`, `plan_id`, `status`, `current_period_end`, `provider_ref`.

---

## 2. Catálogo, Preços e Configurações

### `services`
| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | `uuid PK` | |
| `tenant_id` | `uuid FK` | |
| `name` | `text` | Ex.: "Corte Degradê", "Selagem" |
| `description` | `text null` | |
| `category` | `text null` | |
| `duration_min` | `int` | |
| `price_cents` | `int` | Preço base |
| `prepay_discount_mode` | `enum` | `inherit`, `custom`, `none` |
| `prepay_discount_percent` | `numeric(5,2) null` | Usado quando `custom` |
| `active` | `bool` | |
| `sort_order` | `int` | |

### `tenant_settings`
| Campo | Tipo | Observação |
| --- | --- | --- |
| `tenant_id` | `uuid PK/FK` | |
| `default_prepay_discount_percent` | `numeric(5,2)` | Padrão da barbearia (pode ser 0) |
| `prepay_discount_methods` | `text[]` | `['pix']` ou `['pix', 'credit_card']` |
| `prepay_discount_pix_percent` | `numeric(5,2) null` | Opcional se Pix tiver % diferente |
| `hold_minutes` | `int` | Padrão 10 |
| `counter_pix_expires_minutes` | `int` | Expiração do QR Pix de balcão (padrão 15) |
| `min_notice_minutes` | `int` | Antecedência mínima |
| `max_advance_days` | `int` | Limite de dias futuros |
| `cancel_deadline_hours` | `int` | Prazo para estorno integral |
| `late_cancel_policy` | `enum` | `retain_full`, `retain_partial`, `refund` |
| `require_payment_to_complete` | `bool` | Padrão `false` (apenas alerta visual) |
| `commission_base` | `enum` | `gross_after_discount` ou `net_after_fees` |
| `margin_alert_percent` | `numeric(5,2) null` | Alerta de margem mínima |

### `promotions` e `promotion_items`
- `promotions`: `id`, `tenant_id`, `name`, `kind` (`service_price`, `combo`), `promo_price_cents`, `starts_at`, `ends_at`, `active`.
- `promotion_items`: `promotion_id`, `service_id`, `quantity`.

---

## 3. Equipe, Expediente e Clientes

- `professionals`: `id`, `tenant_id`, `name`, `bio`, `photo_url`, `active`, `sort_order`.
- `professional_services`: `professional_id`, `service_id`, `duration_override_min null`, `price_override_cents null`.
- `working_hours`: `id`, `tenant_id`, `professional_id`, `weekday (0-6)`, `start_time`, `end_time`, `break_start null`, `break_end null`.
- `time_off`: `id`, `tenant_id`, `professional_id`, `starts_at`, `ends_at`, `reason`.
- `customers`: `id`, `tenant_id`, `name`, `phone_e164` (único por tenant), `email null`, `birthday null`, `notes`, `whatsapp_opt_in`, `opt_in_at null`, `opt_out_at null`, `opt_in_source`.

---

## 4. Agendamentos e Comanda (`appointments` + `appointment_items`)

### `appointments`
| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | `uuid PK` | |
| `tenant_id` | `uuid FK` | |
| `customer_id` | `uuid FK null` | Nulo apenas em walk-in anônimo se permitido (recomendado sempre cadastrar nome/tel ou cliente balcão) |
| `professional_id` | `uuid FK` | |
| `starts_at`, `ends_at` | `timestamptz` | UTC |
| `status` | `enum` | `hold`, `confirmed`, `in_progress`, `completed`, `no_show`, `cancelled`, `expired` |
| `financial_status` | `enum` | `unpaid`, `partially_paid`, `pending_review`, `paid`, `partially_refunded`, `refunded` |
| `source` | `enum` | `web`, `whatsapp_bot`, `manual`, `walk_in` |
| `payment_mode` | `enum` | `prepaid_full`, `deposit`, `on_site` |
| `total_gross_cents` | `int` | Soma dos preços base dos itens |
| `total_discount_cents` | `int` | Descontos de antecipação + descontos manuais |
| `manual_discount_cents` | `int` | Desconto/cortesia manual no balcão (default 0) |
| `manual_discount_reason` | `text null` | Obrigatório se `manual_discount_cents > 0` |
| `total_net_cents` | `int` | Valor líquido total da comanda a receber |
| `paid_total_cents` | `int` | Soma denormalizada dos pagamentos `paid` (atualizada em transação) |
| `hold_expires_at` | `timestamptz null` | |
| `cancelled_at`, `cancel_reason` | `timestamptz / text` | |

### `appointment_items` (snapshot imutável por serviço)
| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | `uuid PK` | |
| `tenant_id` | `uuid FK` | |
| `appointment_id` | `uuid FK` | |
| `service_id` | `uuid FK` | |
| `service_name` | `text` | Nome congelado |
| `duration_min` | `int` | |
| `is_extra` | `bool` | `true` se adicionado na cadeira após a reserva |
| `price_gross_cents` | `int` | Preço base |
| `promotion_id` | `uuid null` | |
| `price_after_promo_cents` | `int` | |
| `discount_cents` | `int` | Sempre 0 se promoção ativa (D4) ou se `is_extra = true` |
| `discount_percent` | `numeric(5,2)` | |
| `price_net_cents` | `int` | |
| `discount_skipped_reason` | `text null` | Ex.: `PROMO_ATIVA`, `MODO_NAO_ELEGIVEL`, `SERVICO_EXTRA_LOCAL` |

---

## 5. Maquinetas (POS), Contas Externas e Caixa *(Novo Núcleo Financeiro)*

### `pos_terminals` (Maquinetas cadastradas pela barbearia)
| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | `uuid PK` | |
| `tenant_id` | `uuid FK` | |
| `name` | `text` | Ex.: "Stone Balcão", "Ton Azul", "Point Smart 01" |
| `acquirer` | `text` | Ex.: `stone`, `ton`, `mercadopago`, `pagbank`, `infinitepay`, `sumup`, `cielo`, `rede`, `other` |
| `integration_mode` | `enum` | `manual` (MVP) ou `cloud_integrated` (Fase 2) |
| `provider_key` | `text null` | Ex.: `mercadopago_point`, `stone_connect`, `pagbank_connect` |
| `external_terminal_id` | `text null` | ID físico/lógico da máquina no provedor Cloud POS |
| `serial_number` | `text null` | Opcional para identificação física |
| `active` | `bool` | |

### `pos_fee_rules` (Perfil de taxas da maquineta para cálculo do líquido estimado)
| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | `uuid PK` | |
| `tenant_id` | `uuid FK` | |
| `pos_terminal_id` | `uuid FK` | |
| `method` | `enum` | `debit_card`, `credit_card`, `pix` |
| `installments` | `int` | `1` para débito/Pix/crédito à vista; `2..12` para parcelado |
| `fee_percent` | `numeric(5,2)` | Ex.: `1.99`, `3.49`, `0.99` |
| `fixed_fee_cents` | `int` | Padrão `0` |
| `settlement_days` | `int` | Prazo de repasse (ex.: `0` = D+0, `1` = D+1, `30` = D+30) |

### `external_bank_accounts` (Contas para Pix Avulso — ex.: Nubank)
| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | `uuid PK` | |
| `tenant_id` | `uuid FK` | |
| `label` | `text` | Ex.: "Nubank PJ Barbearia", "Inter Pessoal Dono" |
| `bank_name` | `text` | Ex.: "Nubank" |
| `pix_key_type` | `enum` | `cnpj`, `cpf`, `email`, `phone`, `random` |
| `pix_key_masked` | `text` | Chave mascarada apenas para conferência visual |
| `active` | `bool` | |

### `cash_sessions` (Sessão diária de caixa)
| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | `uuid PK` | |
| `tenant_id` | `uuid FK` | |
| `opened_by_user_id` | `uuid FK` | |
| `closed_by_user_id` | `uuid FK null` | |
| `status` | `enum` | `open`, `closed` |
| `opened_at` | `timestamptz` | |
| `closed_at` | `timestamptz null` | |
| `opening_float_cents` | `int` | Fundo de troco inicial |
| `expected_cash_cents` | `int null` | Calculado no fechamento |
| `counted_cash_cents` | `int null` | Contagem física informada no fechamento |
| `cash_difference_cents` | `int null` | `counted - expected` (sobra positiva / quebra negativa) |
| `summary_snapshot` | `jsonb null` | Totais congelados por canal, método, maquineta e conta externa |
| `notes` | `text null` | |

### `cash_movements` (Sangrias, suprimentos e devoluções em dinheiro)
| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | `uuid PK` | |
| `tenant_id` | `uuid FK` | |
| `cash_session_id` | `uuid FK` | |
| `user_id` | `uuid FK` | |
| `type` | `enum` | `supply` (suprimento), `withdrawal` (sangria), `cash_out_refund` (estorno em dinheiro) |
| `amount_cents` | `int` | Sempre positivo |
| `reason` | `text` | |
| `payment_id` | `uuid FK null` | Vínculo se for devolução |
| `created_at` | `timestamptz` | |

---

## 6. Pagamentos, Webhooks, Estornos e Smart POS Intents

### `payments`
| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | `uuid PK` | |
| `tenant_id` | `uuid FK` | |
| `appointment_id` | `uuid FK` | Permite `1..N` pagamentos por atendimento (pagamento misto) |
| `method` | `enum` | `pix`, `credit_card`, `debit_card`, `cash`, `other` |
| `channel` | `enum` | `online_psp`, `balcao_psp_pix`, `pos_integrated`, `pos_manual`, `manual_direct_pix`, `cash_register` |
| `status` | `enum` | `pending`, `paid`, `failed`, `expired`, `refunded`, `partially_refunded` |
| `reconciliation_status` | `enum` | `auto_reconciled`, `pending_review`, `reconciled`, `divergent` |
| `installments` | `int` | Padrão `1` |
| `gross_cents` | `int` | Valor quitado na comanda por este pagamento |
| `psp_fee_cents` | `int` | Taxa do PSP ou da maquineta |
| `fee_source` | `enum` | `none`, `provider_actual`, `estimated_profile`, `manual_override` |
| `platform_fee_cents` | `int` | Taxa da plataforma (0 em pagamentos presenciais) |
| `net_cents` | `int` | `gross_cents - psp_fee_cents - platform_fee_cents` |
| `cash_tendered_cents` | `int null` | Valor entregue pelo cliente em dinheiro |
| `cash_change_cents` | `int null` | Troco devolvido ao cliente |
| `pos_terminal_id` | `uuid FK null` | Obrigatório quando `channel IN ('pos_manual', 'pos_integrated')` |
| `external_account_id` | `uuid FK null` | Obrigatório quando `channel = 'manual_direct_pix'` |
| `cash_session_id` | `uuid FK null` | Obrigatório quando `channel = 'cash_register'` (e opcional nos demais presenciais para compor o fechamento) |
| `recorded_by_user_id` | `uuid FK null` | Quem lançou a baixa presencial |
| `reconciled_by_user_id` | `uuid FK null` | Dono que conferiu Pix avulso/divergência |
| `reconciled_at` | `timestamptz null` | |
| `reconciliation_notes` | `text null` | |
| `nsu_auth_code` | `text null` | NSU / código de autorização da maquineta |
| `receipt_url` | `text null` | Chave/URL interna de comprovante opcional (S3/R2 privado) |
| `provider` | `text null` | Ex.: `asaas`, `mercadopago`, `pagarme` |
| `provider_payment_id` | `text unique null` | |
| `idempotency_key` | `text unique` | |
| `paid_at` | `timestamptz null` | |
| `expires_at` | `timestamptz null` | |

### `pos_payment_intents` *(Preparado para Smart POS — Fase 2)*
- `id`, `tenant_id`, `appointment_id`, `payment_id`, `pos_terminal_id`, `provider_key`, `provider_intent_id (unique)`, `amount_cents`, `method`, `installments`, `status` (`created`, `sent_to_terminal`, `processing`, `approved`, `declined`, `cancelled`, `timed_out`), `idempotency_key (unique)`, `expires_at`, `created_at`, `updated_at`.

### Demais Tabelas de Pagamento, Mensagens e Auditoria
- `payment_links`: `id`, `tenant_id`, `appointment_id`, `url`, `expires_at`, `status`.
- `refunds`: `id`, `tenant_id`, `payment_id`, `amount_cents`, `reason`, `provider_refund_id null`, `status`, `created_by_user_id null`, `created_at`.
- `webhook_events`: `id`, `provider`, `event_id` (único por `(provider, event_id)`), `payload (jsonb)`, `received_at`, `processed_at null`, `status`.
- `tenant_payment_accounts`: `id`, `tenant_id`, `provider`, `purpose` (`online_psp`, `smart_pos`), `provider_account_id`, `status` (`pending`, `approved`, `rejected`), `encrypted_credentials`.
- `message_templates`, `message_logs`, `campaigns`, `otp_codes`, `calendar_integrations`, `audit_logs`.

---

## 7. Constraints Críticas e Políticas RLS (SQL Obrigatório)

```sql
-- 1. Extensão para constraint de exclusão de intervalos de tempo
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. Garantia anti-overbooking em nível de banco (RN01)
ALTER TABLE appointments
ADD CONSTRAINT appointments_no_overlap
EXCLUDE USING gist (
  tenant_id WITH =,
  professional_id WITH =,
  tstzrange(starts_at, ends_at, '[)') WITH &&
)
WHERE (status IN ('hold', 'confirmed', 'in_progress'));

-- 3. Apenas uma sessão de caixa aberta por tenant (RN28)
CREATE UNIQUE INDEX cash_sessions_one_open_per_tenant
ON cash_sessions (tenant_id)
WHERE (status = 'open');

-- 4. Exemplo de política RLS (aplicar em todas as tabelas com tenant_id)
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_policy ON appointments
USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
```
