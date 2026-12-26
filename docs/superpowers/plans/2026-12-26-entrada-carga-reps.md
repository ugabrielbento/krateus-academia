# Entrada de Carga e Repetições — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (execução Native escolhida pelo responsável). Steps use checkbox (`- [ ]`) syntax.

**Goal:** Trocar a digitação de repetições por botões 1–30, adicionar chips de carga com última carga indicada e manter histórico por exercício.

**Architecture:** `app.js` ganha helpers de histórico (`lastReps`) e renderização de chips/grade; `index.template.html` e `app.css` recebem os novos controles; o valor de repetições fica no `input#reps hidden`, mantendo o restante do fluxo de série intacto.

**Spec:** `docs/superpowers/specs/2026-12-26-entrada-carga-reps-design.md`

## Global Constraints

- PT-BR, offline, sem dependências; `kfsetsV8` schema 21 aditivo (`lastReps: {}`).
- Carga digitável para valores quebrados + chips `1, 5, 10, 15, 20, 30, 40, 50, 60, 80, 100` e última carga.
- Repetições somente botões 1–30; última repetição pré-selecionada.
- Não alterar motor/planos/troca; preservar alterações existentes no worktree.
- Commits por caminho explícito.

### Task 1: Entrada prática de carga e repetições com histórico

**Files:**
- Modify: `src/v21/index.template.html`, `src/v21/app.css`, `src/v21/app.js`
- Test: `tests/e2e-v21.mjs`

**Interfaces:**
- Consumes: `state.lastLoads`, `lastLoadFor`, `completeSetAction`, `renderExecution`, `bindExecution`.
- Produces: `state.lastReps` (`Record<exerciseId, number>`), `lastRepsFor(exerciseId, date)`, `#loadChips`, `#repsGrid` com `.rep-btn[data-reps="1..30"]`, `#reps` hidden, `#load` preservado.

- [ ] **Step 1: Escrever/atualizar testes E2E falhando em `tests/e2e-v21.mjs`**
  - `submitSet` passa a clicar `#repsGrid [data-reps="${reps}"]` em vez de `fill('#reps')`.
  - Ajustar asserts existentes de `#load` vazio para última carga indicada (`42,5` após correção; `40` no teste de progressão) e `#reps` salvo via grid ao editar.
  - Novo teste: iniciar treino, conferir chips de carga e grade 1–30; clicar chip `15` preenche `#load`; selecionar `10` reps; registrar série; após descanso, conferir carga/repetição pré-indicadas (`20`/`10` ou último valor) e `aria-pressed=true`; concluir sessão; recarregar e iniciar/abrir próxima sessão (ou próxima série) confirmando persistência de `state.lastReps[id]` e pré-seleção; editar série concluída e conferir valores salvos; console limpo.
- [ ] **Step 2: Rodar/build e confirmar falha**

Run: `node scripts/build-v21.mjs; node tests/e2e-v21.mjs`
Expected: FAIL porque `#repsGrid`/`#loadChips` ainda não existem e `#load` não é preenchido pelo histórico.

- [ ] **Step 3: Implementar template/CSS/app**
  - `index.template.html`: substituir `input-grid` por bloco de carga (`#load`, `#loadChips`, `#loadHint`) e bloco de repetições (`#reps` hidden, `#repsGrid`); manter `#completeSetBtn`, `#suggestion`, `#setError`.
  - `app.css`: estilos `.set-fields`, `.load-picker`, `.load-chips`, `.load-chip(.active)`, `.reps-picker`, `.reps-grid` (10 colunas; 6 no mobile), `.rep-btn(.active)`; 34px+ de toque.
  - `app.js`:
    - `freshState()`/`loadState()`: `lastReps: {}` aditivo/normalizado; `lastRepsFor(exerciseId, date)` usa `state.lastReps` e cai para última sessão concluída.
    - `completeSetAction`: ao registrar/corrigir, salvar `state.lastReps[ex.exerciseId] = reps`.
    - `renderExecution`: editar mostra valores salvos; nova série pré-preenche carga com `lastLoad` (texto vírgula) e `#reps`/grade com `lastReps`; renderizar `#loadChips` (última carga + presets, ativo pelo valor atual) e grade 1–30 com `aria-pressed`; atualizar hint/placeholder.
    - `bindExecution`: clique em chip preenche `#load` e sincroniza ativo; input em `#load` sincroniza chip ativo; delegação em `#repsGrid` grava `#reps` e alterna `active`/`aria-pressed`; `applySuggestion` preenche carga e foca a repetição selecionada/primeiro botão.
- [ ] **Step 3b: Apagar histórico com confirmação**
  - `renderProgress` adiciona seção "Apagar histórico" com botão, confirmação "Sim, apagar histórico" e cancelar.
  - `clearTrainingHistory` limpa `sessions`, `cycles`, `programStart`, `nextCycleSettings`, `activeSessionId`, `xp`, `lastLoads`, `lastReps`, `legacyLog`, `legacyMarks`, `restChoices`; preserva `auth`, `profile`, `imc` e ajustes do plano; salva, fecha o diálogo, redesenha e mostra toast.
  - E2E cobre cancelar, confirmar e persistência após recarga.

- [ ] **Step 4: Build + unidade + E2E verdes**

Run: `node scripts/build-v21.mjs; node --test tests/engine-v21.test.mjs; node tests/e2e-v21.mjs`
Expected: unidade 14/14 PASS; E2E todos PASS.

- [ ] **Step 5: Commit**

```bash
git add -- src/v21/index.template.html src/v21/app.css src/v21/app.js tests/e2e-v21.mjs
git commit -m "feat: entrada pratica de carga e repeticoes com historico" -- src/v21/index.template.html src/v21/app.css src/v21/app.js tests/e2e-v21.mjs
```

### Task 2: Documentação

**Files:** Modify `README.md`, `CHANGELOG.md`, `docs/DECISOES-E-LACUNAS.md`, `docs/TESTES.md`.

- [ ] **Step 1:** adicionar bullets/linha sobre entrada prática de carga/repetições e histórico; atualizar contagem real dos testes v21.
- [ ] **Step 2:** `git diff --check -- README.md CHANGELOG.md docs/DECISOES-E-LACUNAS.md docs/TESTES.md` (sem saída, exit 0) e commit `docs: registra entrada pratica de carga e repeticoes`.
