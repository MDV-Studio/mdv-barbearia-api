# Roteiro de testes manuais no Postman

Importe a [collection atualizada](mdv-barbearia-api.postman_collection.json). O export **My Apis** contém 12 requisições de Health, Auth e testes negativos, sem respostas salvas. O checklist usa essas pastas como a cobertura já percorrida que você informou. Os resultados de cada requisição precisam ser conferidos no Postman.

## Preparação

1. Suba PostgreSQL e Redis, aplique as migrations e inicie a API conforme o [README do projeto](../README.md). A collection aponta para `http://localhost:3001/api/v1`.
2. Evite selecionar um ambiente com variáveis antigas de mesmo nome. Use uma API local ou de homologação com dados descartáveis.
3. Rode **00 → Gerar dados de uma rodada nova**. O teste escolhe slug, e-mails isolados e um dia futuro de expediente. Se for testar SMTP, substitua `ownerEmail` por uma caixa que você possa abrir, antes de registrar a conta.
4. A senha inicial é `SenhaForte@123`. Em **02**, rode **Register Tenant → Login → Me**. Tokens, IDs e chaves de idempotência são preenchidos pelos scripts. Rode Refresh e Logout quando for validar sessão e faça Login novamente antes de continuar. O Postman gerencia o cookie para o host da API.

## Seed para testar os GETs

Com a API local em execução, rode na raiz do projeto:

```powershell
npm run db:seed
```

Para outra porta local, defina `$env:SEED_API_URL = 'http://localhost:3002/api/v1'` antes do comando. Use um banco descartável migrado. O seed envia os [dados de exemplo](seed-data.json) às mesmas rotas usadas no Postman. Cada execução cria um tenant novo e preserva os dados de execuções anteriores. Se falhar após registrar o tenant, os dados já gravados ficam no banco.

| Dados criados                                                                                                  | Rotas do seed                                                                         |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Barbearia de teste, owner, perfil e regras                                                                     | `POST /auth/register-tenant`, `PUT /admin/profile`, `PUT /admin/settings`             |
| Corte Degradê de 45 min por R$ 50 e profissional Carlos Silva                                                  | `POST /admin/services`, `POST /admin/professionals`                                   |
| Vínculo do corte e expediente de segunda a sábado                                                              | `PUT /admin/professionals/:id/services`, `PUT /admin/professionals/:id/working-hours` |
| Dois clientes e duas reservas em horários livres futuros, uma manual e outra pelo site para pagar na barbearia | `POST /admin/appointments`, `POST /public/:slug/quote`, `POST /public/:slug/bookings` |

Copie as variáveis impressas no terminal para a collection. Faça **02 → Login** com o e-mail gerado e a senha `SenhaForte@123` para preencher `accessToken`. Abra as requisições GET das pastas **04**, **08**, **09** e **10** para consultar tenant, serviços, profissionais, agenda, clientes, vitrine e status da reserva. Use o modo manual para convites, folgas, alterações de comanda, OTP, recuperação e integrações reais.

## Checklist de execução

| Ordem | Validar no Postman                                     | Resultado esperado                                                                                                                                                                                                                         |
| ----- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1     | [ ] **04** — perfil e configurações                    | Owner consulta e salva dados da barbearia e regras de agendamento.                                                                                                                                                                         |
| 2     | [ ] **05** — convite e RBAC                            | Convite aceito, token separado do profissional e 403 ao tentar editar configurações.                                                                                                                                                       |
| 3     | [ ] **08** — serviço, profissional, expediente e folga | Vincule o corte de 45 min ao profissional. O serviço começa em R$ 50 e é editado para R$ 55 no roteiro. Para verificar o efeito da folga, consulte a disponibilidade da pasta 09 antes e depois de remover o bloqueio, usando o mesmo dia. |
| 4     | [ ] **09** — agenda e clientes                         | Reserva manual retorna 201, replay mantém o ID e colisões retornam 409. Confira comanda, extra sem desconto, desconto auditado, histórico, opt-out e 403 para o profissional.                                                              |
| 5     | [ ] **10** — vitrine e reserva pública                 | Cotação e reserva no local têm o mesmo preço. Confira replay, status com credencial, 404 sem credencial e rejeição do checkout antecipado nesta etapa.                                                                                     |
| 6     | [ ] **06** — dashboard                                 | Consulte períodos diário, mensal, semestral e anual. O refresh retorna 202 e depende do worker para atualizar os dados.                                                                                                                    |
| 7     | [ ] **12** — CORS e isolamento                         | Origem permitida recebe o header com credenciais. Origem bloqueada fica sem autorização CORS. O token do segundo tenant recebe 404 ao consultar a reserva do primeiro.                                                                     |
| 8     | [ ] **07** — WhatsApp e handoff                        | Challenge válido devolve o texto, token incorreto retorna 403. Com a Meta configurada, valide status da conta e resolução de um handoff real.                                                                                              |
| 9     | [ ] **11** — OTP e área do cliente                     | Reserve para o número controlado, receba o código, confirme sessão, tente reutilizar o código, liste, remarque e cancele a reserva de teste.                                                                                               |
| 10    | [ ] **13** — reset de senha                            | Confira entrega do e-mail, confirmação, rejeição do token reutilizado e login com a nova senha.                                                                                                                                            |

A pasta **14** desativa o serviço descartável. Use após terminar as reservas. Execute por pasta ou por requisição na ordem acima. As pastas de OTP e recuperação aguardam códigos recebidos fora do Postman.

## Dados para integrações

- **WhatsApp/Meta** — preencha `whatsappWabaId`, `whatsappPhoneNumberId`, `whatsappDisplayPhone` e `whatsappAccessToken` com os dados da conta de homologação. Ajuste `whatsappVerifyToken` para o valor de `WHATSAPP_WEBHOOK_VERIFY_TOKEN` da API. Gere um handoff pelo WhatsApp e rode a listagem para capturar `handoffSessionId`.
- **OTP** — preencha `otpPhoneE164` com um número de teste seu no formato E.164 (`+5582...`). Rode as duas primeiras requisições da pasta 11 antes de solicitar o código. Preencha `otpCode` com o código recebido. O roteiro captura a reserva e busca outro horário livre antes de remarcar.
- **SMTP** — configure `PASSWORD_RESET_SMTP_URL` e as demais variáveis de e-mail do `.env.example`. Use o token do link em `resetToken`. A nova senha de teste é `NovoAcessoPostman@2026`. Rode esta pasta por último, pois altera a senha do owner.
- **CORS** — `allowedOrigin` vem com `http://localhost:3000`. Ajuste se a API usa outro valor em `CORS_ORIGINS`.

Mantenha credenciais reais e códigos de uso único em variáveis locais. Limpe esses valores antes de exportar a collection.

## Verificações complementares

- [ ] **Reuso do refresh:** faça login, guarde o cookie de teste, execute Refresh, reponha o cookie antigo e repita Refresh. Confira 401, e, no banco de teste, verifique a revogação da família. Faça Login novamente.
- [ ] **Concorrência real:** abra duas abas de criação de reserva e envie o mesmo slot livre com chaves diferentes quase ao mesmo tempo. Espere um 201 e um 409. O conflito sequencial da pasta 09 cobre o slot já ocupado.
- [ ] **RLS no banco e worker:** o 404 da pasta 12 valida a API de fora. Teste RLS com role sem superuser e sem `BYPASSRLS` e a expiração do hold na suíte de integração com PostgreSQL e Redis. O checkout com hold dependente de PSP continua no roadmap.
- [ ] **Navegador e integrações reais:** verifique CORS com o site, recebimento de OTP, e-mail SMTP, webhook Meta e conversa de handoff. POS, caixa, pagamentos, assinatura e CSV seguem as specs das próximas entregas.
