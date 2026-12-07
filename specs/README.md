# Barber SaaS — Especificações Técnicas e de Produto

Documentação oficial de engenharia de requisitos, regras de negócio, arquitetura, modelo de dados e pagamentos presenciais/online do **Barber SaaS**.

- **Versão:** 1.1 (MVP expandido com PDV/Caixa, Maquinetas, Pix Avulso e Conciliação)
- **Mercado inicial:** Barbearias de Maceió (AL)
- **Stack:** Monorepo Turborepo · Next.js (App Router + PWA) · NestJS (Monolito Modular) · PostgreSQL (RLS + `btree_gist`) · Redis + BullMQ

---

## Índice de Especificações

| Documento | Conteúdo |
| --- | --- |
| [01-product-requirements.md](./01-product-requirements.md) | Visão, atores, escopo por fase, Requisitos Funcionais (`RF01–RF73`), Requisitos Não Funcionais e Histórias de Usuário (`US01–US32`) |
| [02-business-rules.md](./02-business-rules.md) | Regras de negócio completas (`RN01–RN32`): agenda, motor de preços, descontos, online vs presencial, maquinetas, Pix avulso, caixa e LGPD |
| [03-architecture.md](./03-architecture.md) | Diagrama de arquitetura, monorepo, módulos NestJS, motor de preços, abstrações `PaymentProvider` / `PosProvider` / `MessagingProvider`, eventos e plano de entrega |
| [04-data-model.md](./04-data-model.md) | Modelo relacional PostgreSQL completo, multi-tenancy (RLS), constraint anti-overbooking (`EXCLUDE USING gist`), tabelas de PDV, maquinetas, contas externas e caixa |
| [05-payments-pos-and-cash.md](./05-payments-pos-and-cash.md) | Guia técnico profundo: os 6 cenários de pagamento, como funcionam as maquinetas no Brasil (Manual, Cloud Smart POS vs TEF), Pix avulso (Nubank), pagamento misto, conciliação e fechamento de caixa |
| [06-api-contracts.md](./06-api-contracts.md) | Contratos de API REST (Vitrine pública, Painel admin, PDV/Caixa, Maquinetas/Conciliação e Webhooks), cabeçalhos de idempotência e padrões de erro |

---

## Decisões Fechadas (D1–D12)

| # | Decisão | Definição |
| --- | --- | --- |
| **D1** | Formato | Webapp único (vitrine pública + painel administrativo). Painel como PWA, mobile-first. Sem app nativo no MVP. |
| **D2** | Desconto por pagamento antecipado | Vale **somente para pagamento integral antecipado online** confirmado pelo PSP. Sinal e pagamento no local nunca geram desconto automático de antecipação. |
| **D3** | Granularidade do desconto | **Configurável por serviço**, pela barbearia. Existe um percentual padrão do tenant que cada serviço pode herdar (`inherit`), sobrescrever (`custom`) ou desativar (`none`). |
| **D4** | Promoção x desconto | **Não acumulam.** Se o serviço ou combo já está em promoção ativa, o desconto de antecipação **não é aplicado**. |
| **D5** | Pagamentos online | Via PSP com split ou subconta (o dinheiro vai direto à barbearia). A plataforma nunca custodia valores. |
| **D6** | WhatsApp | API oficial da Meta (Cloud API), direta ou via BSP. Sem bibliotecas não oficiais. |
| **D7** | Arquitetura | Monolito modular NestJS, multi-tenant com `tenant_id` em todas as tabelas de negócio e PostgreSQL Row Level Security (RLS). |
| **D8** | Maquinetas no MVP | O MVP opera de forma **universal** (funciona com qualquer maquineta do mercado) via cadastro de terminais + perfis de taxa estimada no PDV, somado a **QR Code Pix Dinâmico no Balcão** via PSP para baixa automática. |
| **D9** | Integração Smart POS (Fase 2) | A arquitetura já nasce com a abstração `PosProvider` (padrão *Cloud-to-Terminal*: Mercado Pago Point API, Stone Connect / Pagar.me, PagBank Connect). TEF tradicional (SiTef/PayGo) está fora de escopo por custo/complexidade para barbearias pequenas. |
| **D10** | Pix Avulso (Nubank e bancos externos) | Suportado como canal explícito (`manual_direct_pix`) com cadastro da conta destino e **fluxo de conferência/conciliação pelo dono** no fechamento de caixa, já que bancos como Nubank não oferecem webhook aberto para chaves estáticas. |
| **D11** | Visão dupla Reserva + Pagamento | Todo agendamento mantém **status operacional de agenda** separado do **status financeiro da comanda**, suportando múltiplos pagamentos (pagamento dividido/misto), acréscimo de serviços na cadeira e atendimentos avulsos (*walk-in*). |
| **D12** | Fechamento de Caixa | O MVP inclui sessão de caixa diária (`cash_sessions`) para controle de dinheiro em espécie, conferência de lotes de maquinetas e revisão de Pix avulsos no fim do expediente. |

---

## Pontos em Aberto para Validação

1. **PSP principal do MVP:** comparar taxas de Pix/cartão, split/subconta e facilidade de KYC entre Asaas, Mercado Pago (que também facilita Smart POS Point na Fase 2) e Pagar.me.
2. **Monetização inicial:** somente mensalidade SaaS no piloto ou também taxa percentual via split no pagamento online.
3. **Política padrão de cancelamento e no-show** sugerida no onboarding das barbearias.
4. **Parcelamento no cartão online e no local:** definir se o desconto de antecipação vale apenas à vista (recomendado: sim).
5. **Número de WhatsApp no piloto:** número próprio por barbearia desde o dia 1 ou número compartilhado da plataforma no piloto.
6. **Planos e preços do SaaS** e marca/domínio definitivo.

---

## Glossário

| Termo | Significado |
| --- | --- |
| **Tenant** | Uma barbearia cliente da plataforma. |
| **Hold** | Reserva temporária de um horário enquanto o pagamento online está pendente. |
| **No-show** | Cliente que não comparece ao horário marcado. |
| **Walk-in** | Atendimento avulso de cliente que chegou sem agendamento prévio. |
| **PSP** | Provedor de serviços de pagamento online e split (ex.: Asaas, Mercado Pago, Pagar.me). |
| **POS / Maquineta** | Terminal físico de pagamento com cartão/Pix usado no balcão. |
| **Smart POS (Cloud-to-Terminal)** | Maquineta Android conectada à internet que recebe ordens de cobrança via API REST na nuvem e notifica o resultado via webhook. |
| **Pix de Balcão (PSP)** | QR Code Pix dinâmico gerado na hora pelo painel via PSP, com baixa automática por webhook. |
| **Pix Avulso** | Transferência Pix feita manualmente pelo cliente diretamente para a chave estática da barbearia (ex.: Nubank), exigindo conferência no extrato. |
| **Comanda** | Visão financeira de um atendimento (agendado ou walk-in), somando itens originais + extras e todos os pagamentos vinculados. |
| **Split** | Divisão automática de um pagamento online entre a subconta da barbearia e a plataforma. |
| **RLS** | Row Level Security — isolamento de linhas por `tenant_id` aplicado diretamente no PostgreSQL. |
| **OTP** | Código numérico de uso único enviado via WhatsApp para o cliente gerenciar seus agendamentos sem senha. |
| **Snapshot** | Cópia congelada de preços, promoções e descontos no momento da reserva/inclusão do item. |
| **NSU / Auth Code** | Número Sequencial Único ou código de autorização impresso no comprovante da maquininha. |
