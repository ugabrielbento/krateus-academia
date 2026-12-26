# Estrada de Conquistas, perfil, títulos e ranking — plano

**Objetivo:** implementar a gamificação viciante (estrada + baús + ofensiva), perfil com 100 títulos por XP e API local de ranking com CPF protegido.
**Arquitetura:** app offline em DOM puro no HTML único; API Node (`http` + `node:sqlite` + `scrypt`/HMAC) servindo o build e `/api/*`; catálogo de títulos compartilhado entre app e servidor.
**Testes:** `tests/engine-v21.test.mjs`, `tests/rank-api.test.mjs`, `tests/e2e-v21.mjs`, `tests/profile-ranking.mjs` (Chrome real via Playwright Core).

## Tarefas
- [x] **1. Estrada de Conquistas e baús** (`app.js`, `app.css`): `TRAIL_WEEKS` (4 semanas, 20 treinos, 12 nós), `trailState`, render da estrada, `claimChest` com XP e `state.chests`, toast e persistência; gancho no treino concluído.
- [x] **2. Ofensiva no cabeçalho** (`index.template.html`, `app.css`, `app.js`): `#streakText` dentro do chip de XP com `🔥 N`, só visível com ofensiva ativa; `renderHeader` atualizado.
- [x] **3. Títulos e perfil** (`titles.js`, `build-v21.mjs`, `index.template.html`, `app.js`, `app.css`): 100 títulos; botão Perfil na barra; modal com identidade, estatísticas, ranking, próximo título, grade de 100 títulos e equipar; cadastro com Nome/Sobrenome.
- [x] **4. CPF protegido e API** (`app.js`, `scripts/rank-server.mjs`, `.gitignore`): CPF só como hash (sem máscara ou exibição no login/perfil/ranking), registro/login/sync/ranking, decay de 20 pts/dia, token com hash, validação de título bloqueado, reset do XP/ranking/título ao apagar histórico; sincronização ao concluir treino, resgatar baú e equipar título.
- [x] **5. Testes**: API (rank-api) cobre CPF/duplicidade/login/ranking/decay/título; E2E online (profile-ranking) cobre cadastro CPF, onboarding, perfil, 100 títulos, equipar no ranking, reload e login; E2E offline cobre estrada, baús, gancho e mobile.
- [x] **6. Documentação**: `docs/RANKING.md`, README, CHANGELOG, DECISOES, TESTES e este plano/desenho.

## Verificação
```powershell
node scripts/build-v21.mjs
node tests/engine-v21.test.mjs
node tests/rank-api.test.mjs
node tests/profile-ranking.mjs
node tests/e2e-v21.mjs
```
Resultado final registrado em `docs/TESTES.md` e `reports/`.
