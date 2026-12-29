# KRATEUS FIT — Krateus Academia

Projeto local: `C:\Users\User\Documents\Projetos\Krateus Academia`
Repositório público: `https://github.com/ugabrielbento/krateus-academia` (branch `main`)
App local (servidor Node + API): `http://127.0.0.1:8770/` (o app completo com as mídias de terceiros não é publicado no GitHub Pages)
HTML offline local: `dist/KRATEUS-FIT-v21.html`
Controle individual (inclui removidos): `data/controle-897.csv`
Relatório completo: [`docs/RELATORIO.md`](docs/RELATORIO.md)

## Estado atual em 26/12/2026 — v21 (conta local + onboarding, execução 100% 2D, 743 exercícios)

- Build atual: `dist/KRATEUS-FIT-v21.html` (arquivo único offline, ~77,9 MB).
- **Proposta visual V22 — Redesign Clean no OpenPencil (28/12)**: nova página `V22 — Redesign Clean` em `design/krateus-fit-MOBILE.FIG`, com tokens/componentes/variantes, 35 telas/frames identificados (capa + 34 telas mobile: acesso/onboarding, aluno, execução/descanso, biblioteca/anatomia, progresso/perfil/IMC, professor/admin), 9 estados, fluxos, matriz de validação e relatório de bloqueios (`docs/V22-ENTREGA-FASE-VISUAL.md`, `docs/V22-MATRIZ-VALIDACAO.md`; 40 prévias em `reports/v22-openpencil/`). **Sistema 100% mobile.** Alvos de toque <44 px e 2 contrastes corrigidos no OpenPencil. Fase visual: V21 intacta, sem alteração de código nem testes novos; aguardando aprovação explícita.
- **Leis de UX e ajustes visuais (skill laws-of-ux + revisão mobile, 27/12)**: alvos de toque ≥44px em `(pointer: coarse)`; estados de carregamento nos botões de login/cadastro/ranking; biblioteca com filtros avançados recolhidos em “Mais filtros”; cadastro agrupado em “Quem é você” e “Acesso”; calendário sem destaque duplo hoje/selecionado; execução sem repetir RIR/descanso; dock com ícones gerados no Nano Banana (Gemini) (`assets/brand/ui/`) centralizados; títulos/hero centralizados no mobile; barra de rolagem escondida no celular; **mobile compacto** com revelação progressiva (“Sobre esta conta”, “Regras do calendário”, “Como funciona o treino semanal”, “Entenda o IMC e referências” e “Próximos treinos” recolhido no mobile); **texto branco** em botões/CTAs laranja com gradiente `#b84700 → #c45600`; repetições com **Mais usados** dinâmico (8/10/12/15 reordenados pelo uso), stepper personalizado −/+ e **Grade 1–30** laranja com texto branco; cargas maiores em “Mais cargas”. Capturas em `reports/_ui-review/20`–`46`.
- **Proposta mobile v2 no OpenPencil (27/12)**: página `03 · Mobile v2 — Treino primeiro` com 6 telas 390×844 e notas para aprovação — entrada direta no treino do dia (24), calendário minúsculo no topo direito abrindo os demais treinos em sheet (25), “Registrar série” sob demanda (26), stepper “Outro valor” (27), Grade 1–30 aberta só quando pedida (28), “Como fazer” em sheet (29) e “Mais usados” refinado, sem barras de rolagem. Ainda é proposta visual; o código do app permanece inalterado até a aprovação.
- **Design mobile no OpenPencil (27/12)**: `design/krateus-fit-MOBILE.FIG` com 23 telas mobile 390px, mapa de fluxos/protótipo e design system (tokens, botões, inputs, dock com os ícones WebP próprios), usando Inter e Inter Black Itálico e sem mídia de terceiros embutida. Inclui o **menu inferior persistente** nas 5 abas (Biblioteca/Anatomia/IMC/Perfil agora em tela cheia com dock), o fluxo de **entrevista IA no cadastro** (16–23: boas-vindas, peso, altura, objetivo, rotina, resumo, analisando e plano pronto) e as regras do agente Krateus IA. A entrevista no app real fica pendente de backend/credenciais de IA; o HTML offline pode usar o mesmo roteiro com regras fixas.
- **Melhorias de UI/UX (revisão 27/12)**: barra superior do treino fixa (`sticky`) com voltar, título, data e som sempre visíveis (o treino abre no topo, sem esconder o cabeçalho); botão principal **Iniciar treino**/resumo movido para cima da lista de exercícios no card do dia (mais rápido no celular); perfil com busca e filtros de títulos (Todos/Desbloqueados/Bloqueados + contador “Mostrando X de 100”); texto de ajuda amigável na biblioteca. Capturas novas em `reports/_ui-review/` (10–14).
- **Servidor local seguro e XP validado no servidor**: `/api/sync` não aceita mais `xp` solto do cliente; o XP só sobe por eventos idempotentes e validados (`set` +10, `bonus` +20, `chest:w1..w4` +50/+75/+100/+150) gravados em `xp_events`, e `reset` limpa o XP, o ranking, o título e esses eventos. Tokens de sessão expiram em 30 dias e `/api/logout` revoga o token (o app limpa o token local ao sair); senhas usam `scrypt` assíncrono; login/registro/admin login têm limite de 60 tentativas/min por IP e `/api/sync` 120/min; ao configurar o admin por ambiente, admins antigos são rebaixados para aluno e perdem o token; sem admin configurado, nenhum admin permanece. No app, o perfil do servidor hidrata XP e título quando o servidor tem mais XP (novo navegador), e o inicializador local lê a senha staff do armazenamento protegido do Windows (DPAPI), não de texto puro no script. Testes novos em `tests/rank-api-security.test.mjs`.
- **Senha staff atualizada em conta local antiga**: se a conta local guarda o hash de uma senha antiga (por exemplo, depois de trocar `KRATEUS_ADMIN_PASSWORD` no servidor), o login com a senha nova valida no servidor usando o mesmo login local, atualiza salt/hash e entra; senha errada continua recusada. Em um host estático sem `/api`, o login sem conta local avisa para usar “Criar conta” em vez de mostrar “CPF, usuário, e-mail ou senha inválidos.”.
- **Favicon**: favicon **KRATEUS FIT** (K laranja em quadrado navy) gerado por `node scripts/make-favicon.mjs` em `assets/brand/` (`favicon.svg`, `favicon.ico`, `favicon-32.png`, `favicon-192.png`, `apple-touch-icon.png`); o HTML embute os ícones como data URI (funciona offline), o servidor de ranking serve `/favicon.ico`, `/favicon.svg`, `/favicon-32.png`, `/favicon-192.png` e `/apple-touch-icon.png`, e os pacotes de deploy/Docker copiam os arquivos. O app completo com mídias de terceiros roda somente localmente; a antiga branch `gh-pages` e o GitHub Pages foram removidos para não redistribuir os GIFs de terceiros.
- **Entrada KRATEUS FIT + tela de carregamento**: a marca antiga “Crateús Academia/KRATEUS ACADEMIA” e as menções a “personal grátis”/“sem mensalidade” saíram da entrada, do splash, do título, das metatags e do card; a landing agora é focada em **KRATEUS FIT**, sem imagens de atleta (as artes da mulher foram movidas para o Crateús Academia), com fundo de luz/energia em CSS animado (`gate-fx`: grade em perspectiva, feixes laranja/azul e orbe), visual limpo (só marca + CTA, sem selo, textos, números ou badges), CTA **COMEÇAR AGORA** funcional (abre o cadastro quando não há conta e foca o primeiro campo; com conta existente foca o login) e card de login em painel separado à direita (mobile empilhado, sem overflow). Título: **KRATEUS FIT — Musculação e Treino**. A tela `#splash` cobre o carregamento real do arquivo único, usa “PREPARANDO SEU TREINO”, respeita `prefers-reduced-motion` e se esconde automaticamente.
- **Card do link (Open Graph/Twitter)**: `assets/brand/social-card.jpg` (1200×630) gerado por `node scripts/make-social-card.mjs`, agora tipográfico e sem arte de atleta, com selo “MUSCULAÇÃO · FORÇA · SAÚDE” e título “TREINO INTELIGENTE.” (sem “grátis”/“personal”); metatags `og:*`/`twitter:*` no HTML e rota `/social-card.jpg` no servidor de ranking; o pacote estático e o Node levam o card junto.
- **Logo KRATEUS FIT com reflexo**: na entrada, no splash e no card, KRATEUS aparece em prata/azul metálico e FIT em laranja/dourado vivo, com espaçamento curto entre as palavras (6–8 px no desktop) e um brilho de luz animado (`logo-sheen`) atravessando as letras; `line-height: 1` e padding nos spans com `background-clip: text` evitam o corte das letras itálicas (base/topo/laterais) na entrada, no splash e no card; respeita `prefers-reduced-motion`.
- **Login primeiro + cadastro rápido**: a tela inicial é sempre **Entrar na sua conta** (CPF, usuário ou e-mail + senha), sem recuperação de conta; **Criar conta** só aparece se a pessoa clicar em “Ainda não tem conta? Criar conta”. No cadastro entram nome, sobrenome, CPF/usuário/e-mail e senha (mínimo 8 caracteres, ao menos uma letra e um número, até 128, sem caracteres de controle; hash SHA-256 com salt). Ao criar a conta, o onboarding pergunta homem/mulher, objetivo, nível e local; regras fixas do motor (`planFromOnboarding`, sem IA) montam a divisão semanal e levam ao calendário. Depois é possível sair e entrar novamente; a sessão fica preservada. É uma conta local única por navegador. Os campos de senha têm o botão **Mostrar/Ocultar**; em um navegador sem conta local, quando a API está disponível, o login valida CPF ou a conta staff/admin no servidor e cria a conta local a partir do perfil (aluno novo faz o onboarding; professor/admin entram direto no painel).
- **Anatomia definida pelo cadastro**: o seletor “Anatomia · Masculino · Feminino” foi removido do cabeçalho. O modelo anatômico segue o gênero informado no onboarding/perfil; ajustar a divisão depois em “Ajustar plano” não troca o modelo.
- **Iniciar treino pelo dia selecionado**: o calendário mantém “Iniciar treino” disponível para hoje e para qualquer dia previsto/disponível selecionado (inclusive futuro); dias de descanso opcional primeiro escolhem um treino sugerido e só iniciam ao tocar em “Iniciar treino”. Datas passadas sem treino continuam como falta e não iniciam. Com treino em andamento, o botão “Continuar treino” aparece só no aviso superior (`#activeBanner`); o card do dia não duplica o botão.
- **Catálogo ativo: 743 exercícios** — Força (584) + Levantamento básico (38) + **Alongamento (121, mantido)**. Removidos 154 que não são musculação de academia: Aeróbico (35), Pliometria (63), Provas de força (21) e Levantamento olímpico (35). A remoção é aplicada no build (`KEEP_CATEGORIES`) sem alterar a v20 de origem.
- **Todos os 743 exercícios ativos têm GIF de execução 2D**: 431 Gym visual via `hasaneyldrm/exercises-dataset`, **3 GIFs 2D da internet** (Kettlebell Halo animado da ExerciseGIF, 480×480; Kettlebell Halo with Overhead Extension e Kettlebell Overhead Triceps Extension em ilustração 2D de 2 quadros do PasteLift, 352×352), 3 originais aprovados (352×352) e 306 montados do par de fotos inicial/final do próprio free-exercise-db (180×180, 2 quadros). **Zero GIFs/vídeos 3D de execução e zero animações vetoriais de fallback no catálogo ativo.**
- `Leg_Press` usa GIF da internet (`sled 45° leg press`) porque o GIF original tinha o joelho afundando no fim; o original continua preservado localmente, fora do app.
- **Planos diferentes para homens e mulheres**: feminino prioriza glúteos/membros inferiores em 3 dias (glúteos/posteriores, quadríceps/panturrilhas, glúteos/abdômen) + 2 dias de superiores (costas/bíceps; peito/ombros/tríceps); masculino mantém 3 dias de superiores (peito/tríceps, costas/bíceps, ombros/abdômen) e 2 de inferiores (quadríceps/panturrilhas, posteriores/glúteos). A ênfase opcional em glúteos continua para o feminino.
- **Descanso opcional**: sábado/domingo deixam de ser descanso obrigatório; o app sugere os 5 treinos do plano para o dia, permite escolher antecipadamente e iniciar no dia. Sem escolha, o dia continua como descanso e nunca conta como falta.
- **Interface limpa**: removidos os rótulos “Animação 2D”, “Demonstração 2D da internet”, “revisão técnica pendente” e “GIF disponível”, além do seletor de anatomia do cabeçalho.
- Anatomia 3D do app: **estática** (sem pulso/rotação automática), corpo cinza, **principais em vermelho** (`#ff384d`) e **secundários em laranja** (`#ffac45`), destacando somente os grupos do exercício atual; rotação/zoom continuam manuais e o modelo segue o perfil. A biblioteca segue sem visualizador 3D.
- Mídias © Gym visual / ExerciseGIF / PasteLift / free-exercise-db: uso local acadêmico, sem redistribuição pública; créditos e observações de licença registrados em `data/gifs-internet.json`, `data/controle-897.csv` e no rodapé da biblioteca. O GIF da ExerciseGIF tem marca-d'água e licença comercial não adquirida; as ilustrações do PasteLift não declaram licença na página.
- **Troca de exercício na sessão**: botão "Trocar exercício" na execução permite substituir qualquer exercício, antes da primeira série, por até 2 alternativas atuais do mesmo músculo/função, priorizando outro equipamento e respeitando limitações/plano; a troca vale só para a sessão e o resumo registra o exercício original.
- **Entrada prática de carga e repetições**: carga mantém digitação para pesos quebrados e ganha chips de um toque (última carga + 1, 5, 10, 15, 20, 30, 40, 50, 60, 80, 100 kg); repetições usam grade de botões 1–30 sem digitação; o histórico por exercício pré-indica a última carga/repetição (ex.: “Última carga: 20 kg × 10 rep.”) e pode ser apagado em Progresso com confirmação (remove treinos, cargas, repetições e XP; preserva conta, IMC e ajustes do plano) ou limpo só para o exercício em uso na execução.
- **Preview de GIF no dia**: passar o mouse (ou focar) por 1 segundo em um exercício da lista do dia mostra um cartão flutuante com o GIF e o nome do movimento; ao sair, o preview some.
- **Cancelar treino em andamento**: botão pequeno “Cancelar treino” ao lado de “Continuar treino” no aviso superior; pede confirmação em duas etapas, encerra a sessão como cancelada (não concluída) e marca a data como falta, persistindo após recarregar.
- **Ala do professor(a) — papel definido pelo administrador**: ninguém vira professor no cadastro; todo cadastro começa como aluno. Somente a conta **staff/admin** promove ou remove professores no **Painel administrativo** (usuários do ranking online por CPF). O professor promovido recebe a função ao entrar novamente no app e passa a ter painel próprio com foto/nome/título/XP/emblemas, ferramentas de Biblioteca, Anatomia 3D, IMC e calendário, cadastro de vários alunos e montagem de treino por aluno. Cada treino montado vale +20 XP de professor, evolui os títulos (Professor Iniciante → Motivador → Estrategista → Referência → Mestre) e os emblemas; o aluno escolhido vê na “Visão do aluno” a opção “Treino do professor [Nome]”. Professores aparecem na tela inicial e na tela de login com perfil público clicável; no progresso/ranking o perfil aparece como **PROFESSOR**. A conta staff/admin é configurada no servidor por `KRATEUS_ADMIN_LOGIN`, `KRATEUS_ADMIN_PASSWORD`, `KRATEUS_ADMIN_NAME` e `KRATEUS_ADMIN_SURNAME` e abre o **Painel administrativo** com lista de usuários e botões “Tornar professor”/“Remover professor”. (Alunos do professor seguem locais no navegador; o ranking online usa a API local.)
- **Curadoria de personal trainer nos planos**: o motor evita exercícios arcaicos/máquinas em desuso também na montagem dos planos, prefere variações atuais (terra romeno, elevação pélvica com barra, avanço/afundo com halteres, roda/rolamento abdominal no lugar de prancha isométrica) e ordena as âncoras modernas por preferência; rótulos "Tradução automática do catálogo; revisão profissional pendente" e alertas "Imagem repetida"/"Conferir medidas e instruções" foram removidos da interface e do catálogo embutido no build.
- **Estrada de Conquistas (gamificação estilo Duolingo)**: no lugar dos cartões estáticos, o progresso mostra uma estrada de 4 semanas (5 treinos cada, 20 no total) com 12 nós: marcos de 1/3, 6/8, 11/13 e 16/18 treinos e um baú por semana. Concluídos ficam verdes, o próximo pulsa em laranja e os futuros ficam bloqueados. Cada baú libera +50/+75/+100/+150 XP e só entra na pontuação ao tocar em **Resgatar**; ao concluir o treino que libera o baú, a tela de treino concluído avisa e leva ao progresso. A **ofensiva** (`🔥 N`) aparece no chip de XP do cabeçalho e em destaque no modal, e os dias de descanso continuam não quebrando a sequência.
- **Perfil individual e 100 títulos**: novo botão **Perfil** na barra inferior abre o perfil com nome + sobrenome, título equipado, XP total, ofensiva, títulos desbloqueados e ranking online. O catálogo `src/v21/titles.js` tem **100 títulos** em 6 raridades (Bronze, Prata, Ouro, Platina, Diamante e Lendário), de 1.000 XP (`Recruta do Ferro`) a 500.000 XP (`Lenda Krateus`), incluindo `Rei da Flexão`, `Rainha da Flexão`, `Rei da Barra Fixa`, `Guerreiro de Aço` e `General da Constância`. Títulos desbloqueiam pelo XP acumulado (não gastam XP) e podem ser equipados no perfil e no ranking; é proposital serem difíceis.
- **Ranking online por CPF protegido (API local)**: `node scripts/rank-server.mjs` sobe o app e a API em `http://127.0.0.1:8770/` (veja `docs/RANKING.md`). O cadastro com CPF registra automaticamente nome/sobrenome no servidor. O CPF é validado, vira HMAC-SHA256 com segredo do servidor e nunca aparece no ranking, nas respostas ou no banco em texto puro; no app local fica só hash + salt (contas antigas migram no primeiro login). **Nenhum CPF ou máscara é exibido no login, no perfil ou no ranking.** Ao apagar o histórico, o XP local zera, o título equipado é removido, os títulos voltam a ficar bloqueados e o servidor zera ranking/XP/título. Senha usa scrypt + salt e sessão usa token aleatório com hash. O ranking mostra nome, sobrenome, título equipado e pontos; os pontos sobem com o XP e perdem **20 pontos por dia inteiro sem treino** (piso 0), mantendo o desconto ao voltar. Sem servidor (arquivo offline ou servidor estático), a estrada, o perfil e os títulos continuam funcionando e o ranking avisa que está indisponível.
- **Hospedagem pronta**: `node scripts/prepare-deploy.mjs` (ou `npm run deploy:prepare` quando scripts npm estiverem liberados no PowerShell) gera `deploy/static/` (index.html único + `social-card.jpg` + `.nojekyll` + `robots.txt`, com zips `deploy/KRATEUS-FIT-static.zip`/`deploy/KRATEUS-FIT-node.zip` no Windows) e `deploy/node/` (app + API de ranking/perfil com Dockerfile, Procfile e render.yaml). Na raiz há `Dockerfile`, `.dockerignore`, `Procfile` e `render.yaml`; o `rank-server` aceita `PORT`, `HOST`, `DATA_DIR`, `KRATEUS_DB_PATH`, `KRATEUS_RANK_SECRET`, serve o app direto em `/` e encerra com SIGINT/SIGTERM. Guia completo em [`docs/DEPLOY.md`](docs/DEPLOY.md).
- **Polimento visual (UI/UX)**: calendário e card do dia agora têm a mesma altura no desktop, os cartões da Estrada de Conquistas têm altura alinhada (CTA do baú no rodapé), a barra inferior fica em linha única no mobile (5 abas visíveis para aluno/professor e 6 para admin), o XP usa separador de milhar (ex.: `1.050 XP` / `26.000 XP`), o perfil offline não repete aviso de ranking e o link “Criar conta” fica abaixo do login sem poluir a primeira tela e o painel administrativo tem cartões de usuário com papel e ação. Capturas revisadas em `reports/v21-ui/`, `reports/admin-painel.png` e `reports/professor-promovido-pelo-admin.png`.
- Testes v21: `tests/engine-v21.test.mjs` **15/15**, `tests/e2e-v21.mjs` **24/24**, `tests/rank-api.test.mjs` **1/1** e `tests/profile-ranking.mjs` **1/1** e `tests/admin-teacher.mjs` **1/1**.
- As seções abaixo descrevem a linha de base histórica v15.1; os arquivos v20 recebidos estão em `sources/received-v20/` e o código v21 em `src/v21/`.

## Situação real em 25/12/2026 (linha de base histórica v15.1)

Esta entrega é uma **linha de base preservada da v15 com correções e infraestrutura**, não a versão final com 897 animações.

| Critério | Estado verificado |
|---|---|
| Projeto organizado com fontes, dados, assets, scripts, testes, docs e builds | Feito |
| v15 preservada byte a byte com backup e manifesto SHA-256 | Feito |
| v17/v20/v21 (anatomia aprovada) | **Ausentes nas fontes recebidas; bloqueio essencial** |
| HTML único offline funcional (Chrome/Edge, desktop e viewport móvel) | Feito: `dist/KRATEUS-FIT-v15.1.html` |
| Correção do calendário: faltas só depois do início do plano | Feito e testado (9 patches no total) |
| Biblioteca de 897 exercícios | Presente preservada; 897 IDs conferem entre CSV, v15 e SQLite |
| GIFs originais aprovados | 4 exercícios, 6 arquivos 352×352 com 12 quadros, decodificação validada |
| Cobertura animada real | **4 de 897** exercícios (`Disponível`); **893 pendentes** |
| Rascunho 2D em Blender Grease Pencil | 1 rascunho (`Arm_Circles`) produzido por MCP; **não integrado nem aprovado** |
| Blender estável + MCP configurado e testado | Feito: Blender 5.3.1, addon 2.11, protocolo 23, operação real com 12 quadros |
| Revisão no OpenPencil | **Não executada**: app desktop não estava conectado |
| GitHub público | `https://github.com/ugabrielbento/krateus-academia` (branch `main`); renomeado e aberto em 26/12/2026 |
| Revisão profissional de anatomia/mídia | **Pendente** |

## O que mudou na v15.1

Os ajustes são aplicados por `scripts/build.mjs` sobre a v15 imutável. O HTML final continua sendo um único arquivo offline; a anatomia 3D não foi alterada.

1. Calendário não marca mais datas anteriores ao início do plano como falta.
2. O início do plano (`startedOn`) é inferido de dados locais legados (primeiro dia concluído ou início da sessão atual) e persistido sem apagar `kfsetsV8`.
3. Marcar um dia como treinado, iniciar descanso ou salvar uma série define `startedOn` quando necessário.
4. A sequência ignora dias planejados anteriores ao início do plano.
5. A prévia do calendário também funciona por foco de teclado.
6. Migração aditiva grava `schema: 9` no mesmo estado local; nenhum campo existente é descartado.

Não foram adicionados login/autenticação nem reconstruídos recursos ausentes na v15. O que existe na v15 foi preservado: identidade, PT-BR, responsividade, mascotes, 3D interativo, calendário, IMC com histórico/limitações/referência ABESO, biblioteca de 897, XP, cronômetro, histórico e sons.

## Bloqueios e pendências principais

- **v17/v20/v21 ausentes**: o prompt determina pedir os arquivos antes de substituir a anatomia aprovada. A v15 (fallback) segue no HTML; não declarei a anatomia como aprovada. Também não confirmei login/perfis de usuário porque não existem na v15.
- **893 animações faltando**: os GIFs aprovados são 4. Não usei mídia de licença duvidosa, não inventei instruções e não marquei o rascunho como concluído.
- **Licenças**: a origem/licença dos 4 GIFs originais não está documentada nas fontes recebidas. `free-exercise-db` e `exercises-dataset` foram auditados e rejeitados para reuso de imagens/GIFs.
- **Revisão humana**: o rascunho Grease Pencil é simplificado e precisa de revisão profissional de arte/anatomia antes de integrar ao produto.
- **OpenPencil**: não estava aberto/conectado; a revisão visual foi feita por capturas do Chrome/Edge, não no OpenPencil.

## Como abrir

Abra localmente `dist/KRATEUS-FIT-v15.1.html` no Chrome ou Edge. O arquivo não depende de servidor nem de rede. Se `dist/` não existir (o Git ignora builds com mídia embutida), reconstrua com as fontes locais:

```powershell
npm.cmd install
node scripts/build.mjs
```

## Testes

```powershell
node scripts/run-tests.mjs   # build + extração + auditoria + unidade + Chrome + Edge
node tests/screenshots.mjs   # capturas de revisão (Chrome, offline)
```

Último resultado: `reports/test-summary.json` — **5/5 unitários, 9/9 E2E Chrome, 2/2 Edge, 0 problemas de integridade na auditoria**. Detalhes em [`docs/TESTES.md`](docs/TESTES.md).

## MCPs registrados no OpenCode

| Pedido no prompt | Nome real encontrado | Uso nesta etapa |
|---|---|---|
| CodeGrep | `codegraph` | Configurado; projeto novo sem índice `.codegraph` |
| Context | `context7` | Configurado; documentação do Blender/MCP consultada nas fontes oficiais |
| Serena | `serena` | Configurado; não foi necessária edição semântica em código legado |
| OpenPencil | `openpencil` | Configurado, porém app desconectado; revisão bloqueada |
| (não citado) | `imagegen` | Configurado; créditos não foram gastos |
| — | `blender` (adicionado) | Configurado, conectado e testado com operação real |

## Blender + Grease Pencil

- Blender estável **5.3.1** instalado em `C:\Users\User\Apps\Blender\blender-5.3.1-windows-x64\blender.exe` a partir do ZIP oficial, SHA-256 conferido.
- Addon oficial **MCP for Blender 2.11** habilitado; listener apenas em `localhost:9876`; telemetria desligada.
- Entrada `blender` adicionada a `C:\Users\User\.config\opencode\opencode.jsonc` com backup; detalhes em [`docs/BLENDER.md`](docs/BLENDER.md).
- Operação real: script `blender/arm_circles_draft.py` executado via `execute_blender_code`; criou Grease Pencil v3 com 5 camadas, 12 desenhos quadro a quadro, salvou `.blend` e renderizou 12 PNGs 352×352. GIF de rascunho em `assets/generated/arm-circles/arm-circles-draft.gif` (fora do Git e fora do HTML).

## Estrutura

```text
sources/       fontes originais + manifesto SHA-256 (HTML com mídia fica fora do Git)
data/          SQLite de trabalho, controle-897.csv e relatórios de dados
assets/        mídia extraída/gerada (fora do Git enquanto licença não documentada)
src/           (reservado a código-fonte futuro; os ajustes atuais estão em scripts/build.mjs)
scripts/       build, extração, auditoria, configuração do OpenCode, suíte de testes
tests/         testes unitários, E2E Chrome, Edge e capturas
docs/          inventário, anatomia, mídia, Blender, testes, decisões, relatório
builds/        não usado nesta etapa; build fica em dist/
blender/       script Grease Pencil e artefatos locais do rascunho
reports/       evidências JSON e capturas locais (PNGs fora do Git)
```

## Direitos e segurança

- Nada de mídia com licença não documentada foi enviado ao GitHub, nem mesmo quando o repositório era privado.
- O repositório público contém código, testes, documentação e metadados; mídias de terceiros continuam fora do Git. Código e documentação estão sob a licença MIT (arquivo `LICENSE`); os dados do catálogo derivados de `free-exercise-db` permanecem sob Unlicense.
- O HTML v15, `dist/`, GIFs, `.blend` e capturas derivadas estão no `.gitignore`; permanecem apenas localmente.
- Credenciais não foram gravadas no projeto. O token do `imagegen` está apenas na configuração local do OpenCode e não foi copiado para logs/documentos.
- Nenhum crédito de geração de imagem/vídeo foi consumido.

## Licença

- Código e documentação: [MIT](LICENSE).
- Dados do catálogo derivados de [`free-exercise-db`](https://github.com/yuhonas/free-exercise-db): Unlicense.
- Mídias de terceiros (GIFs, HTML com mídia embutida e capturas): não fazem parte do repositório e não são cobertas pela licença MIT.

## Documentação

- [`AGENTS.md`](AGENTS.md) — regras permanentes para OpenCode e ChatGPT
- [`CHANGELOG.md`](CHANGELOG.md) — mudanças desta versão
- [`docs/INVENTARIO.md`](docs/INVENTARIO.md) — fontes, hashes, banco e catálogo
- [`docs/ANATOMIA.md`](docs/ANATOMIA.md) — o que foi preservado e o que está bloqueado
- [`docs/MIDIA.md`](docs/MIDIA.md) — auditoria de GIFs, licenças e rascunho
- [`docs/BLENDER.md`](docs/BLENDER.md) — instalação, MCP e operação real
- [`docs/TESTES.md`](docs/TESTES.md) — testes executados e limitações
- [`docs/DECISOES-E-LACUNAS.md`](docs/DECISOES-E-LACUNAS.md) — decisões e bloqueios
- [`docs/RELATORIO.md`](docs/RELATORIO.md) — relatório final desta etapa
