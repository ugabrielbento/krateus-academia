# KRATEUS FIT V22 — Entrega da fase visual (Redesign Clean)

Data: 28/12/2026
Arquivo de design: `design/krateus-fit-MOBILE.FIG`
Página nova: **`V22 — Redesign Clean`** (página id `1467688651:75`)
Mesa de revisão (frame raiz): `1467688651:175` — `V22 — Redesign Clean — Mesa de revisão`
Prévias exportadas: `reports/v22-openpencil/` (40 PNGs, fora do Git)
Matriz completa: [`docs/V22-MATRIZ-VALIDACAO.md`](V22-MATRIZ-VALIDACAO.md)

> **Gate:** fase visual concluída para aprovação do proprietário. Nenhum arquivo de `src/v21/`, banco, dados, build ou deploy foi alterado. A V21 está intacta.

## Entradas usadas

- `sources/received-chatgpt-v22/KRATEUS-FIT-V22-Prompt.md` — ordem de trabalho.
- `sources/received-chatgpt-v22/KRATEUS-FIT-V22-Prototipo.html` — referência visual interativa (dados fictícios).
- `sources/received-chatgpt-v22/Levantamento-Krateus-FIT.txt` — levantamento técnico da V21.
- `sources/received-chatgpt-v22/01-prototipo-fluxos.zip` — 33 imagens dos protótipos anteriores.
- `design/krateus-fit-MOBILE.FIG` — referências visuais aprovadas e páginas anteriores preservadas (`00`, `01`, `02`, `03`).

## Decisões de design

- Azul-marinho profundo + laranja de ação; texto branco em superfícies neutras e `Orange ink` sobre o CTA laranja (contraste AA/AAA).
- Tokens em uma coleção OpenPencil **`V22 • Tokens`** (modo `Clean Dark`): cores, raios e espaçamento; tipografia Inter com escala documentada.
- Componentes principais editáveis com propriedades e variantes:
  - **`V22 / Button`** — Primary, Secondary, Ghost, Destructive, Focus, Disabled; propriedade `Label`.
  - **`V22 / StatusChip`** — Neutral, Success, Warning, Danger, Info, Orange; propriedade `Label`.
  - **`V22 / Input`** — Default, Focus, Error, Disabled; propriedade `Placeholder`.
- Cinco abas fixas no celular: **Início, Calendário, Biblioteca, Progresso e Perfil**. **Sistema 100% mobile**; não há layout desktop/tablet nem área de aluno/professor para computador — aluno e professor usam sempre o celular.
- **Início** passa a ser o treino de hoje; o calendário segue como aba dedicada com os sete estados reais.
- Execução limpa: GIF real em destaque e anatomia 3D estática em painéis separados; “Outro valor / Grade 1–30” em painel secundário (D02).
- Textos corrigidos em relação à V21: cancelar treino mantém o XP das séries já registradas e marca falta (D04); perfil/admin explicitam que alunos do professor são locais e “Ver como aluno” é prévia (G01–G03).
- Todos os dados de exemplo são fictícios; nenhuma mídia de terceiros foi embutida no `.FIG`.

## Abordagens consideradas

1. **Redesenho mobile-first com tokens/componentes no OpenPencil** *(escolhida)* — reaproveita a linguagem navy/laranja, mantém viewport única mobile 390×844 (base 360/390/430) e as regras da V21 rastreáveis na matriz. Desktop e tablet foram descartados por orientação do proprietário (28/12/2026).
2. Ajustar apenas as telas existentes das páginas `00`/`03` — menor esforço, mas misturaria propostas e não cumpriria o pedido de página V22 separada, componentes e estados completos.
3. Redesenhar também o código da V21 — fora do escopo e proibido pelo prompt antes da aprovação explícita.

## Frames entregues (nomes e IDs)

### Capa, Design System e Estados/Validação

| Frame | ID | Dimensão |
|---|---|---:|
| `V22 — Redesign Clean — Mesa de revisão` | `1467688651:175` | 2360 × hug (19 500+ px) |
| `V22 · Capa e princípios` | `1467688651:177` | 2240 × 675 |
| `00 · Design System — Fundações e Componentes` | `1467688651:279` | 2240 × 1060 |
| `S01 · Biblioteca de estados` | `1467688651:4723` | 2240 × hug |
| `V01 · Fluxos e transições documentadas` | `1467688651:4857` | 2240 × hug |
| `V02 · Matriz de validação V21 → V22` | `1467688651:4991` | 2240 × hug |
| `V03 · Relatório de diferenças e bloqueios` | `1467688651:5313` | 2240 × hug |

### Acesso & Onboarding — seção `01` (`1467688651:889`)

| Frame | ID |
|---|---|
| A01 · Splash | `1467688651:900` |
| A02 · Login | `1467688651:928` |
| A03 · Login — erro, foco e offline | `1467688651:993` |
| A04 · Criar conta | `1467688651:1037` |
| A05 · Cadastro — erro de validação | `1467688651:1101` |
| A06 · Perfil público do professor | `1467688651:1158` |
| B01 · Onboarding — Quem é você | `1467688651:1217` |
| B02 · Onboarding — Objetivo | `1467688651:1288` |
| B03 · Onboarding — Nível | `1467688651:1366` |
| B04 · Onboarding — Local | `1467688651:1443` |
| B05 · Onboarding — Plano pronto | `1467688651:1513` |

### Aluno — seção `02` (`1467688651:1619`)

| Frame | ID |
|---|---|
| C01 · Início — Treino de hoje | `1467688651:1630` |
| C02 · Início — Treino em andamento | `1467688651:1759` |
| C03 · Calendário — Dezembro 2026 | `1467688651:1860` |
| C04 · Calendário — Descanso opcional | `1467688651:2081` |
| C05 · Ajustar plano | `1467688651:2287` |

### Execução, Descanso e Conclusão — seção `03` (`1467688651:2386`)

| Frame | ID |
|---|---|
| D01 · Execução — Treino em andamento | `1467688651:2397` |
| D02 · Execução — Painel secundário de repetições | `1467688651:2531` |
| D03 · Descanso — Cronômetro | `1467688651:2657` |
| D04 · Cancelar treino — Confirmação | `1467688651:2719` |
| D05 · Treino concluído — Resumo | `1467688651:2764` |

### Biblioteca & Anatomia — seção `04` (`1467688651:2827`)

| Frame | ID |
|---|---|
| E01 · Biblioteca — Catálogo | `1467688651:2838` |
| E02 · Biblioteca — Detalhe do exercício | `1467688651:2962` |
| E03 · Anatomia 3D — Foco muscular | `1467688651:3041` |

### Progresso, Perfil & IMC — seção `05` (`1467688651:3156`)

| Frame | ID |
|---|---|
| F01 · Progresso | `1467688651:3167` |
| F02 · Perfil & Títulos | `1467688651:3306` |
| F03 · Ranking online — Top 25 | `1467688651:3443` |
| F04 · IMC — Calculadora e histórico | `1467688651:3542` |
| F05 · Perfil — Configurações e apagar histórico | `1467688651:3617` |

### Professor & Admin — seção `06` (`1467688651:3704`)

| Frame | ID |
|---|---|
| G01 · Professor — Painel do professor | `1467688651:3715` |
| G02 · Professor — Montar treino do aluno | `1467688651:3812` |
| G03 · Professor — Visão do aluno (prévia) | `1467688651:3886` |
| H01 · Admin — Painel administrativo | `1467688651:3950` |
| H02 · Admin — Estados offline e sem sessão | `1467688651:4123` |

### Escopo 100% mobile — seção `07` (`1467688651:4718`)

A antiga seção `07 · Responsividade — Desktop e Tablet` (R01, R02, R03) foi **removida** em 28/12/2026: aluno e professor não terão área para computador; o sistema é completamente mobile. A antiga seção `08` passou a ser `07 · Estados, Fluxos e Validação` (S01, V01, V02, V03).

Total: **35 telas/frames nomeados** (capa + 34 telas mobile) + Design System + 4 quadros de estados/fluxos/validação = **40 prévias exportadas**.

## Fluxos e transições

- **Acesso:** A01 → A02 → (A02 ↔ A04/A05) → B01 → B02 → B03 → B04 → B05 → C01. Contas existentes vão de A02 direto a C01; teacher/admin entram em G01/H01. Erros permanecem em A02/A05; offline é indicado em A03.
- **Treino:** C01 → D01 → D02 (Outro valor/Grade) → D01 (registrar) → D03 (descanso) → D01 → D05. D01 → D04 (cancelar, 2 etapas) → falta. D05 → C01 ou F01. C04 → C01 Iniciar treino → D01. C05 → C01 ao salvar.
- **Abas:** C01/D01 (Início), C03/C04 (Calendário), E01/E02 (Biblioteca), F01 (Progresso), F02/F05 (Perfil); Perfil → F03 ranking, F04 IMC, F05 configurações; Professor G01 → G02 → G03; Admin H01 → H02.
- **Nota:** conectores entre frames não foram ligados neste arquivo; as transições estão documentadas no quadro `V01` e nesta lista.

## Matriz de validação

Resumo: `docs/V22-MATRIZ-VALIDACAO.md` (21 linhas de função/estado/ação/regra/evidência/pendência + checklist de acessibilidade).

## Relatório de diferenças e bloqueios

### Diferenças de design V21 → V22

- Navegação principal mobile em cinco abas; Início passa a abrir no treino de hoje e o calendário vira aba dedicada.
- Sistema visual mais limpo (azul-marinho profundo + laranja, menos cartões/badges, uma ação dominante por tela).
- Tipografia Inter, escala de espaçamento 4/8/12/16/24/32/40, raios 10/14/20/26/pill, alvos principais ≥44 px, foco visível.
- Tokens/componentes/variantes editáveis no OpenPencil em vez de telas soltas.
- “Outro valor / Grade 1–30” em painel secundário; grade não polui a execução.
- Cópia corrigida: cancelar treino mantém o XP das séries já registradas e marca falta.
- Professor/Admin com textos explícitos sobre gestão local, prévia sem envio e permissões reais.
- Onboarding permanece com 4 perguntas e regras fixas; nenhuma IA fictícia.

### Bloqueios e pendências conhecidas

- **Professor/aluno real:** vínculo, envio de treino, sincronização e upload de vídeos ficam para fase futura; exigem backend, consentimento, histórico do aluno, autorização e isolamento no servidor.
- **`teacherData` local compartilhado:** no navegador, dois professores usam o mesmo armazenamento local de alunos; documentado para correção posterior.
- **Anatomia 3D:** os frames usam uma prévia ilustrativa; malha/textura real, WebGL, seleção/isolamento e créditos CC BY 4.0 da V21 serão reutilizados na implementação.
- **Mídia:** GIFs reais não foram embutidos nos frames; 306 GIFs ativos ainda são pares de 2 quadros; ExerciseGIF tem marca-d'água e PasteLift não declara licença; mídia de terceiros permanece fora do Git.
- **Ranking/API:** API local sem HTTPS/rate limit de produção; streak ainda enviada pelo cliente; sem prova criptográfica de que o treino ocorreu.
- **Conta:** sem recuperação de senha por e-mail; conta local única por navegador; contas usuário/e-mail sem CPF não aparecem no admin/ranking.
- **Acessibilidade:** alvos de toque inferiores a 44 px foram corrigidos no OpenPencil em 28/12/2026 (células de calendário, chips de carga/repetições, botões de navegação/voltar/fechar, filtros, ações de professor/admin e Confirmação), junto com 2 ajustes de contraste WCAG AA. O lint de `touch-target-size` e `color-contrast` ficou com **0 erros**. Permanece para a implementação: validar leitores de tela/teclado reais e revisar os textos micro (abaixo de 12 px no lint `min-text-size`), mantidos para não explodir a densidade dos frames nesta fase visual.
- **Revisão humana:** CREF/anatomia/instruções e testes em dispositivos físicos e Firefox/Safari continuam pendentes.

### Evidências e testes

- Evidência técnica: código em `src/v21/`, `scripts/build-v21.mjs`, `scripts/rank-server.mjs`, build local `dist/KRATEUS-FIT-v21.html` e `reports/build-v21.json`.
- Última suíte registrada em `docs/TESTES.md` (27/12/2026): `engine-v21` 15/15, `rank-api` 1/1, `rank-api-security` OK, `e2e-v21` 24/24, `profile-ranking` 1/1, `admin-teacher` 1/1.
- **Nesta fase visual nenhum teste de código foi executado ou declarado como executado.** O código do app não mudou desde o último registro.

## Arquivos gerados

- `design/krateus-fit-MOBILE.FIG` — página `V22 — Redesign Clean` adicionada (páginas anteriores preservadas).
- `docs/V22-MATRIZ-VALIDACAO.md`
- `docs/V22-ENTREGA-FASE-VISUAL.md` (este arquivo)
- `reports/v22-openpencil/*.png` — 40 prévias locais corrigidas (não versionadas).
- `reports/v22-openpencil/galeria.html` — galeria HTML responsiva com as 40 prévias por seção e ampliação individual (lightbox).
- `KRATEUS-FIT-V22-REVISAO.zip` (raiz do projeto) — pacote de revisão com as 40 PNGs, `galeria.html`, `docs/V22-MATRIZ-VALIDACAO.md`, `docs/V22-ENTREGA-FASE-VISUAL.md` e `design/krateus-fit-MOBILE.FIG`.
- `sources/received-chatgpt-v22/` — entradas recebidas (fora do Git por `sources/received-*`).

## Próximo passo após aprovação explícita

Criar branch/backup da V21 sem sobrescrever trabalho existente, registrar baseline e executar testes existentes; implementar em versão separada mantendo HTML offline, `localStorage kfsetsV8`, compatibilidade schema 21, API e permissões; comparar screenshots reais com OpenPencil em viewport mobile (390×844 e dispositivos disponíveis); testar login, plano, treino, XP idempotente, calendário automático, filtros, 3D, IMC, professor/admin e offline; reexecutar as suítes reais e reportar o que não for testado.
