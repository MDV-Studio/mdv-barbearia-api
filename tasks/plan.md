# Plano Técnico SDD — Onda 1 Backend (`mdv-barbearia-api`)

## Escopo desta entrega
1. **`staff` — Listagem de bloqueios (`GET /api/v1/admin/professionals/:id/time-off`):**
   - `ListTimeOffsCommand` (`from?`, `to?` ISO datetime opcionais, validando `from < to`).
   - `ListTimeOffsUseCase` (em `UnitOfWork.runInTenantTransaction`, valida escopo `professional` -> `ForbiddenError` se tentar outro `professionalId`, valida existência do profissional -> `ResourceNotFoundError`).
   - `TimeOffsListResponse` + `timeOffsListDataSchema` (`ApiSuccessResponse`).
   - Endpoint `GET /api/v1/admin/professionals/:id/time-off` em `ProfessionalsController`.
2. **`public-booking` — Slugs públicos (`GET /api/v1/public/slugs`):**
   - `PublicBookingRepository.listActiveSlugs()` (tenants `active` ou `trial` vigente).
   - `ListPublicSlugsUseCase` + `PublicSlugsResponse` + `PublicSlugsController` (`@Public()`, `@Controller('public')`, `@Get('slugs')`).
3. **Verificação:**
   - Novos testes unitários em `apps/api/test/staff/list-time-offs.spec.ts` e `apps/api/test/public-booking/list-public-slugs.spec.ts`.
   - Executar `typecheck`, `lint`, `build` e `node --test`.
