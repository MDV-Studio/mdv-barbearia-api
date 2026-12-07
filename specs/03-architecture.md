# 03 — Arquitetura do Sistema

## 1. Visão Geral (Diagrama de Alto Nível)

```text
                           CLIENTES / USUÁRIOS
   ┌──────────────────┐   ┌───────────────────────┐   ┌───────────────────┐
   │  Cliente final   │   │ Dono/Barbeiro/Recepção│   │ Cliente (WhatsApp)│
   │ (vitrine+reserva)│   │ (painel + PDV PWA)    │   │                   │
   └────────┬─────────┘   └──────────┬────────────┘   └─────────┬─────────┘
            │                        │                          │
            ▼                        ▼                          ▼
   ┌─────────────────────────────────────────┐       ┌─────────────────────┐
   │      Next.js App Router (apps/web)      │       │ WhatsApp Cloud API  │
   │  /{slug} · /{slug}/agendar              │       │       (Meta)        │
   │  /{slug}/meus-agendamentos              │       └──────────┬──────────┘
   │  /admin/* (Agenda, PDV, Caixa, Finance) │                  │ webhooks
   └────────────────────┬────────────────────┘                  │
                        │ HTTPS (REST/JSON)                     │
                        ▼                                       ▼
   ┌────────────────────────────────────────────────────────────────────────┐
   │               NestJS API (apps/api) — Monolito Modular                 │
   │  auth · tenants · catalog · staff · scheduling · customers             │
   │  payments · pos · cash-register · messaging · reports · billing        │
   │  bot (Fase 2) · calendar-sync (Fase 2)                                 │
   │                    Barramento de Eventos Interno                       │
   └───────┬──────────────────────┬───────────────────────┬─────────────────┘
           │                      │                       │
           ▼                      ▼                       ▼
   ┌───────────────┐      ┌───────────────┐      ┌──────────────────────────┐
   │  PostgreSQL   │      │     Redis     │      │    Workers (BullMQ)      │
   │  + RLS        │      │  cache/filas  │      │ lembretes, mensagens,    │
   │  + EXCLUDE    │      │  locks/holds  │      │ expirar holds/QR balcão, │
   │  (btree_gist) │      │               │      │ conciliação PSP/POS      │
   └───────────────┘      └───────────────┘      └────────────┬─────────────┘
                                                              │
       ┌───────────────────┬──────────────────┬───────────────┼──────────────┐
       ▼                   ▼                  ▼               ▼              ▼
   ┌─────────┐       ┌───────────┐     ┌─────────────┐ ┌────────────┐ ┌──────────┐
   │   PSP   │       │ Smart POS │     │  WhatsApp   │ │   Google   │ │ Storage  │
   │ (Split+ │       │ Cloud API │     │  Cloud API  │ │  Calendar  │ │(S3/R2 img│
   │ QR Pix) │       │ (Fase 2)  │     │             │ │  (Fase 2)  │ │+comprov.)│
   └─────────┘       └───────────┘     └─────────────┘ └────────────┘ └──────────┘
```

---

## 2. Estrutura do Monorepo (Turborepo + npm Workspaces)

```text
barber-saas/
├── .agents/rules/           # Regras de engenharia para agentes de IA
├── AGENTS.md                # Regras globais sempre ativas no repositório
├── specs/                   # Especificações de produto, regras, dados, POS e API
├── apps/
│   ├── api/                 # NestJS (monolito modular, Prisma/PostgreSQL, BullMQ)
│   └── web/                 # Next.js (App Router, Tailwind, PWA no /admin)
├── packages/
│   └── shared/              # Enums, DTOs/schemas, motor de preços puro e utils monetários
├── docker-compose.yml       # PostgreSQL 16 + Redis 7 para desenvolvimento local
├── turbo.json               # Pipeline de build, lint, typecheck e testes
└── package.json             # Workspaces npm e scripts unificados
```

---

## 3. Decisões Arquiteturais

| Tema | Decisão | Justificativa |
| --- | --- | --- |
| **Estilo** | Monolito modular em NestJS | Baixa complexidade operacional no MVP com fronteiras claras entre módulos para extração futura se necessário. |
| **Monorepo** | Turborepo + npm workspaces | Tipos de domínio, enums e motor de preços compartilhados entre `apps/api` e `apps/web`. |
| **Multi-tenancy** | `tenant_id` em todas as tabelas de negócio + PostgreSQL RLS | Isolamento forte em nível de banco de dados. Toda transação seta `SET LOCAL app.tenant_id = '<uuid>'`. |
| **Anti-overbooking** | `EXCLUDE USING gist (professional_id WITH =, tstzrange(starts_at, ends_at) WITH &&) WHERE (status IN ('hold','confirmed','in_progress'))` | Concorrência segura diretamente no banco. |
| **Pagamentos Online** | Interface `PaymentProvider` (Asaas / Mercado Pago / Pagar.me) | Evita custódia de dinheiro (split/subconta) e desacopla o core do PSP específico. |
| **Maquinetas (POS)** | Módulo `pos` + interface `PosProvider` | MVP opera com `ManualPosStrategy` (taxas configuradas); Fase 2 pluga `MercadoPagoPointProvider`, `StoneConnectProvider` ou `PagBankConnectProvider` sem alterar o módulo `payments`. |
| **Mensageria** | Interface `MessagingProvider` (Meta Cloud API) + BullMQ | Envio assíncrono, retentativas com backoff e DLQ fora do ciclo HTTP. |
| **Segredos** | Criptografia simétrica AES-256-GCM em repouso | Protege tokens OAuth de PSP, WhatsApp, Smart POS e Google Calendar (RN19). |
| **Observabilidade** | Pino JSON logs + `correlationId` + Sentry + Bull Board | Rastreabilidade ponta a ponta em webhooks e pagamentos. |

---

## 4. Módulos NestJS (`apps/api/src/modules/*`)

| Módulo | Responsabilidade |
| --- | --- |
| `auth` | Login, JWT + refresh token com rotação, convites, RBAC granular e OTP do cliente. |
| `tenants` | Cadastro da barbearia, slug, vitrine (`tenant_profiles`), configurações (`tenant_settings`). |
| `catalog` | Serviços, promoções, combos, regras de desconto e wrapper do motor de preços (`packages/shared`). |
| `staff` | Profissionais, vínculos serviço x profissional, expediente semanal e folgas/bloqueios. |
| `scheduling` | Cálculo de disponibilidade, holds, agendamentos, remarcação, cancelamento, walk-ins e serviços extras na cadeira. |
| `customers` | Clientes, deduplicação por telefone E.164, histórico e consentimentos LGPD. |
| `payments` | Cobrança online (`PaymentProvider`), QR Pix de balcão, links de pagamento, pagamentos manuais (maquineta/Pix avulso/dinheiro), pagamento misto, webhooks idempotentes, conciliação e estornos. |
| `pos` | Cadastro de maquinetas (`pos_terminals`), perfis de taxa (`pos_fee_rules`), contas externas (`external_bank_accounts`), cálculo de taxa estimada e interface `PosProvider` para Smart POS (Fase 2). |
| `cash-register` | Abertura/fechamento de sessão de caixa (`cash_sessions`), sangrias/suprimentos (`cash_movements`) e apuração de quebra/sobra. |
| `messaging` | Templates aprovados, envios transacionais, janela de 24h, filas e logs. |
| `reports` | Receita por período/serviço/profissional/método/canal, bruto x desconto x taxas x líquido, pendências de conciliação e exportação CSV. |
| `billing` | Planos SaaS, trial e assinatura mensal da barbearia. |
| `bot` *(Fase 2)* | Fluxo determinístico do chatbot WhatsApp. |
| `calendar-sync` *(Fase 2)* | Sincronização OAuth2 com Google Calendar. |

---

## 5. Interfaces de Integração (Ports & Adapters)

### 5.1 `PaymentProvider` (PSP Online e QR Pix de Balcão)
```ts
export interface PaymentProvider {
  createSubaccount(input: CreateSubaccountInput): Promise<SubaccountResult>;
  createPixCharge(input: CreatePixChargeInput): Promise<PixChargeResult>;
  createCardCheckout(input: CreateCardCheckoutInput): Promise<CardCheckoutResult>;
  cancelCharge(providerPaymentId: string): Promise<void>;
  refundPayment(input: RefundInput): Promise<RefundResult>;
  verifyWebhookSignature(headers: Record<string, string>, rawBody: Buffer): boolean;
  parseWebhookEvent(payload: unknown): NormalizedPaymentEvent;
}
```

### 5.2 `PosProvider` (Smart POS Cloud-to-Terminal — Fase 2)
```ts
export interface PosProvider {
  readonly providerKey: 'mercadopago_point' | 'stone_connect' | 'pagbank_connect';
  listTerminals(credentials: DecryptedCredentials): Promise<ExternalTerminal[]>;
  createPaymentIntent(input: CreatePosIntentInput): Promise<PosIntentResult>;
  cancelPaymentIntent(terminalId: string, intentId: string): Promise<void>;
  getPaymentIntentStatus(intentId: string): Promise<PosIntentStatus>;
  verifyWebhookSignature(headers: Record<string, string>, rawBody: Buffer): boolean;
  parseWebhookEvent(payload: unknown): NormalizedPosEvent;
}
```

---

## 6. Barramento de Eventos de Domínio

Eventos internos desacoplam agenda, pagamentos, caixa, mensageria e relatórios:
- `booking.held` → agenda job de expiração de hold (`hold_expires_at`).
- `booking.confirmed` → dispara confirmação por WhatsApp e agenda lembretes (24h e 2h).
- `booking.cancelled` → cancela lembretes pendentes e, se aplicável, aciona política de estorno.
- `booking.item_added` → recalcula `financial_status` do agendamento.
- `payment.confirmed` → atualiza `financial_status`, confirma reserva se estava em `hold` e alimenta caixa/relatórios.
- `payment.pending_review` → sinaliza pendência de conferência no painel do dono (ex.: Pix avulso Nubank).
- `payment.reconciled` / `payment.divergent` → atualiza `financial_status` e registra auditoria.
- `payment.refunded` → atualiza financeiro e, se dinheiro com caixa aberto, lança saída no caixa.
- `cash_session.closed` → consolida snapshot de fechamento diário e grava auditoria.

---

## 7. Plano de Entrega do MVP (11–14 Semanas)

| Etapa | Entregas Principais | Estimativa |
| --- | --- | --- |
| **0. Validação** | Entrevistas com 5–10 barbearias em Maceió, escolha final do PSP e validação de maquinetas mais usadas | 1–2 semanas |
| **1. Fundação** | Monorepo, CI, Auth/RBAC, Tenants, PostgreSQL + RLS, layout PWA | 1–2 semanas |
| **2. Catálogo e Equipe** | Serviços, motor de preços + desconto por serviço, profissionais e expediente | 1 semana |
| **3. Agenda e Disponibilidade** | Slots disponíveis, holds, `EXCLUDE USING gist`, agenda mobile + walk-in + extras | 1–2 semanas |
| **4. Vitrine e Reserva Pública** | Páginas SSR/ISR `/{slug}`, reserva sem login, OTP | 1–2 semanas |
| **5. Pagamentos Online (PSP)** | Onboarding PSP, checkout Pix/cartão, links de pagamento, webhooks idempotentes | 2 semanas |
| **6. PDV, Maquinetas, Pix Avulso e Caixa** | Cadastro de maquinetas/taxas, contas externas (Nubank), QR Pix de balcão, baixa mista, fila de conferência e sessão de caixa | 1–2 semanas |
| **7. WhatsApp Transacional** | Confirmação, lembretes 24h/2h, OTP e gestão de opt-in/opt-out | 1 semana |
| **8. Financeiro e Piloto** | Dashboards bruto/desconto/taxas/líquido + piloto em 2–3 barbearias | 2 semanas |
