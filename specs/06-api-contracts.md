# 06 — Contratos de API REST

Base URL da API: `/api/v1`  
Formato: JSON (`application/json`), valores monetários sempre inteiros em centavos (`*_cents`), datas em ISO-8601 UTC (`2026-12-06T14:30:00Z`).

---

## 1. Convenções Gerais

- **Autenticação Painel:** `Authorization: Bearer <access_token>` (JWT curto) + refresh token em cookie `HttpOnly; Secure; SameSite=Lax`.
- **Autenticação Cliente (OTP):** `Authorization: Bearer <customer_otp_token>` (escopo limitado ao telefone + tenant).
- **Idempotência obrigatória:** Endpoints de criação de reserva, cobrança, pagamento presencial, intent POS e estorno exigem header `Idempotency-Key: <uuid-v4>`.
- **Padrão de erro:**
```json
{
  "statusCode": 409,
  "code": "SLOT_UNAVAILABLE",
  "message": "Este horário acabou de ser reservado por outro cliente.",
  "correlationId": "req_01J..."
}
```

---

## 2. API Pública (Vitrine e Reserva — Sem Login)

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/public/:slug` | Dados da vitrine, serviços ativos, equipe, selos de desconto e promoções ativas. |
| `GET` | `/public/:slug/availability` | Horários livres (`?serviceIds=...&professionalId=...&date=YYYY-MM-DD`). |
| `POST` | `/public/:slug/quote` | Cotação pelo motor de preços (retorna comparativo pagar agora vs pagar no local, linha a linha). |
| `POST` | `/public/:slug/bookings` | Cria agendamento (`hold` se online, `confirmed` se `on_site`) e inicia cobrança no PSP se online. |
| `GET` | `/public/:slug/bookings/:id/status` | Consulta leve do status de pagamento/confirmação da reserva (usado no checkout Pix). |
| `POST` | `/public/:slug/otp/request` | Envia código OTP de 6 dígitos via WhatsApp. |
| `POST` | `/public/:slug/otp/verify` | Valida OTP e devolve token temporário do cliente. |
| `GET` | `/public/:slug/my-bookings` | Lista agendamentos futuros e passados do cliente autenticado via OTP. |
| `PATCH` | `/public/:slug/my-bookings/:id/reschedule` | Remarca horário conforme regras (RN14). |
| `DELETE` | `/public/:slug/my-bookings/:id` | Cancela agendamento e aplica política de estorno (RN13). |

---

## 3. API do Painel Administrativo (`/admin/*`)

### 3.1 Auth, Tenant, Catálogo e Equipe
| Método | Rota | Perfis | Descrição |
| --- | --- | --- | --- |
| `POST` | `/auth/register-tenant` | Público | Cria barbearia + dono + configurações padrão. |
| `POST` | `/auth/login` · `/auth/refresh` · `/auth/logout` | Público/Auth | Sessão JWT + refresh. |
| `CRUD` | `/admin/services` | `owner` | Gestão de serviços e modo de desconto. |
| `CRUD` | `/admin/promotions` | `owner` | Promoções e combos (Fase 2). |
| `CRUD` | `/admin/professionals` | `owner` | Equipe, serviços habilitados, expediente e folgas. |
| `PUT` | `/admin/settings` | `owner` | Configurações gerais, desconto padrão, hold, cancelamento e base de comissão. |
| `PUT` | `/admin/profile` | `owner` | Dados e mídias da vitrine pública. |

### 3.2 Agenda, Comanda e Walk-in (Visão de Reserva + Pagamento)
| Método | Rota | Perfis | Descrição |
| --- | --- | --- | --- |
| `GET` | `/admin/appointments` | Todos | Lista agenda por período/profissional com `status`, `financial_status`, `total_net_cents` e `paid_total_cents`. |
| `GET` | `/admin/appointments/:id` | Todos | Detalhe unificado da reserva: cliente, itens (originais + extras), pagamentos, saldo restante e linha do tempo. |
| `POST` | `/admin/appointments` | Todos | Criação manual de agendamento ou atendimento avulso (`source: 'walk_in'`). |
| `PATCH` | `/admin/appointments/:id` | Todos | Remarcar ou alterar status (`in_progress`, `completed`, `no_show`, `cancelled`). |
| `POST` | `/admin/appointments/:id/items` | Todos | Adicionar serviço extra na cadeira (`is_extra = true`, RN23). |
| `POST` | `/admin/appointments/:id/manual-discount` | `owner` (ou `reception` autorizado) | Aplicar desconto manual/cortesia com motivo obrigatório (RN24). |
| `POST` | `/admin/appointments/:id/payment-link` | Todos | Gerar link de pagamento online reenviável por WhatsApp. |

### 3.3 Recebimentos no Local (PDV), Maquinetas e Contas Externas
| Método | Rota | Perfis | Descrição |
| --- | --- | --- | --- |
| `POST` | `/admin/appointments/:id/payments/manual` | Todos* | Registra pagamento presencial (`pos_manual`, `manual_direct_pix`, `cash_register`). Suporta múltiplos lançamentos (pagamento misto). |
| `POST` | `/admin/appointments/:id/payments/counter-pix` | Todos* | Gera QR Code Pix dinâmico no balcão via PSP (`balcao_psp_pix`, baixa automática). |
| `POST` | `/admin/appointments/:id/payments/pos-charge` | Todos* | *(Fase 2)* Envia cobrança Cloud-to-Terminal para maquineta Smart POS vinculada (`pos_integrated`). |
| `DELETE` | `/admin/pos-intents/:intentId` | Todos* | *(Fase 2)* Cancela cobrança pendente na tela da maquineta Smart POS. |
| `POST` | `/admin/payments/:paymentId/refund` | `owner` | Solicita estorno online (PSP) ou registra devolução presencial auditada (RN30). |
| `CRUD` | `/admin/pos-terminals` | `owner` | Cadastro de maquinetas (manuais ou pareadas Smart POS) e suas regras de taxa (`pos_fee_rules`). |
| `CRUD` | `/admin/external-bank-accounts` | `owner` | Cadastro de contas externas para Pix avulso (ex.: Nubank PJ). |

*\*Barbeiro (`professional`) depende da flag `can_register_payments`.*

### Exemplo de payload — `POST /admin/appointments/:id/payments/manual`
```json
{
  "channel": "pos_manual",
  "method": "credit_card",
  "gross_cents": 5000,
  "installments": 1,
  "pos_terminal_id": "7f3c2d84-...",
  "nsu_auth_code": "849201"
}
```
Ou para **Pix avulso (Nubank)**:
```json
{
  "channel": "manual_direct_pix",
  "method": "pix",
  "gross_cents": 3500,
  "external_account_id": "2c91a410-...",
  "receipt_url": "receipts/tenant-1/2026-12-06/abc.jpg"
}
```
Ou para **Dinheiro com troco**:
```json
{
  "channel": "cash_register",
  "method": "cash",
  "gross_cents": 3000,
  "cash_tendered_cents": 5000
}
```

### 3.4 Conciliação, Caixa Diário e Relatórios Financeiros
| Método | Rota | Perfis | Descrição |
| --- | --- | --- | --- |
| `GET` | `/admin/reconciliation/pending` | `owner` | Fila de pagamentos com `reconciliation_status = pending_review` (ex.: Pix avulsos no Nubank). |
| `POST` | `/admin/reconciliation/:paymentId/approve` | `owner` | Marca pagamento como `reconciled` e atualiza `financial_status` da comanda. |
| `POST` | `/admin/reconciliation/:paymentId/flag` | `owner` | Marca pagamento como `divergent` com observação obrigatória e alerta no agendamento. |
| `GET` | `/admin/cash-sessions/current` | `owner`, `reception` | Retorna a sessão de caixa aberta e totais parciais por canal/método/maquineta. |
| `POST` | `/admin/cash-sessions/open` | `owner`, `reception` | Abre sessão de caixa informando `opening_float_cents`. |
| `POST` | `/admin/cash-sessions/:id/movements` | `owner`, `reception` | Registra sangria (`withdrawal`) ou suprimento (`supply`). |
| `POST` | `/admin/cash-sessions/:id/close` | `owner`, `reception` | Fecha o caixa informando `counted_cash_cents`, congela resumo e alerta pendências de Pix avulso. |
| `GET` | `/admin/reports/revenue` | `owner` | Receita por período, serviço, profissional, método e canal (bruto, desconto, taxa real/estimada, líquido, pendente de conferência). |
| `GET` | `/admin/customers` | Todos | Lista, busca e histórico do cliente. |

---

## 4. Webhooks Externos (`/webhooks/*`)

| Método | Rota | Origem | Regras Críticas |
| --- | --- | --- | --- |
| `POST` | `/webhooks/psp/:provider` | Asaas / Mercado Pago / Pagar.me | Validar assinatura HMAC/token com raw body; persistir em `webhook_events` com chave única `(provider, event_id)`; responder `200` rápido e processar de forma idempotente. |
| `POST` | `/webhooks/pos/:provider` | Mercado Pago Point / Stone / PagBank *(Fase 2)* | Mesma regra de assinatura + idempotência; atualiza `pos_payment_intents` e `payments`. |
| `GET/POST` | `/webhooks/whatsapp` | Meta Cloud API | Verificação `hub.challenge`, status de entrega e opt-out imediato (`SAIR`). |
| `POST` | `/webhooks/google-calendar` | Google *(Fase 2)* | Notificações de alteração externa. |
