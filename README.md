# mdv-barbearia-api

Backend API SaaS multi-tenant para barbearias em **NestJS + Clean Architecture**: autenticação **JWT RS256 + RBAC**, agendamento anti-overbooking com **PostgreSQL RLS + `EXCLUDE USING gist`**, motor de preços puro em centavos, PDV/Caixa (maquinetas com perfil de taxas, QR Pix dinâmico no balcão, Pix avulso com conferência e dinheiro), filas **Redis + BullMQ** e integração oficial **WhatsApp Cloud API**.

## Estrutura do Projeto

- `packages/shared` — Enums de domínio, helpers monetários em centavos e motor de preços puro testado (`@mdv-barbearia-api/shared`).
- `apps/api` — Backend NestJS em Clean Architecture (`domain/`, `application/`, `infra/`, `presentation/`), Prisma/PostgreSQL + RLS + `EXCLUDE USING gist`, Zod (`BaseCommand` + `ApiSuccessResponse` / `ApiErrorResponse`), BullMQ e gateways (`PaymentProvider`, `PosProvider`, `MessagingProvider`).

## Como começar localmente

```bash
# 1. Copie as variáveis de ambiente e configure CORS_ORIGINS + chaves RS256
cp .env.example .env

# 2. Suba PostgreSQL 16 + Redis 7
npm run db:up

# 3. Instale as dependências
npm install

# 4. Gere o client Prisma e rode os testes do motor de preços
npm --workspace @mdv-barbearia-api/api run prisma:generate
npm --workspace @mdv-barbearia-api/shared run test

# 5. Inicie a API em desenvolvimento (http://localhost:3001/api/v1)
npm run dev
```
