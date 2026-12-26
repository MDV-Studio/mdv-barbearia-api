# SDD Task Board — `mdv-barbearia-api`

## Concluído (Base + Ondas 0, 1, 2 e 3 / Etapas 1–6)

- [x] Etapas 1 a 4 implementadas (Auth RS256, Tenants, Catalog, Staff, Customers, Scheduling, Public Booking `on_site`, OTP, Password Reset, Reports Dashboard, Messaging/Bot base).
- [x] CORS (`CORS_ORIGINS`, `credentials: true`, `Idempotency-Key`, `X-Correlation-Id`) e `COOKIE_SAME_SITE`.
- [x] `settings` em `GET /public/:slug`, `HEAD /public/:slug`, `GET /public/:slug/availability/days` e `GET /public/slugs`.
- [x] `GET /admin/professionals/:id/time-off?from&to` com RBAC por profissional.
- [x] `PUT /admin/whatsapp/bot-settings` (`UpdateBotSettingsUseCase`) e `GET /public/:slug/my-bookings/:id/cancel-preview` (`GetCustomerCancelPreviewUseCase`).
- [x] Etapa 5 — Onda 2: `PosModule` (`/admin/pos-terminals`, `fee-rules`, `/admin/external-bank-accounts`) e `CashRegisterModule` (`/admin/cash-sessions/current`, `open`, `movements`, `close`).
- [x] Etapa 6 — Onda 3: `PaymentsModule` (manual/misto idempotente, fila conferência Pix approve/flag, estornos + `cash_out_refund`, webhook PSP HMAC deduplicado), `GET /admin/reports/export.csv` e `BillingModule` (`GET /admin/billing/subscription`).
- [x] Regra SDD & Clean Code (`.agents/rules/08-clean-code-and-sdd.md`) e `specs/INTEGRATION-STATUS.md`.

## Fila SDD

- [ ] **Onda 4 (Fechamento):** Escolher PSP concreto (Asaas / Mercado Pago / Pagar.me) para checkout online + QR Pix balcão, deltas opcionais (`reschedule` com `professionalId`, seed `almir-barber`) e decisões de produto (`promotions`, extrato `/reports`, `coupons`, `loyalty`).
