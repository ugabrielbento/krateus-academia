# Troca de exercício na sessão — desenho

Data: 2026-12-26
Status: aprovado pelo responsável ("faça do seu jeito"; "para qualquer exercício a troca pode ser feita")

## Intenção e por quê

A academia pode não ter a máquina ou o equipamento previsto no treino do dia (ex.: prensa/leg press). O aluno precisa trocar o exercício por outro da biblioteca que treine o mesmo músculo e faça a mesma função, com pelo menos duas opções usando outro equipamento, sem refazer o plano inteiro.

A troca deve estar disponível para qualquer exercício, não apenas aos que usam máquina.

## Objetivos

- Botão **Trocar exercício** na tela de execução, visível enquanto o exercício atual ainda não tiver nenhuma série registrada.
- Abrir até 2 alternativas da biblioteca ativa para o mesmo músculo principal do exercício planejado, priorizando a mesma função/família de movimento e outro equipamento.
- Só oferecer alternativas atuais: excluir exercícios arcaicos/em desuso e máquinas obsoletas, priorizando equipamentos e variações atuais (requisito do responsável em 26/12/2026).
- Respeitar o modo de equipamento do plano ("Em casa" continua sem máquinas/polias) e as limitações marcadas (ombro, joelho, lombar).
- Substituir o exercício apenas na sessão em andamento, preservando séries, repetições, descanso e RIR; o plano e os ciclos futuros não mudam.
- Registrar no histórico da sessão qual exercício original foi trocado.

## Não objetivos

- Marcar máquinas indisponíveis no plano ou alterar automaticamente ciclos futuros.
- Editar o catálogo, a biblioteca ou os 897 registros de controle.
- Criar uma segunda base de dados de músculos/funções; reutilizar o motor e o catálogo ativos.

## Restrições

- Estado local `kfsetsV8` (schema 21) permanece compatível; campos novos na sessão são aditivos e não exigem migração destrutiva.
- O HTML continua offline, em arquivo único, em português.
- A fonte editável é `src/v21/`; o `dist/` é gerado por `scripts/build-v21.mjs`.

## Abordagens consideradas

1. **Troca na sessão (escolhida)** — botão na execução, 2 alternativas calculadas pelo motor na hora, alteração só no objeto da sessão. Pequena, resolve o caso da academia diferente sem tocar no plano.
2. **Perfil de máquinas da academia** — lista de equipamentos disponíveis no plano e o motor monta o ciclo evitando o que falta. Maior, muda plano/UI/estado e não resolve uma máquina que faltou só naquele dia.
3. **Troca persistente por exercício** — preferência salva que vale para os próximos ciclos. Ainda maior e não foi pedida; fica para depois se o responsável quiser.

## Desenho aprovado

### Motor (`src/v21/engine.js`)

Adicionar consulta de alternativas usada pela UI, baseada nos mesmos registros ativos e regras de `pickForSlot`:

- candidatos: exercícios de força/levantamento básico do catálogo ativo, com o mesmo grupo muscular principal do exercício da sessão, excluindo o próprio exercício e (quando houver alternativas suficientes) os já usados na sessão;
- filtros obrigatórios: modo de equipamento (`home` bloqueia Máquina/Polia), limitações do plano e lista curada de padrões arcaicos/em desuso e máquinas obsoletas (ex.: atrás da cabeça, guilhotina, Jefferson, sissy, Zercher, good morning, máquina de alavanca, agachamento deitado/na cadeira, extensão lombar reversa, guia Smith em variações obsoletas, trenó, cordas navais, argolas, muscle-up, movimentos olímpicos, exercícios de pescoço, equipamentos `Outro`/bola medicinal);
- pontuação: mesma família/função do exercício original e proximidade na ordem de slots do grupo, mesmo tipo (composto/isolado), outro equipamento, preferência dos slots do grupo, peso de equipamentos atuais (Halteres, Barra reta, Barra W, Polia, Máquina, Peso corporal, Peso russo, Elásticos, Bola suíça) e nível compatível;
- retornar no máximo 2 alternativas ordenadas, de forma determinística;
- se sobrarem menos de 2 ao excluir os exercícios já usados na sessão, completar com outras opções permitidas do mesmo grupo (mesmo que já estejam na sessão), sem nunca relaxar equipamento ou limitação; se ainda faltar, mostrar só as opções existentes e avisar.

### Aplicação (`src/v21/app.js` e `src/v21/index.template.html`)

- Botão **Trocar exercício** no card do exercício durante a execução; some quando houver série concluída.
- `<dialog id="swapDialog">` listando até 2 alternativas com nome e equipamento; escolher uma aplica a troca, cancelar/fechar não altera nada.
- Ao trocar: atualizar `exerciseId`, `name` e `index` do exercício da sessão mantendo `group`, `slotKey`, `role`, `anchor`, `emphasis`, `sets`, `repsMin`, `repsMax`, `restSeconds` e `rir`; recriar `setRecords` não concluídos; guardar `swappedFrom` (primeiro exercício original) e `swappedAt`.
- Salvar estado e redesenhar a execução; o GIF, a anatomia 3D e a prescrição refletem o novo exercício.
- Resumo da sessão mostra a observação **Trocado: {nome original}** quando houver `swappedFrom`.

### Testes e documentação

- Teste de unidade para alternativas (Leg Press com pelo menos 2 opções do mesmo grupo, de outro equipamento e sem padrões arcaicos; filtros de limitação/equipamento; qualquer grupo do plano; exclusão do próprio exercício; fallback quando a sessão já usa os candidatos).
- Teste E2E do fluxo: trocar antes de registrar série, conferir nome/prescrição, registrar séries e concluir, resumo com o original, persistência após recarga e botão indisponível depois de série registrada.
- Atualizar `README.md`, `CHANGELOG.md`, `docs/DECISOES-E-LACUNAS.md` e `docs/TESTES.md` quando aplicável.

## Decisões já tomadas

- Troca vale só para a sessão em andamento.
- Troca disponível para qualquer exercício.
- Até 2 alternativas por troca.
- Não há desfazer dedicado; como o botão continua disponível antes da primeira série, o aluno pode trocar novamente.
