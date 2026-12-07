---
description: Diretrizes de frontend Next.js, vitrine SSR/SEO, painel PWA mobile-first e UX de agenda + PDV em pt-BR.
---

# Regra 05 — Frontend, Vitrine SEO e Painel PWA

## Separação Clara de Experiências (`apps/web`)
1. **Vitrine Pública e Reserva (`/{slug}`, `/{slug}/agendar`, `/{slug}/meus-agendamentos`):**
   - Renderização **SSR/ISR** no Next.js App Router para SEO local (meta tags dinâmicas, Open Graph e JSON-LD `LocalBusiness`).
   - Meta de performance: **LCP < 2,5 s em 4G**. Imagens sempre otimizadas (`next/image`, dimensões explícitas).
   - Fluxo de reserva sem login em **no máximo 5 etapas**; sempre exibir comparação clara entre **"Pagar agora (com desconto)"** e **"Pagar no local"** usando o retorno oficial de `POST /public/:slug/quote`.
   - Quando um serviço estiver em promoção/combo, exibir claramente por que o desconto de antecipação não acumula (D4/RF13).
2. **Painel Administrativo e PDV (`/admin/*`):**
   - **PWA mobile-first** projetado para uso com uma mão entre atendimentos.
   - Todo card de agendamento na agenda deve mostrar simultaneamente:
     - **Status da agenda** (Confirmado, Em atendimento, Concluído, Falta); e
     - **Badge financeiro** claro (`Pago online`, `Pago local`, `Parcial`, `Pendente`, `Conferir Pix`).
   - **Gaveta de Recebimento (PDV) em no máximo 3 toques:**
     - Exibir saldo restante em destaque + botões grandes para: `QR Pix Balcão (Automático)`, `Maquineta`, `Pix Avulso (Nubank/outro)` e `Dinheiro`.
     - Permitir adicionar serviço extra ou dividir em mais de uma forma de pagamento sem sair da tela da comanda.

## Regras de UI, Acessibilidade e Formatação
- Todo texto voltado ao usuário final deve estar em **português do Brasil natural e direto** (evitar jargão técnico como "tenant", "hold" ou "reconciliation" na tela — use "barbearia", "reserva temporária", "conferir Pix").
- Formatação de moeda sempre a partir de `*_cents` via helper compartilhado (`formatBRL(cents)` -> `R$ 45,00`).
- Contraste mínimo **WCAG AA**, navegação por teclado e rótulos acessíveis (`<label>`, `aria-label`) em todos os inputs e botões de ícone.
- Em ações críticas (registrar pagamento, gerar QR Pix, fechar caixa, aprovar Pix avulso), enviar sempre `Idempotency-Key` (UUID gerado por intenção do usuário) e desabilitar o botão durante a requisição para evitar clique duplo.
