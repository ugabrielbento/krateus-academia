# Entrada de carga e repetições — desenho

Data: 2026-12-26
Status: aprovado pelo responsável ("Faça da melhor forma do seu jeito resolva")

## Intenção e por quê

Na execução do treino, o usuário não deve precisar digitar para registrar séries comuns. Carga e repetições devem ser um toque, mantendo histórico por exercício para já indicar o último valor usado (ex.: fez 30 repetições, na próxima já aparece 30 marcado).

## Objetivos

- **Carga (kg):** campo continua digitável para valores exatos/quebrados (ex.: `42,5`), com botões rápidos de um toque: última carga usada + presets `1, 5, 10, 15, 20, 30, 40, 50, 60, 80, 100 kg`.
- Nova série começa com a última carga do exercício preenchida e o chip correspondente destacado; o usuário pode alterar digitando ou clicando em outro chip.
- **Repetições:** grade de botões pequenos de **1 a 30**, sem digitação; clique seleciona. A última repetição usada no exercício já começa marcada.
- **Histórico por exercício:** `lastLoads` (já existe) e `lastReps` (novo campo aditivo em `kfsetsV8`, schema 21), atualizados ao registrar ou corrigir série, persistindo entre séries, recargas e próximos treinos.
- Ao corrigir uma série concluída, mostrar os valores salvos daquela série.
- **Apagar histórico:** na área de Progresso, botão "Apagar histórico" com confirmação em duas etapas remove treinos, cargas, repetições, legado e XP, preservando conta/perfil, IMC e ajustes do plano. Na execução, "Limpar histórico deste exercício" limpa só a carga/repetição pré-indicada do exercício atual e impede que sessões antigas ressuscitem o histórico.
- Sem histórico (primeiro treino), carga vazia e repetições sem seleção; o formulário continua validando carga obrigatória (exceto peso corporal) e repetição escolhida.

## Não objetivos

- Mudar o motor de prescrição/planos, o resumo ou a troca de exercício.
- Criar cálculo de progressão automática; a sugestão existente continua só preenchendo carga quando o usuário clica em "Usar sugestão".
- Aumentar repetições além de 30 nesta etapa.

## Restrições

- Interface PT-BR, HTML único offline, sem dependências novas.
- Schema 21 preservado; `lastReps` é campo aditivo com default `{}` e leitura tolerante a estados antigos.
- Estado antigo sem `lastReps`: a última repetição pode ser derivada da última sessão concluída do mesmo exercício.

## Decisões

- A carga mantém digitação porque pesos quebrados (42,5 kg) são necessários.
- A repetição fica somente em botões 1–30 para toque rápido.
- O histórico é por exercício (não por série), atualizado a cada série registrada/corrigida; assim a série 2 já sugere o que a série 1 usou.
