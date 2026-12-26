# Troca de Exercício na Sessão — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir trocar qualquer exercício da sessão em andamento por até 2 alternativas atuais do mesmo músculo/função, antes da primeira série, registrando o original no histórico.

**Architecture:** O motor (`engine.js`) ganha `alternativesFor` com a lista curada de exercícios arcaicos/em desuso e pontuação de atualidade/função. A UI (`app.js` + `index.template.html` + `app.css`) adiciona botão e diálogo na execução e troca os campos do exercício no objeto da sessão. Testes de unidade cobrem o motor; E2E Chrome cobre o fluxo real e persistência.

**Tech Stack:** JavaScript puro em HTML único offline (motor puro + DOM), Node test runner, Playwright Core com Chrome headless, build próprio `scripts/build-v21.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-26-troca-exercicio-design.md`

## Global Constraints

- Interface 100% PT-BR; HTML único offline; sem novas dependências.
- Estado local `kfsetsV8` (schema 21) preservado; campos novos da sessão são aditivos (`swappedFrom`, `swappedAt`).
- A troca vale só para a sessão em andamento; nunca altera `state.cycles`, plano ou ciclos futuros.
- Troca disponível para qualquer exercício, mas somente enquanto nenhuma série foi registrada.
- Até 2 alternativas, determinísticas, do mesmo músculo principal; nunca relaxar modo de equipamento (`home` bloqueia Máquina/Polia) nem limitações (ombro/joelho/lombar).
- Alternativas só atuais: excluir padrões arcaicos/em desuso e máquinas obsoletas; priorizar equipamentos atuais.
- Não editar `sources/` (v20 imutável). Alterações de produto só em `src/v21/`, testes em `tests/`, docs em `docs/`, `README.md`, `CHANGELOG.md`.
- Commits pequenos e por caminho explícito, sem incluir alterações alheias já presentes no worktree.

## Review Focus

- Tentativa de trocar depois de registrar série: botão não aparece, handler não altera a sessão; o E2E da Task 2 cobre.
- Recarga/retomada da sessão: novo exercício e `swappedFrom` persistem; o E2E da Task 2 cobre.
- Alternativas de Leg Press: não podem trazer outra prensa/máquina obsoleta nem exercício arcaico; o teste de unidade da Task 1 cobre.
- Restrições do plano: alternativa nunca viola limitação ou modo casa; o teste de unidade da Task 1 cobre.
- Ausência de alternativa compatível (ex.: casa + todas as limitações): diálogo avisa, não quebra e não altera o exercício; o E2E da Task 2 cobre com lista vazia.

---

### Task 1: Motor de alternativas atuais

**Files:**
- Modify: `src/v21/engine.js`
- Test: `tests/engine-v21.test.mjs`

**Interfaces:**
- Consumes: `records`, `byId`, `allowedByEquipment`, `allowedByLimitations`, `family`, `LEVEL_LABEL`, `LEVEL_RANK`, `LIMITATIONS`, `EQUIPMENT_MODES`, `SLOT_RULES`.
- Produces: `engine.alternativesFor(exerciseId, options)` onde `options = { group, equipment = 'academy', level = 'intermediate', limitations = [], excludeIds = new Set(), limit = 2 }`; retorna array (até `limit`) de objetos de registro do motor (`id`, `name`, `index`, `equip`, `groups`, `mechanic`, `norm`, ...) ordenados por pontuação decrescente e nome; `exerciseId` inexistente retorna `[]`.

- [ ] **Step 1: Escrever testes falhando em `tests/engine-v21.test.mjs`**

Adicionar após o último teste existente:

```js
test('alternativas de troca: exercícios atuais do mesmo grupo, outro equipamento e restrições respeitadas', () => {
  const base = { group: 'Quadríceps', equipment: 'academy', level: 'intermediate', limitations: [], excludeIds: new Set(), limit: 2 };
  const alts = engine.alternativesFor('Leg_Press', base);
  assert.equal(alts.length, 2);
  for (const a of alts) {
    assert.ok(a.groups.includes('Quadríceps'));
    assert.notEqual(a.id, 'Leg_Press');
    assert.notEqual(a.equip, 'Máquina');
    assert.equal(a.mechanic, 'Composto');
    assert.ok(!/(alavanca|behind|atras da cabeca|guilhotina|jefferson|sissy|zercher|good morning|bom dia|agachamento deitado|agachamento na cadeira|reverse hyper|glute.?ham|wrist roller|pescoco|treno|sled|rope climb|muscle.?up|kipping|snatch|clean|jerk|burpee)/.test(a.norm), a.id);
  }
  const knee = engine.alternativesFor('Leg_Press', { ...base, limitations: ['knee'] });
  assert.equal(knee.length, 2);
  for (const a of knee) assert.ok(!E.LIMITATIONS.knee.blocked.test(a.norm), a.id);
  const home = engine.alternativesFor('Leg_Press', { ...base, equipment: 'home' });
  assert.equal(home.length, 2);
  for (const a of home) assert.ok(!['Máquina', 'Polia'].includes(a.equip), a.id);
  const allOther = new Set(engine.records.filter(a => a.strength && a.groups.includes('Quadríceps') && a.id !== 'Leg_Press').map(a => a.id));
  const fallback = engine.alternativesFor('Leg_Press', { ...base, excludeIds: allOther });
  assert.equal(fallback.length, 2, 'fallback completa com opções permitidas da sessão');
  assert.ok(fallback.every(a => a.id !== 'Leg_Press' && a.groups.includes('Quadríceps')));
  const back = engine.alternativesFor('Wide-Grip_Lat_Pulldown', { group: 'Costas', equipment: 'academy', level: 'intermediate', limitations: [], excludeIds: new Set() });
  assert.equal(back.length, 2);
  for (const a of back) { assert.ok(a.groups.includes('Costas')); assert.ok(!/behind|atras da cabeca|atras do corpo/.test(a.norm), a.id); }
  assert.deepEqual(engine.alternativesFor('Hip_Flexion_with_Band', { group: 'Quadríceps', equipment: 'home', level: 'intermediate', limitations: ['shoulder', 'knee', 'lowerBack'], excludeIds: new Set() }), []);
  assert.deepEqual(engine.alternativesFor('Nao_Existe', base), []);
});

test('alternativas de troca: todo exercício dos planos atuais tem 2 opções do mesmo grupo', () => {
  for (const cfg of [CFG_M, CFG_F]) {
    const cycle = engine.buildCycle({ ...cfg, cycleIndex: 0 });
    for (const wd of [1, 2, 3, 4, 5]) {
      const day = cycle.days[wd];
      const used = new Set(day.exercises.map(e => e.id));
      for (const ex of day.exercises) {
        const alts = engine.alternativesFor(ex.id, { group: ex.group, equipment: cfg.equipment, level: cfg.level, limitations: cfg.limitations, excludeIds: used, limit: 2 });
        assert.equal(alts.length, 2, `${ex.id} sem 2 alternativas`);
        for (const a of alts) {
          assert.ok(a.id !== ex.id && a.groups.includes(ex.group));
          assert.ok(a.strength);
        }
      }
    }
  }
});
```

- [ ] **Step 2: Rodar o teste para confirmar que falha**

Run: `node --test tests/engine-v21.test.mjs`
Expected: FAIL com `engine.alternativesFor is not a function`.

- [ ] **Step 3: Implementar `alternativesFor` em `src/v21/engine.js`**

Adicionar, no escopo do módulo (antes de `createEngine`):

```js
// Exclui padrões arcaicos/em desuso e máquinas obsoletas das alternativas de troca.
const ARCHAIC_EXERCISE_PATTERNS = /(behind.?the.?neck|atras da cabeca|atras do corpo|por tras|guilhotina|guillotine|jefferson|sissy|zercher|good morning|bom dia|maquina de alavanca|leverage|lying machine|agachamento deitado|agachamento na cadeira|chair squat|reverse hyper|extensao lombar reversa|glute.?ham|banco de gluteos|standing leg curl|flexao de joelho em pe|encolhimento na maquina de panturrilha|calf-machine|smith machine hip raise|elevacao de quadril na barra guiada|smith machine hang|encaixe alto suspenso|smith machine pistol|agachamento pistola na barra|smith machine reverse calf|smith machine behind|encolhimento por tras|smith machine one-arm|remada alta unilateral|smith machine leg press|prensa de pernas na barra|smith machine stiff|terra com pernas estendidas na barra guiada|arrancada em avanco|rocky|gironda|otis|svend|london bridge|wrist roller|enrolador de punhos|pescoco|neck|treno|sled|cordas navais|battling|rope climb|subida na corda|muscle.?up|kipping|argolas|ring|platform hamstring|balance board|prancha de equilibrio|compressao manual|pin[cç]a de anilhas|plate pinch|hand squeeze|abraco.*urso|bear hug|soviet|turco|turkish|windmill|moinho|russian twist|giro russo|side bend|flexao lateral|hyperextension|extensao lombar no banco|snatch|clean|jerk|arranco|arremesso|encaixe|salto|jump|pliometr|plyo|handstand|pike push|burpee|rosca deitada em banco alto|correntes|elasticos suspensos|elastico.*suspens|suspens.*elastico|agachamento aberto|agachamento ate o banco|agachamento na caixa|agachamento com barra atras|overhead squat|peso russo acima da cabeca)/;
const ARCHAIC_EQUIPMENT = new Set(['Outro', 'Bola medicinal']);
const CURRENT_EQUIPMENT_WEIGHT = { Halteres: 20, 'Barra reta': 18, Polia: 18, 'Barra W': 16, 'Peso russo': 14, 'Máquina': 12, Elásticos: 8, 'Peso corporal': 6, 'Bola suíça': 4 };
```

Dentro de `createEngine`, adicionar helper de ordem de famílias a partir de `SLOT_RULES[group]` (percorre os slots e mapeia `def.families` para o índice do slot; `familyFor` já devolve as famílias dessas listas) e `function alternativesFor(exerciseId, options = {})`:

- `orig = byId.get(exerciseId)`; se ausente ou `!options.group`, retornar `[]`.
- `group = options.group`; `equipment = EQUIPMENT_MODES[options.equipment] ? options.equipment : 'academy'`; `levelLabel = LEVEL_LABEL[options.level] || LEVEL_LABEL.intermediate`; `limitations = Array.isArray(options.limitations) ? options.limitations : []`; `limit = Math.max(1, Number.isInteger(options.limit) ? options.limit : 2)`; `excludeIds = options.excludeIds instanceof Set ? options.excludeIds : new Set(options.excludeIds || [])`.
- Pool elegível: `records.filter(a => a.id !== exerciseId && a.strength && a.groups.includes(group) && !ARCHAIC_EXERCISE_PATTERNS.test(a.norm) && !ARCHAIC_EQUIPMENT.has(a.equip) && allowedByEquipment(a, equipment) && allowedByLimitations(a, limitations))`.
- Pontuação para cada candidato `a`:
  - `+60` se `a.mechanic === orig.mechanic`;
  - `+40` se `family(a, group) === family(orig, group)`; senão, se ambas as famílias têm índice no grupo, `+ max(0, 20 - 10 * |idxCand - idxOrig|)`;
  - `-80` se mesma família E `a.equip === orig.equip` (evita variações da mesma máquina, ex.: outras prensas);
  - `+10` se `a.equip !== orig.equip`;
  - `+ (CURRENT_EQUIPMENT_WEIGHT[a.equip] || 0)`;
  - `+25` se o slot de `SLOT_RULES[group]` correspondente à família de `a` tiver `preferIds?.includes(a.id)` ou `prefer?.(a)`;
  - `+5` se `LEVEL_RANK[a.level] <= LEVEL_RANK[levelLabel]`, e `+2` se `a.level === levelLabel`.
- Ordenar por pontuação decrescente, depois `a.name.localeCompare(b.name, 'pt-BR')`.
- Selecionar primeiro os do pool com `!excludeIds.has(a.id)`; se faltarem para `limit`, completar com os restantes do pool (mesmo que estejam em `excludeIds`), sem repetir IDs.
- Retornar os selecionados (objetos de registro).
- Expor `alternativesFor` no objeto retornado por `createEngine`.

- [ ] **Step 4: Rodar testes de unidade e confirmar que passam**

Run: `node --test tests/engine-v21.test.mjs`
Expected: PASS em todos os testes (13/13).

- [ ] **Step 5: Commit**

```bash
git add -- src/v21/engine.js tests/engine-v21.test.mjs
git commit -m "feat: calcula alternativas atuais para troca de exercicio" -- src/v21/engine.js tests/engine-v21.test.mjs
```

---

### Task 2: Fluxo de troca na execução e histórico

**Files:**
- Modify: `src/v21/index.template.html`, `src/v21/app.css`, `src/v21/app.js`
- Test: `tests/e2e-v21.mjs`

**Interfaces:**
- Consumes: `engine.alternativesFor(...)` (Task 1), `state.equipment`, `state.level`, `state.limitations`, `activeSession()`, `save()`, `renderExecution()`.
- Produces: botão `#swapExerciseBtn`, diálogo `#swapDialog` com `#swapMsg`, `#swapList`, `#swapClose`, botões `.swap-option[data-swap-id]`; campos `swappedFrom` (`{ exerciseId, name }`) e `swappedAt` no exercício da sessão; observação `Trocado: <nome original>` no resumo (`#summaryContent`).

- [ ] **Step 1: Escrever testes E2E falhando em `tests/e2e-v21.mjs`**

Adicionar após o teste `'treino: iniciar, ...'`:

```js
await test('troca de exercício: alternativas atuais para o mesmo músculo, preserva prescrição, histórico e persiste', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9) });
  const { page, errors } = ctx;
  await page.locator('#dayDetails [data-action="start-session"]').click(); await page.waitForTimeout(450);
  assert.equal(await page.locator('#nameEx').innerText(), 'Prensa de pernas (leg press)');
  assert.equal(await page.locator('#swapExerciseBtn').isVisible(), true);
  const beforeCycles = JSON.stringify((await stateOf(page)).cycles);
  await jsClick(page.locator('#swapExerciseBtn')); await page.waitForTimeout(80);
  assert.equal(await page.locator('#swapDialog').evaluate(el => el.open), true);
  const options = page.locator('#swapList .swap-option');
  assert.equal(await options.count(), 2);
  const chosenName = (await options.first().locator('b').innerText()).trim();
  assert.ok(!/prensa|leg press/i.test(chosenName), 'alternativa não pode ser outra prensa');
  await jsClick(options.first()); await page.waitForTimeout(100);
  assert.equal(await page.locator('#swapDialog').evaluate(el => el.open), false);
  assert.equal(await page.locator('#nameEx').innerText(), chosenName);
  let st = await stateOf(page); let sess = st.sessions.find(s => s.status === 'in_progress'); let ex = sess.exercises[0];
  assert.notEqual(ex.exerciseId, 'Leg_Press'); assert.equal(ex.name, chosenName); assert.equal(ex.group, 'Quadríceps');
  assert.deepEqual(ex.swappedFrom, { exerciseId: 'Leg_Press', name: 'Prensa de pernas (leg press)' });
  assert.ok(ex.swappedAt);
  assert.deepEqual([ex.sets, ex.repsMin, ex.repsMax, ex.restSeconds, ex.rir], [3, 6, 10, 120, 2]);
  assert.equal(ex.setRecords.length, 3); assert.ok(ex.setRecords.every(r => !r.done));
  assert.equal(JSON.stringify(st.cycles), beforeCycles, 'troca não altera o plano');
  await submitSet(page, '20', '8'); await skipRestIfOpen(page);
  assert.equal(await page.locator('#swapExerciseBtn').isHidden(), true, 'sem troca após registrar série');
  await completeSession(page, { load: '20', reps: '8' });
  await page.locator('#doneBack').click(); await page.waitForTimeout(180);
  await page.locator('#dayDetails [data-action="summary"]').click(); await page.waitForTimeout(100);
  const summary = await page.locator('#summaryContent').innerText();
  assert.ok(summary.includes(chosenName));
  assert.match(summary, /Trocado: Prensa de pernas \(leg press\)/);
  await page.locator('#summaryClose').click();
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 }); await page.waitForTimeout(400);
  st = await stateOf(page);
  const done = st.sessions.find(s => s.status === 'completed');
  assert.equal(done.exercises[0].name, chosenName);
  assert.equal(done.exercises[0].swappedFrom.exerciseId, 'Leg_Press');
  assert.deepEqual(errors, []);
  await finish(ctx);
});

await test('troca de exercício: sem alternativa compatível avisa e não altera a sessão', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9) });
  const { page, errors } = ctx;
  await page.locator('#dayDetails [data-action="start-session"]').click(); await page.waitForTimeout(400);
  const before = JSON.stringify((await stateOf(page)).sessions);
  await page.evaluate(() => { window.KrateusApp.engine.alternativesFor = () => []; });
  await jsClick(page.locator('#swapExerciseBtn')); await page.waitForTimeout(80);
  assert.equal(await page.locator('#swapDialog').evaluate(el => el.open), true);
  assert.equal(await page.locator('#swapList .swap-option').count(), 0);
  assert.match(await page.locator('#swapMsg').innerText(), /Nenhuma alternativa compatível/);
  await jsClick(page.locator('#swapClose')); await page.waitForTimeout(60);
  assert.equal(JSON.stringify((await stateOf(page)).sessions), before);
  assert.equal(await page.locator('#nameEx').innerText(), 'Prensa de pernas (leg press)');
  assert.deepEqual(errors, []);
  await finish(ctx);
});
```

- [ ] **Step 2: Buildar e rodar E2E para confirmar que falha**

Run: `node scripts/build-v21.mjs; node tests/e2e-v21.mjs`
Expected: FAIL nos novos testes porque `#swapExerciseBtn`/`#swapDialog` não existem.

- [ ] **Step 3: Implementar template, CSS e app**

Em `src/v21/index.template.html`:
- No card do exercício, depois de `<div id="exPrescription"></div>`, inserir:
  `<button id="swapExerciseBtn" class="ghost" type="button">Trocar exercício</button>`
- Depois do diálogo `#summaryDialog`, inserir:
```html
<!-- Troca de exercício da sessão -->
<dialog id="swapDialog" aria-labelledby="swapTitle">
  <div class="row"><div><em>ALTERNATIVA</em><h2 id="swapTitle">Trocar exercício</h2></div><button id="swapClose" type="button" aria-label="Fechar">&times;</button></div>
  <p id="swapMsg" class="muted"></p>
  <div id="swapList"></div>
</dialog>
```

Em `src/v21/app.css`:
- Incluir `dialog#swapDialog` no seletor de largura/estilo dos diálogos (`dialog#planDialog,...,dialog#restDialog`).
- Adicionar:
```css
#swapExerciseBtn{width:100%;margin:8px 0 0}
.swap-option{display:block;width:100%;text-align:left;margin:8px 0;padding:10px 12px}
.swap-option b{display:block;font-size:14px;color:#fff}
.swap-option small{display:block;font-size:11px;color:#9cb7d6;margin-top:2px}
.swap-note{display:block;color:#ffc477;font-size:11px;margin-top:2px}
```

Em `src/v21/app.js`:
- Adicionar helpers antes de `renderExecution`:
  - `swapAlternatives(session, ex, idx)`: chama `engine.alternativesFor(ex.exerciseId, { group: ex.group, equipment: state.equipment, level: state.level, limitations: state.limitations, excludeIds: new Set(session.exercises.filter((_, i) => i !== idx).map(e => e.exerciseId)), limit: 2 })`.
  - `openSwapDialog()`: pega `activeSession()` e exercício atual; se já houver série `done`, mostra toast e retorna; calcula alternativas; define `#swapMsg` (`Escolha uma alternativa para o mesmo músculo. Séries, repetições e descanso são mantidos.` ou `Nenhuma alternativa compatível com o plano atual e suas restrições.`); preenche `#swapList` com botões `button.ghost.swap-option[data-swap-id]` contendo `<b>{nome}</b><small>{equipamento}</small>` escapados; chama `showModal()`.
  - `swapCurrentExercise(newId)`: valida sessão/exercício sem série `done` e candidato presente em `swapAlternatives`; define `swappedFrom` (se o candidato for o original guardado em `swappedFrom`, apaga `swappedFrom`/`swappedAt`; senão mantém o primeiro original `{ exerciseId, name }` e atualiza `swappedAt`); troca `exerciseId`, `name`, `index`; recria `setRecords` com `{ loadKg: null, reps: null, done: false, completedAt: null, xpAwarded: false }` mantendo a quantidade; fecha diálogo, `save()`, `renderExecution()`, toast `Exercício trocado para {nome}.`.
- Em `renderExecution`, após atualizar `#exPrescription`, setar `$('#swapExerciseBtn').hidden = ex.setRecords.some(r => r.done)`.
- Em `bindExecution`, ligar `#swapExerciseBtn.onclick = openSwapDialog`, `#swapClose.onclick = () => $('#swapDialog').close()`, e delegação em `#swapList` para clicar em `[data-swap-id]` chamando `swapCurrentExercise`.
- Em `renderSummary`, inserir após o `<b>{nome}</b>` de cada exercício: `ex.swappedFrom ? '<small class="swap-note">Trocado: ' + esc(ex.swappedFrom.name) + '</small>' : ''`.

- [ ] **Step 4: Buildar e rodar unidade + E2E**

Run: `node scripts/build-v21.mjs; node --test tests/engine-v21.test.mjs; node tests/e2e-v21.mjs`
Expected: build OK; unidade 13/13 PASS; E2E 13/13 PASS.

- [ ] **Step 5: Commit**

```bash
git add -- src/v21/index.template.html src/v21/app.css src/v21/app.js tests/e2e-v21.mjs
git commit -m "feat: permite trocar exercicio na sessao com alternativas atuais" -- src/v21/index.template.html src/v21/app.css src/v21/app.js tests/e2e-v21.mjs
```

---

### Task 3: Documentação e changelog

**Files:**
- Modify: `README.md`, `CHANGELOG.md`, `docs/DECISOES-E-LACUNAS.md`, `docs/TESTES.md`

**Interfaces:**
- Consumes: resultados reais das Tasks 1 e 2 (contagens de testes); nenhuma interface de código nova.

- [ ] **Step 1: Atualizar `README.md`**

Na seção `## Estado atual em 26/12/2026 - v21`, adicionar bullet:
`- **Troca de exercício na sessão**: botão "Trocar exercício" na execução permite substituir qualquer exercício, antes da primeira série, por até 2 alternativas atuais do mesmo músculo/função, priorizando outro equipamento e respeitando limitações/plano; a troca vale só para a sessão e o resumo registra o exercício original.`
Atualizar a linha de testes v21 para as contagens reais: `tests/engine-v21.test.mjs **13/13** e tests/e2e-v21.mjs **13/13**`.

- [ ] **Step 2: Atualizar `CHANGELOG.md`**

Na seção `## [v21 - catálogo de musculação + alongamentos, 743/743 com GIF] - 2026-12-26`, em `### Adicionado`, adicionar:
`- Troca de exercício na sessão (qualquer exercício, antes da primeira série): até 2 alternativas atuais do mesmo músculo/função, de preferência com outro equipamento, respeitando limitações e modo do plano; histórico registra o original ("Trocado: ...").`

- [ ] **Step 3: Atualizar `docs/DECISOES-E-LACUNAS.md`**

Na tabela `## Atualização 26/12/2026 - catálogo de musculação + alongamentos (743)`, adicionar linha:
`| Troca de exercício na sessão com alternativas atuais | Pedido do responsável: academia pode não ter o equipamento; trocar mantendo músculo/função e evitar arcaicos/máquinas em desuso | Botão "Trocar exercício" na execução (antes da 1ª série), até 2 alternativas atuais do mesmo grupo, sem alterar plano/ciclos; original fica em swappedFrom e aparece no resumo |`

- [ ] **Step 4: Atualizar `docs/TESTES.md`**

Adicionar ao final:
```markdown
## Atualização v21 (26/12/2026) — troca de exercício

- `node scripts/build-v21.mjs`: build offline v21 gerado.
- `node --test tests/engine-v21.test.mjs`: 13/13 PASS (alternativas atuais, filtros de equipamento/limitação, fallback e cobertura dos planos).
- `node tests/e2e-v21.mjs`: 13/13 PASS em Chrome real (troca antes da 1ª série, persistência, resumo e ausência de alternativa compatível).
```

- [ ] **Step 5: Conferir e commitar**

Run: `git diff --check -- README.md CHANGELOG.md docs/DECISOES-E-LACUNAS.md docs/TESTES.md`
Expected: sem saída e exit 0.

```bash
git add -- README.md CHANGELOG.md docs/DECISOES-E-LACUNAS.md docs/TESTES.md
git commit -m "docs: registra troca de exercicio com alternativas atuais" -- README.md CHANGELOG.md docs/DECISOES-E-LACUNAS.md docs/TESTES.md
```
