# Barber SaaS

Plataforma web SaaS multi-tenant para barbearias: **vitrine pública (SEO)**, **agendamento sem login com pagamento antecipado online**, **painel PWA + PDV/Caixa completo** (maquinetas com perfil de taxas, QR Pix dinâmico no balcão, Pix avulso com conferência e dinheiro) e **WhatsApp oficial (Cloud API)**.

## Estrutura do Monorepo

- `specs/` — Especificações completas de produto, regras de negócio, arquitetura, modelo de dados, guia de maquinetas/POS/Pix avulso/caixa e contratos REST.
- `AGENTS.md` e `.agents/rules/` — Regras de engenharia e invariantes de domínio para desenvolvimento assistido por IA.
- `packages/shared` — Enums de domínio, helpers monetários em centavos e motor de preços puro testado.
- `apps/api` — Backend NestJS (monolito modular, Prisma/PostgreSQL + RLS + `EXCLUDE USING gist`, BullMQ, `PaymentProvider` e `PosProvider`).
- `apps/web` — Frontend Next.js App Router (vitrine `/{slug}` SSR/ISR + painel administrativo PWA `/admin`).

## Como começar localmente

```bash
# 1. Copie as variáveis de ambiente
cp .env.example .env

# 2. Suba PostgreSQL 16 + Redis 7
npm run db:up

# 3. Instale as dependências do monorepo
npm install

# 4. Rode os testes do motor de preços compartilhado
npm test --workspace=@barber-saas/shared

# 5. Inicie API e Web em desenvolvimento
npm run dev
```

Consulte [specs/README.md](./specs/README.md) para o índice completo das especificações e [specs/05-payments-pos-and-cash.md](./specs/05-payments-pos-and-cash.md) para os detalhes de integração com maquinetas (POS), Pix avulso e fechamento de caixa.
