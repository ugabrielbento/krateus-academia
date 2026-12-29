# CHANGELOG

## [V22 — Redesign Clean (proposta visual no OpenPencil)] — 2026-12-28

- **Nova página no arquivo `design/krateus-fit-MOBILE.FIG`:** `V22 — Redesign Clean` (id `1467688651:75`), sem alterar as páginas anteriores nem `src/v21/`, banco, dados, build ou deploy. A V21 permanece intacta.
- **Entregue no OpenPencil:** mesa de revisão com tokens `V22 • Tokens` (modo Clean Dark), componentes `V22 / Button` (6 variantes), `V22 / StatusChip` (6 variantes) e `V22 / Input` (4 estados), capa/princípios, Design System, 35 telas/frames identificados (capa + 34 telas mobile) — Acesso & Onboarding (A01–A06, B01–B05), Aluno (C01–C05), Execução/Descanso/Conclusão (D01–D05), Biblioteca & Anatomia (E01–E03), Progresso/Perfil/IMC (F01–F05), Professor & Admin (G01–G03, H01–H02) — além dos quadros S01 estados, V01 fluxos, V02 matriz e V03 relatório.
- **Decisões principais:** sistema **100% mobile** (desktop e tablet removidos a pedido do proprietário; aluno e professor sempre no celular), 5 abas fixas no rodapé (Início, Calendário, Biblioteca, Progresso, Perfil); Início abre no treino de hoje; GIF e anatomia 3D em painéis separados; “Outro valor / Grade 1–30” em painel secundário; copy corrigida de cancelamento (mantém XP das séries e marca falta); professor/aluno local e prévia explicitados; onboarding real de 4 perguntas sem IA fictícia.
- **Acessibilidade (28/12/2026):** corrigidos no OpenPencil os alvos de toque inferiores a 44 px (células de calendário, chips de carga/repetições, steppers, filtros, paginação, voltar/fechar, ações de professor/admin e confirmação) e 2 problemas de contraste; lint `touch-target-size` e `color-contrast` = 0 erros. Textos micro abaixo de 12 px seguem apontados para revisão na implementação.
- **Validação e limites:** matriz V21 → V22 em `docs/V22-MATRIZ-VALIDACAO.md`, relatório de diferenças e bloqueios em `docs/V22-ENTREGA-FASE-VISUAL.md`; 40 prévias locais em `reports/v22-openpencil/` (fora do Git). Nenhum teste de código foi executado nesta fase visual; bloqueios mantidos: vínculo real professor/aluno, `teacherData` compartilhado, anatomia 3D real não reproduzida nos frames, mídia/GIFs reais não embutidos, API local sem HTTPS de produção e revisão profissional/CREF pendente.
- **Entradas ChatGPT:** prompt mestre, protótipo HTML, levantamento V21, ZIP com 33 imagens e referências do OpenPencil copiados para `sources/received-chatgpt-v22/` (fora do Git).
- **Gate:** aguardando aprovação explícita do proprietário antes de qualquer implementação na V21.

## [OpenPencil mobile v2 — Treino primeiro (proposta para aprovação)] — 2026-12-27

- **Nova página no arquivo `design/krateus-fit-MOBILE.FIG`:** `03 · Mobile v2 — Treino primeiro`, com quadro de proposta, 6 telas mobile 390×844 (sem barras de rolagem), fluxo de interação e notas de aprovação.
- **Entrada direta no treino:** tela **24 Treino de hoje** concentra demo 2D, séries, progresso e “Registrar série 1”; o calendário vira **ícone minúsculo de 36px no canto superior direito**, que abre **25 Calendário** em sheet (mês, legenda, próximos treinos; toque em outro dia carrega o treino daquele dia). O CTA do 23 Plano pronto passou a “Ir para o meu treino”.
- **Só abre o que foi solicitado:** **26 Registrar série** (sheet padrão) traz carga, **Mais usados refinado** (4 cartões com número, legenda de uso “último/3× usado/2× usado/1× usado” e mini barra de uso, ordenados pelo histórico), “Outro valor” recolhido e “Concluir série” dentro da folha. **27** abre só o stepper personalizado + botão “Abrir Grade 1–30”; **28** abre a Grade 1–30 (30 números; ativo laranja com texto branco); **29** abre “Como fazer” sob demanda.
- **Dock persistente mobile:** Treino (ativo, reutilizando o ícone da casa/halter), Biblioteca, Anatomia, IMC e Perfil, com os WebP próprios. Sem rolagem: todas as telas são viewport única.
- **Menu inferior persistente nas telas com sheet (2026-12-28):** o dock (Treino ativo, Biblioteca, Anatomia, IMC e Perfil) foi adicionado às telas 25 Calendário, 26 Registrar série, 27 Outro valor e 28 Como fazer, acima do menu e sem cobrir o conteúdo; os sheets passaram a terminar em y=786 e o indicador home foi removido dessas telas.
- **Ajuste de 2026-12-28 — “Outro valor” sem grade de números:** removida a tela 28 “Grade 1–30” e o botão “Abrir Grade 1–30” do painel aberto em 27; o painel “Outro valor aberto” agora mostra apenas o stepper − / +, no mesmo modelo do “Registrar série”. O fluxo da proposta, as notas e o checklist foram atualizados; “Como fazer” passou a ser a tela 28.
- **Layout corrigido em 2026-12-28:** cabeçalhos das 6 telas passaram a ter largura de 390px com descrições quebradas em linha; o quadro de proposta e as duas fileiras de telas foram espaçados sem sobreposição.
- **Status:** proposta visual para aprovação; o app em código ainda não foi alterado nesta etapa.

## [OpenPencil mobile: menu persistente e entrevista IA no cadastro] — 2026-12-27

- **Menu que sumiu corrigido no protótipo:** Biblioteca (06), IMC (07), Perfil & Ranking (08) e Anatomia 3D (15) deixaram de ser modais sobre a home e viraram **telas cheias de telefone com o mesmo menu inferior fixo** (Início, Biblioteca, Anatomia, IMC, Perfil; aba ativa em âmbar). O menu também permanece em 04 Início, 11 Professor e 12 Admin (6 abas). Execução, entrevista e modais mantêm voltar/fechar.
- **Sistema de entrevista interativa com a agente Krateus IA:** 8 novas telas mobile 390px em `00 · Mobile — Telas`: **16 Boas-vindas IA, 17 Peso, 18 Altura, 19 Objetivo, 20 Rotina e limitações, 21 Resumo, 22 Analisando e 23 Plano pronto**. Conversa em PT-BR com avatar, bolhas, progresso “etapa X de 5”, teclado numérico mobile para peso (30–250 kg), altura (100–250 cm com IMC em tempo real), objetivo em cartões (massa, emagrecer, glúteos), nível/local/limitações, resumo com “Editar” em cada resposta e plano inicial de 5 dias com aviso CREF.
- **Fluxos e regras:** página `01 · Protótipo & Fluxos` ganhou o quadro **“Menu que não some + cadastro por entrevista”** e a spec foi atualizada com rotas, guardrails do agente (sem diagnóstico médico, IMC triagem, filtro conservador, dados locais) e implementação pendente de backend/credenciamento de IA. Onboarding antigo (03) marcado como legado.
- **Arquivo:** `design/krateus-fit-MOBILE.FIG` atualizado (~887 KB, OpenPencil 0.19.0, 23 telas + fluxos + design system), salvo pelo app; fontes `Inter`/`Inter Black Itálico`, sem avisos.

## [Design mobile completo no OpenPencil] — 2026-12-27

- **Arquivo fonte:** `design/krateus-fit-MOBILE.fig` (OpenPencil 0.19.0, ~721 KB), salvo a partir do app desktop. Contém 3 páginas: **00 · Mobile — Telas** (15 telas mobile 390px: Entrar, Criar conta, Onboarding, Início/Calendário, Execução, Biblioteca, IMC, Perfil & Ranking, Estrada de Conquistas, Treino concluído, Professor, Admin, Descanso, Ajustar plano e Anatomia 3D), **01 · Protótipo & Fluxos** (mapa de rotas + spec de interação) e **02 · Design System** (tokens, tipografia, botões, inputs/chips, dock e acessibilidade).
- **Fidelidade ao app:** usa os ícones WebP próprios de `assets/brand/ui/` no dock e no Som, superfícies navy/laranja, CTAs com texto branco (`#B84700 → #C45600`), calendário de 40px e revelação progressiva. Sem mídia de terceiros embutida; fontes Inter e Inter Black Itálico (substituto compatível do Impact Itálico, que não estava disponível no host) — `get_font_status` sem pendências.
- **Ambiente:** `@open-pencil/mcp` atualizado de 0.18.0 para **0.19.0** (compatível com o app 0.19.0), servidor MCP local ativo em `127.0.0.1:7600` e documento salvo com Ctrl+S no projeto. Próxima etapa sugerida: telas desktop 1440×950 e componentes Reka interativos no preview.

## [Mobile compacto, revelação progressiva, dock centralizado e texto branco nos CTAs] — 2026-12-27

- **Mobile mais compacto (`@media max-width:730px`):** paddings e margens reduzidos no cabeçalho, cards, login/cadastro/onboarding, calendário (células de 40px, mês e legenda menores), card do dia, execução (palco Anatomia 3D/Execução, metadados, campos de carga/repetições e botão Concluir série), IMC, biblioteca e diálogos; dock inferior mais baixo, com fonte 10px e ícones de 28px (26px em ≤360px).
- **Informações só quando necessárias (Hick/Cognitive Load):** textos de apoio viraram `<details>`: **Sobre esta conta** e **Depois do cadastro** (login/onboarding), **Regras do calendário**, **Como funciona o treino semanal** e **Entenda o IMC e referências**. **Próximos treinos** agora é um `<details id="nextCard">` recolhido por padrão no mobile (`matchMedia('(max-width:730px)')`) e aberto no desktop, preservando os testes existentes.
- **Barra de navegação centralizada no mobile:** `#dock` fixa de ponta a ponta (`left:0;right:0;transform:none`), abas `flex:1 1 0` com `align-items:center; justify-content:center; text-align:center`, ícones com `margin:0 auto` e rótulos em bloco centralizados; teste E2E mede o centro de cada ícone/rótulo e da barra.
- **Texto branco em fundos amarelo/laranja:** `button.primary`, `.gate-cta`, `#cheer`, `.splash-ring span`, `.trail-node.is-current/.is-claimable .trail-dot`, `.profile-avatar` e `.rank-list li:nth-child(1) .rank-pos` passaram a usar `color:#fff` com `text-shadow` sutil; os gradientes laranja foram aprofundados para `#b84700 → #c45600` (contraste ≳4,5:1 com branco).
- **Testes:** `tests/e2e-v21.mjs` ganhou asserções de CTA branco, `authMore` recolhido/abrindo no mobile, célula do calendário ≤42px, `nextCard`/`calHelp`/`dayHelp` recolhidos, abertura de Próximos treinos e centralização de ícones/rótulos do dock; capturas novas em `reports/_ui-review/40`–`46`.

## [Ícones do dock e som gerados com Nano Banana (Gemini)] — 2026-12-27

- **8 ícones originais gerados no Nano Banana** pelo navegador autenticado (Gemini), no mesmo estilo visual (traço laranja `#ff931e` com acento ciano, fundo azul-marinho): `nav-home`, `nav-library`, `nav-anatomy`, `nav-imc`, `nav-profile`, `nav-teacher`, `nav-admin` e `icon-sound`, salvos em `assets/brand/ui/*.webp`. **Refinados em 256×256** a partir das artes originais de 1024×1024 (recorte central de 488px com downscale de alta qualidade, sem o upscale intermediário da versão 128px), deixando traços e brilho nítidos em telas de alta densidade.
- **Integração offline:** `scripts/build-v21.mjs` lê os WebP e substitui os placeholders `/*__ICON_*__*/` por data URIs; o dock e o controle Som usam `<img class="dock-ico">` no lugar dos SVGs inline.
- **Tamanhos:** ícones do dock com 34px no desktop e 30px no mobile (rótulo continua abaixo); ícone do Som com 24px; `border-radius` e `object-fit:cover` para manter o recorte limpo.
- **Testes e capturas:** E2E valida 5 `.dock-ico` visíveis e carregamento das imagens (`naturalWidth = 256`); novas capturas em `reports/_ui-review/35`–`39`, incluindo zoom do dock em desktop e mobile com alta densidade; console limpo. Suíte completa executada após a troca (ver `docs/TESTES.md`).

## [Ajustes das Leis de UX (laws-of-ux) aplicados] — 2026-12-27

### Alterado

- **Fitts's Law:** `@media (pointer: coarse)` garante alvo mínimo de 44px em `.toggle-pass`, `#execBack`, `.sound-mini`, `button.compact`, `.load-chip`, `.rep-btn`, resumos de `<details>`, filtros de título, botões de fechar diálogo e `.link-btn`; abas do dock passam a 48px no toque.
- **Doherty Threshold:** botões de login, cadastro, ativação de ranking e atualização de ranking mostram texto de progresso (“Entrando…”, “Criando conta…”, “Ativando…”, “Atualizando…”) com `aria-busy` enquanto a operação roda; o toast respeita `env(safe-area-inset-bottom)`.
- **Hick's Law / Choice Overload:** biblioteca mostra só busca + **Músculo** + **Equipamento** e esconde Nível/Categoria/Alertas/Visual em **Mais filtros** (`<details id="advancedFilters">`); chips de carga mostram última carga + presets até 20 kg e escondem 30–100 kg em **Mais cargas**.
- **Proximidade / Chunking:** cadastro dividido em `<fieldset>` “Quem é você” (nome e sobrenome em grade de 2 colunas, 1 coluna abaixo de 380px) e “Acesso” (identificador + senha + confirmar); placeholder do nome ajustado para “Seu nome”.
- **Von Restorff:** calendário não aplica contorno ciano extra quando o dia selecionado já é hoje (`.is-selected:not(.is-today)`), evitando borda dupla.
- **Cognitive Load:** removida a repetição de RIR/descanso na execução; `#exPrescription` mostra séries/faixa/RIR e `#execRir` mostra só “Descanso Xs”.
- **Repetições (revisão seguinte):** o bloco antigo de 14 atalhos foi substituído por **Mais usados** dinâmico (4 valores, padrão 8/10/12/15), **Personalizado** com − / + (1–999) e **Grade 1–30** laranja com texto branco.

### Ícones, centralização, mobile sem barra de rolagem e repetições guiadas pelo uso (27/12)

- **Ícones e centralização:** dock inferior ganhou ícones SVG (`dock-ico`) + rótulo empilhado e centralizado nas 7 abas; Som ganhou ícone de alto-falante; hero/logo/CTA centralizados no mobile; títulos, texto de apoio, troca de formulário e nota de conta centralizados nos cartões de login/cadastro/onboarding; ações do dia e chips de carga centralizados.
- **Celular sem barra de rolagem:** em `@media(max-width:730px)`, `html/body` usam `overflow-x:hidden` e todos os elementos escondem a barra (`scrollbar-width:none`, `-ms-overflow-style:none`, `::-webkit-scrollbar{display:none;width:0;height:0}`), mantendo a rolagem por toque.
- **Repetições guiadas pelo uso:** **Mais usados** mostra 4 atalhos (padrão 8/10/12/15) reordenados pelo histórico real de séries + última repetição (ex.: após usar 10 e 12 vira 12/10/8/15); **Personalizado** tem botões − / + e valor central; **Grade 1–30** abre/fecha a grade completa (10 colunas desktop, 6 mobile); botões ativos ficam laranja com texto branco.
- **Correção visual:** o `<output>` personalizado herdava `200×200px` e `border-radius:50%` do CSS antigo do cronômetro; sobrescrito para caixa compacta de 44px.
- **Testes e capturas:** `tests/e2e-v21.mjs` valida ícones no dock, 4 atalhos mais usados, grade recolhida/aberta com 30 opções, botões −/+, reordenação por uso (12/10/8/15) e “Mais cargas” — **24/24 PASS**; capturas em `reports/_ui-review/30`–`34`; console sem erros.

## [Melhorias de UI/UX da revisão como usuário] — 2026-12-27

### Alterado

- Execução do treino: `.exec-top` agora é uma barra fixa (`position: sticky`) com fundo, borda e sombra, mantendo **‹ Calendário**, data/título/grupos e **Som** sempre acessíveis ao rolar; ao abrir/atualizar a execução a página volta ao topo (`window.scrollTo(0,0)`) em vez de rolar para o conteúdo e esconder o cabeçalho. Em telas ≤560px a barra fica compacta e o título reduz para 20px.
- Card do dia: o bloco de ação (`.day-actions`, ex.: **Iniciar treino**, **Ver resumo do treino**) passou para antes da lista de exercícios, deixando a ação principal visível sem rolar no celular.
- Perfil: adicionados campo **Buscar título** e filtros **Todos / Desbloqueados / Bloqueados** com contador “Mostrando X de 100”; busca ignora acentos e maiúsculas; equipar título continua preservando filtro atual; lista vazia mostra “Nenhum título encontrado com esse filtro.”; filtros são redefinidos ao reabrir o perfil.
- Biblioteca: aviso técnico “revisão humana pendente / nenhum visualizador 3D” substituído por dica de uso (“Use a busca e os filtros… Toque em um exercício para ver o GIF…”).
- Testes: `tests/e2e-v21.mjs` valida a barra sticky e a ordem CTA antes da lista; `tests/profile-ranking.mjs` valida filtros/busca de títulos e o contador.
- Nenhuma imagem nova foi gerada (não foi necessário Nano Banana/ChatGPT); as melhorias usam CSS/DOM existentes e as capturas de revisão ficam em `reports/_ui-review/`.

## [Segurança do servidor, XP por eventos, limpeza do Pages e senha protegida] — 2026-12-27

### Segurança e servidor

- `/api/sync` deixou de confiar no `xp` enviado pelo cliente: o XP só sobe por eventos idempotentes gravados em `xp_events` (`set:s...:i:j` +10, `bonus:s...` +20, `chest:w1..w4` +50/+75/+100/+150); eventos repetidos não somam, valores errados são recusados (400) e `reset` limpa XP, ranking, título e eventos. O app envia os eventos pendentes e só os remove após confirmação do servidor.
- Tokens de sessão expiram em 30 dias; `/api/logout` revoga o token no servidor e o app limpa o token local ao sair. Senhas usam `scrypt` assíncrono; login/registro/admin login limitados a 60 tentativas/min por IP e `/api/sync` a 120/min; sem admin configurado por ambiente nenhum admin permanece; ao trocar o login admin por ambiente, admins antigos são rebaixados a aluno e perdem o token.
- O perfil vindo do servidor hidrata o XP local quando o servidor tem mais XP (novo navegador), mantendo títulos equipados; `tests/rank-api-security.test.mjs` cobre logout, expiração, rate limit, eventos de XP e troca de admin; `tests/rank-api.test.mjs` e `tests/profile-ranking.mjs` atualizados para eventos.

### Publicação e limpeza

- Removido o app completo com mídias de terceiros do GitHub Pages: branch `gh-pages` apagada (local e remota), Pages desativado, homepage do repositório limpa e URL pública retornando 404. O app completo fica somente local; o repositório `main` continua sem HTML/mídia embutida.
- Inicializador local (`C:\Users\User\AppData\Local\KrateusFit\iniciar.ps1`, fora do Git) agora lê a senha staff de um segredo DPAPI do Windows (`admin.secret`), sem senha em texto puro no script; senha staff rotacionada; atalhos da Área de Trabalho e da inicialização do Windows mantidos.
- `.gitignore` limpo para ignorar `.serena/`, `assets/reference/`, `reports/_*` e `sources/received-*/`; documentação (README, AGENTS, RANKING, TESTES) atualizada.

### Corrigido na revisão de uso (QA)

- Conta staff local com senha antiga que ainda batia no hash local entrava no Painel administrativo mesmo com o servidor recusando a senha (sem token/sessão). Agora o login admin exige confirmação do servidor: senha antiga mostra “A senha da conta staff foi alterada no servidor. Use a senha atual.” e senha nova atualiza o hash local pelo fallback; servidor offline mostra aviso de servidor indisponível. Coberto em `tests/admin-teacher.mjs`.
- Falha de rede ao **apagar histórico online** zerava o local, mas a próxima sincronização trazia o XP antigo do servidor de volta. Agora existe `pendingServerReset`: o reset fica pendente, não hidrata XP antigo e é enviado/limpo na próxima sincronização bem-sucedida; coberto em `tests/profile-ranking.mjs` com falha de rede simulada.
- Eventos de XP pendentes são enviados em lotes de até 200 por sincronização (evita 400 em sessões longas offline).

### Segurança da senha e do login (revisão 27/12)

- Senhas de cadastro passam a exigir 8–128 caracteres, ao menos uma letra e um número e nenhum caractere de controle, tanto no cliente quanto no servidor; campos de senha limitados a 128 caracteres; admin por ambiente exige mínimo 8 e sem controle.
- Bloqueio temporário por conta: 8 senhas erradas seguidas para o mesmo CPF/login retornam `429` por 10 minutos (`Retry-After: 600`), zerando no acerto; continua valendo o limite de 60 tentativas/min por IP nas rotas de autenticação.
- Revisão de injeção: senhas e logins com payloads de SQL, shell (`$(...)`, crases) e `<script>` são tratados como texto opaco (prepared statements + scrypt + JSON), nunca executados nem refletidos; nome com HTML continua recusado; e-mail de login restrito a caracteres seguros.
- Cabeçalhos `X-Frame-Options: DENY` e `Referrer-Policy: no-referrer` adicionados às respostas do servidor.
- Testes de segurança ampliados em `tests/rank-api-security.test.mjs` (política de senha, injeção em login/cadastro/admin login, lockout por conta, cabeçalhos) e mensagem de senha mínima atualizada no E2E (`tests/e2e-v21.mjs`).

## [Login com senha staff atualizada e aviso no GitHub Pages estático] — 2026-12-26

### Corrigido

- Conta local antiga (hash de senha antiga, ex.: conta staff/admin criada antes da troca de `KRATEUS_ADMIN_PASSWORD`) recusava a senha nova com “CPF, usuário, e-mail ou senha inválidos.” mesmo o servidor aceitando. Agora, quando o login é o mesmo da conta local e o hash local não confere, o app valida a senha nova no servidor (`/api/admin/login` ou `/api/login`), atualiza salt/hash local e entra; senha errada continua recusada e contas diferentes nunca são misturadas.
- No GitHub Pages estático (sem `/api`), o login sem conta local agora mostra o aviso “Este endereço é a versão estática (sem servidor). Use ‘Criar conta’…” em vez do erro genérico de credenciais inválidas; o login staff/admin continua exclusivo do servidor Node local.
- `tests/admin-teacher.mjs` cobre o caso da conta staff local com hash desatualizado, verificando o login com a senha atual do servidor e o novo hash local.
- Build v21 e branch `gh-pages` atualizados para o app publicado no mesmo link.

## [App no GitHub Pages no lugar da página de apresentação] — 2026-12-26

### Removido

- Página de apresentação em `site/` e workflow `.github/workflows/pages.yml`; textos de “site institucional” atualizados no README e AGENTS.

### Alterado

- O GitHub Pages agora publica o **próprio app KRATEUS FIT v21** em `https://ugabrielbento.github.io/krateus-academia/` (mesmo link/homepage do repositório), servido da branch `gh-pages` com `index.html` (build `dist/KRATEUS-FIT-v21.html`), favicons, card social, `.nojekyll` e `robots.txt`.
- No GitHub Pages o app funciona offline com conta local; a API Node (`/api`) não roda nesse endereço, então ranking online e painel administrativo online ficam indisponíveis ali. A branch `main` continua sem HTML/mídia embutida.
- Publicação do app com as mídias 2D embutidas feita por solicitação explícita do responsável, que foi avisado de que os GIFs de terceiros (Gym visual, ExerciseGIF, PasteLift) têm restrições de redistribuição pública registradas no projeto.

## [Favicon e site institucional no GitHub Pages] — 2026-12-26

### Adicionado

- Favicon **KRATEUS FIT** (letra K laranja em quadrado navy) em `assets/brand/`: `favicon.svg`, `favicon.ico` (16/32/48), `favicon-32.png`, `favicon-192.png` e `apple-touch-icon.png`, gerados por `scripts/make-favicon.mjs` (script npm `favicon`).
- Site institucional leve em `site/` (`index.html` ~15 KB, CSS inline, favicon e card social próprios, sem mídias de terceiros nem o HTML único do app), publicado no GitHub Pages por `.github/workflows/pages.yml` em `https://ugabrielbento.github.io/krateus-academia/`.

### Alterado

- `src/v21/index.template.html`: links de favicon (SVG, PNG 32×32 e apple-touch-icon como data URIs embutidos pelo build para funcionar offline sem requisições externas).
- `scripts/rank-server.mjs`: rotas `/favicon.ico`, `/favicon.svg`, `/favicon-32.png` e `/apple-touch-icon.png` (antes `/favicon.ico` respondia 204).
- `scripts/prepare-deploy.mjs` (pacotes estático e Node), `Dockerfile` e README de deploy: copiam os arquivos de favicon; `scripts/build-v21.mjs` valida e embute o SVG.
- README e AGENTS documentam o site, o favicon e a limitação do GitHub: repositório público não tem como bloquear clone/download do código; para esconder o código é preciso tornar o repositório privado.
- Nota de peso: o site é leve; o HTML offline do app continua ~78 MB porque as mídias 2D são embutidas para uso offline.

## [Correção do logo KRATEUS FIT cortado] — 2026-12-26

### Corrigido

- O logo KRATEUS FIT aparecia cortado na base/laterais na entrada e na tela de carregamento (as letras itálicas ultrapassavam a caixa do gradiente com `background-clip: text`). Corrigido com `line-height: 1` nos contêineres e `padding: .08em .14em` (com margens negativas equivalentes) nos spans `.logo-krateus`/`.logo-fit`, mantendo o espaçamento visual entre as palavras; mesma correção aplicada ao logo do card social.
- Confirmado em capturas ampliadas 2× (desktop 1440×900 e mobile 390×844, entrada e splash): letras completas em KRATEUS e FIT, sem corte na base, topo ou laterais; card social regenerado (`assets/brand/social-card.jpg`).
- Teste E2E do logo agora exige padding nos spans e `line-height ≥ font-size`.

## [Artes da atleta movidas para Crateús Academia, entrada em luz/energia e logo corrigido] — 2026-12-26

### Alterado

- Artes da atleta (`assets/brand/hero-entry.webp`, `hero-entry-flex.webp` e `social-card.jpg` com ela) e prévias (GIF, frames, capturas, scripts de captura) movidas para `C:\Users\User\Documents\Projetos\_backups\CrateusAcademia-pre-v21-20261225-211945\artes-atleta` e removidas do KRATEUS FIT; `scripts/build-v21.mjs` não embute mais WebPs e o CSS não tem mais `.gate-woman`/`gate-flex`.
- Entrada refeita sem imagem de atleta: fundo de luz/energia em CSS (`gate-fx`) com grade em perspectiva animada, feixes laranja e azul e orbe pulsante; marca grande + CTA à esquerda e card de login à direita no desktop, empilhado e centralizado no mobile/tablet, sem overflow.
- Logo corrigido após revisão: espaçamento entre KRATEUS e FIT reduzido para 6–8 px (antes até 15 px), FIT com gradiente laranja/dourado mais saturado (sem aspecto amarronzado) e o reflexo `logo-sheen` mantido; mesma correção no splash e no card.
- Card social refeito como peça tipográfica sem atleta (`scripts/make-social-card.mjs` não lê mais arte), mantendo metatags `og:*`/`twitter:*` e rota `/social-card.jpg`.
- `assets/README.md`, README, docs e teste E2E da entrada atualizados (sem `.gate-woman`, valida `.gate-fx`, gap do logo entre 6 e 9 px e ausência de `hero-entry` no HTML).

## [Logo KRATEUS FIT metálico com reflexo animado] — 2026-12-26

### Alterado

- Marca **KRATEUS FIT** refeita na entrada, no splash e no card: palavras separadas por espaçamento próprio (`column-gap`), **KRATEUS** em prata/azul metálico (`#9db8db → #ffffff → #91add4`) e **FIT** em laranja/dourado (`#ff7a00 → #fff5dd → #ffb347`), com `-webkit-background-clip:text` e brilho de luz via `logo-sheen` (3,6 s) atravessando as letras, além de glow azul/laranja. Em `prefers-reduced-motion` o reflexo fica estático.
- Card social atualizado com o mesmo logo metálico (estático) e build/deploy regenerados.

## [Atleta animada e remoção de “personal grátis”] — 2026-12-26

### Adicionado

- Segundo quadro da atleta **mulher** (`assets/brand/hero-entry-flex.webp`, 1600×900), editado no ChatGPT a partir do primeiro para flexionar o bíceps com o halter mais alto; a entrada alterna os dois quadros com crossfade CSS (`gate-flex`, 3,2 s) e respeita `prefers-reduced-motion`.

### Alterado

- Removidas as menções a “personal training grátis”, “seu personal grátis”, “grátis”, “sem mensalidade” e “100% offline” promocional da entrada, do splash, do título, das metatags (`description`, `og:*`, `twitter:*`) e do card do link. Título agora é **KRATEUS FIT — Musculação e Treino**; splash usa “PREPARANDO SEU TREINO”; o selo de topo da entrada foi removido (fica só marca + CTA + atleta).
- Card social refeito: selo “MUSCULAÇÃO · FORÇA · SAÚDE”, título “TREINO INTELIGENTE.”, texto sem “grátis/sem mensalidade” e chips “743 EXERCÍCIOS · ANATOMIA 3D · IMC + XP · 100% OFFLINE”.
- `scripts/build-v21.mjs` valida e embute os dois WebPs da atleta no CSS; teste E2E da entrada valida remoção de “personal/grátis”, ausência do selo e a animação de flexão (`gate-flex`, 3.2s).

## [Entrada KRATEUS FIT, tela de carregamento e card do link] — 2026-12-26

### Adicionado

- Tela de carregamento `#splash` (logo KRATEUS FIT, anel, barra e grade em animação) exibida durante o carregamento real do HTML único; sai com fade, respeita `prefers-reduced-motion` e tem fallback CSS caso o JS demore.
- Nova arte de entrada em `assets/brand/hero-entry.webp` (atleta **mulher**, 1600×900, gerada no ChatGPT e embutida no build) e card social `assets/brand/social-card.jpg` (1200×630) gerado por `scripts/make-social-card.mjs`; metatags `og:*`/`twitter:*` no HTML e rota `/social-card.jpg` no `rank-server`.
- `scripts/make-social-card.mjs` e script npm `social:card`.

### Alterado

- A entrada principal perdeu o subtítulo “KRATEUS ACADEMIA”, o headline “SEU TREINO. SUA EVOLUÇÃO.”, o parágrafo, os chips de recursos e os números de destaque; ficaram apenas a marca **KRATEUS FIT**, um selo de topo (removido depois), a atleta e o CTA **COMEÇAR AGORA** (abre o cadastro e foca o nome quando não há conta; com conta existente foca o login).
- Layout da entrada reorganizado em duas colunas no desktop (marca/CTA à esquerda, painel de login à direita, atleta visível sem ficar atrás do card) e empilhado no mobile/tablet, sem overflow horizontal em 390×844.
- Título da página atualizado na época e depois trocado para **KRATEUS FIT — Musculação e Treino**; `scripts/build-v21.mjs` valida e embute `hero-entry.webp` no CSS; `scripts/prepare-deploy.mjs` exige e copia `social-card.jpg` para os pacotes estático e Node.
- Teste E2E da entrada adicionado (tela de carregamento, remoção de Crateús Academia, textos removidos, CTA e mobile); suíte E2E passou a **24/24**.

## [Renomeação e publicação pública] — 2026-12-26

### Alterado

- Projeto renomeado de **Crateús Academia** / `crateus-academia` para **Krateus Academia** / `krateus-academia` (GitHub, `package.json`, `package-lock.json`, README, AGENTS, relatório, scripts Blender e pasta local `C:\Users\User\Documents\Projetos\Krateus Academia`).
- Repositório renomeado para `ugabrielbento/krateus-academia` e tornado **público** (branch `main`).
- Histórico do Git reescrito para remover a senha staff de teste de `docs/TESTES.md`; senha administrativa local rotacionada.
- Subtítulo da tela de login atualizado para **KRATEUS ACADEMIA** e build v21/deploy regenerados.
- Nenhuma mídia de terceiros foi adicionada ao Git; o repositório público contém código, testes, documentação e metadados. Licença **MIT** adicionada para código e documentação (`LICENSE`); dados do catálogo derivados de `free-exercise-db` seguem sob Unlicense e mídias de terceiros continuam fora do Git.

## [v21 — catálogo de musculação + alongamentos, 743/743 com GIF] — 2026-12-26

### Adicionado

- Catálogo ativo filtrado para **musculação de academia + alongamentos**: 743 exercícios (Força 584, Levantamento básico 38, Alongamento 121). Removidos 154 (Aeróbico 35, Pliometria 63, Provas de força 21, Levantamento olímpico 35) via `KEEP_CATEGORIES` no build, sem editar a v20.
- **743 de 743 exercícios ativos com GIF de execução 2D**: 431 Gym visual (internet), 3 GIFs 2D da internet (Kettlebell Halo animado da ExerciseGIF, 480×480 com marca-d'água; Kettlebell Halo with Overhead Extension e Kettlebell Overhead Triceps Extension em ilustração 2D de 2 quadros do PasteLift, 352×352), 3 originais aprovados e 306 montados do par de fotos inicial/final do free-exercise-db (com fallback vetorial descartado do catálogo ativo). Nenhum GIF/vídeo 3D de execução no catálogo ativo.
- `scripts/fetch-missing-gifs.mjs` (pares de fotos → GIF 180×180) e `scripts/make-fallback-gifs.mjs` (fallback vetorial, hoje fora do catálogo ativo); `data/gifs-internet.json` consolidado.
- Planos **masculino e feminino diferentes**: feminino com 3 dias de glúteos/membros inferiores (glúteos/posteriores, quadríceps/panturrilhas, glúteos/abdômen) e 2 de superiores (costas/bíceps; peito/ombros/tríceps); masculino com 3 superiores e 2 inferiores. Ênfase opcional em glúteos para mulheres.
- Descanso **opcional** no sábado/domingo: sugestões dos 5 treinos, escolha antecipada (`restChoices`), início no dia; sem escolha continua descanso e não vira falta. Estado aditivo na chave `kfsetsV8`.
- **Conta local offline + login**: primeiro acesso cria conta com CPF (validado), usuário ou e-mail + senha (mínimo 6 caracteres, hash SHA-256 com salt); depois é possível sair e entrar novamente mantendo dados e sessão em andamento. Conta local única por navegador, sem backend; estado aditivo em `kfsetsV8` (schema 21), com estados antigos sem `auth` mantidos abertos como legado.
- **Onboarding rápido e plano semanal determinístico**: tela inicial pergunta homem/mulher, objetivo, nível e local; `KrateusEngine.planFromOnboarding` cruza as respostas com regras fixas (sem IA), define divisão, nível, equipamento, ênfase e modelo anatômico, e leva ao calendário. Objetivo “Glúteos e pernas em destaque” fica disponível só para o perfil mulher.
- **Iniciar treino pelo dia selecionado**: botão “Iniciar treino” aparece para hoje e futuros previstos/disponíveis ao selecionar a data no calendário; descanso opcional escolhe o treino sugerido e só inicia no clique de “Iniciar treino”.
- **Cabeçalho sem Anatomia Masculino/Feminino**: seletor removido; `anatomyModel` deriva do gênero do cadastro/perfil e não muda ao ajustar a divisão em “Ajustar plano”.
- **Kettlebells em 2D**: os 3 GIFs de vídeos 3D do brickgym foram substituídos por mídia 2D (ExerciseGIF e PasteLift); créditos no rodapé da biblioteca, manifesto e CSV.
- Troca de exercício na sessão (qualquer exercício, antes da primeira série): até 2 alternativas atuais do mesmo músculo/função, de preferência com outro equipamento, respeitando limitações e modo do plano; histórico registra o original ("Trocado: ...").
- Entrada prática de carga e repetições: carga digitável para valores quebrados + chips de um toque (última carga e presets de 1 a 100 kg), repetições em grade de botões 1–30, histórico por exercício pré-indicado (`lastReps`) com fallback de sessões antigas, feedback tátil nos botões e limpeza do histórico só do exercício em uso; botão "Apagar histórico" em Progresso com confirmação em duas etapas (remove treinos, cargas, repetições, `clearedHistory` e XP; preserva conta, IMC e plano).
- Preview de GIF com atraso de 1 segundo ao passar o mouse/focar em exercício da lista do dia; cancelar treino em andamento no aviso superior com confirmação, marcando a data como cancelada/falta.
- Ala do professor: papel definido exclusivamente pelo admin/staff, painel com foto/nome/títulos/emblemas/XP, ferramentas (Biblioteca, Anatomia 3D, IMC, calendário), alunos locais e treinos montados por aluno com o nome do professor; +20 XP por treino montado; professores cadastrados aparecem na tela inicial/login com perfil público e título PROFESSOR no progresso/ranking.
- Curadoria dos planos com critérios atuais (evita exercícios arcaicos/máquinas em desuso, prefere terra romeno, hip thrust, avanço/afundo com halteres, roda/rolamento abdominal e ordena âncoras modernas); removidos textos de “Tradução automática/revisão profissional pendente” e alertas “Imagem repetida”/“Conferir medidas e instruções” da interface e do build.
- Hospedagem pronta: `npm run deploy:prepare` gera `deploy/static/` (upload estático com index.html, `.nojekyll`, `robots.txt` e zips no Windows) e `deploy/node/` (app + API com Dockerfile, Procfile, render.yaml e README); `rank-server` aceita `PORT`/`HOST`/`DATA_DIR`/`KRATEUS_DB_PATH`/`KRATEUS_RANK_SECRET`, serve `/` direto e trata SIGINT/SIGTERM; guia em `docs/DEPLOY.md`.
- **Estrada de Conquistas**: 4 semanas (20 treinos, 12 nós), marcos e baús de +50/+75/+100/+150 XP resgatáveis, XP só entra no resgate, gancho na tela de treino concluído, ofensiva `🔥 N` no chip de XP do cabeçalho e em destaque no modal; estado aditivo `chests`.
- **Perfil e 100 títulos**: botão Perfil na barra inferior; modal com nome + sobrenome, título equipado, estatísticas, ranking, próximo título e catálogo de 100 títulos (6 raridades, 1.000 a 500.000 XP, `src/v21/titles.js`). Títulos desbloqueiam pelo XP e são equipados sem gastar XP; cadastro pede Nome e Sobrenome.
- **API local de ranking e CPF protegido**: `scripts/rank-server.mjs` (`/api/register`, `/api/login`, `/api/sync`, `/api/ranking`, `/api/health`), SQLite `data/krateus-rank.sqlite` e segredo fora do Git; CPF só como HMAC-SHA256 no servidor e hash+salt no app, sem máscara nem exibição no login/perfil/ranking; scrypt para senha, token com hash; pontos do ranking perdem 20 por dia inteiro sem treino (piso 0); apagar histórico zera XP/ranking/título também no servidor e rebloqueia os títulos. Documentado em `docs/RANKING.md`.
- **Login como primeira tela**: sem conta, o app abre em “Entrar na sua conta”; “Criar conta” só aparece quando a pessoa clica no link. Removida a opção “Sou professor(a)” do cadastro e a recuperação de conta; todo cadastro nasce como aluno (`student`).
- **Conta staff/admin e painel administrativo**: servidor cria/atualiza a conta `admin` por `KRATEUS_ADMIN_LOGIN`/`KRATEUS_ADMIN_PASSWORD` (`KRATEUS_ADMIN_NAME`/`KRATEUS_ADMIN_SURNAME`); `/api/admin/login`, `/api/admin/users` e `/api/admin/role` (somente admin). No app, a conta staff abre o Painel administrativo com usuários do ranking e botões “Tornar professor”/“Remover professor”; o papel chega ao usuário no próximo login/sync. Admin não pode ser rebaixado pela tela.
- **Mostrar senha e login pelo servidor em navegador novo**: botões “Mostrar/Ocultar” nos campos de senha do login e do cadastro (acessíveis, com `aria-pressed` e foco de volta no campo). Se não houver conta local no navegador e a API estiver disponível, o login valida CPF pelo `/api/login` ou a conta staff/admin pelo `/api/admin/login`, cria a conta local com hash+salt e entra com o papel retornado (aluno novo faz onboarding; professor/admin vão direto ao painel).
- Testes novos/atualizados: conta local/CPF/e-mail/usuário, onboarding mulher/homem, início em dia selecionado, descanso opcional, remoção de rótulos e do seletor de anatomia, biblioteca 743 com Kettlebells 2D, estrada/baús/ofensiva, API de ranking/CPF/decay, perfil online com títulos, login primeiro/admin/staff promovendo professor e login em navegador novo com senha visível (`tests/admin-teacher.mjs`).

### Alterado

- `Leg_Press` trocado pelo GIF da internet (`sled 45° leg press`) para corrigir o joelho afundando no fim; original preservado localmente, fora do app.
- Removidos da interface os rótulos “Animação 2D”, “Demonstração 2D da internet”, “revisão técnica pendente” e “GIF disponível”; legendas de GIF removidas; crédito permanece no rodapé/CSV/manifesto.
- Descanso opcional não inicia mais sozinho ao clicar na sugestão: escolhe o treino e exibe “Iniciar treino”. Datas futuras selecionadas agora podem iniciar o treino; datas passadas sem treino continuam sem início.
- Removido o botão “Continuar treino” duplicado dentro do card do dia: com sessão em andamento, a retomada fica somente no aviso superior (`#activeBanner`) e a nota do card orienta a usá-lo.
- `build-v21.mjs` deixa de embutir exercícios/mídias removidos; relatório informa `sourceCatalogCount`, `catalogCount`, `removedCatalogCount` e `removedByCategory`.
- `data/controle-897.csv`: 154 linhas marcadas como “Removido do catálogo” (fora da musculação); 743 ativas com GIF; 3 linhas Kettlebell atualizadas para mídia 2D.
- Rodapé da biblioteca credita © Gym visual, © ExerciseGIF e © PasteLift; manifesto (`data/gifs-internet.json`) zera `internetVideoGif` e registra `internet2dGif: 3`.
- Cadastro agora valida e guarda Nome/Sobrenome para o perfil; CPF de contas novas fica como hash local, sem máscara nem exibição (contas antigas com CPF em texto puro migram no primeiro login). Login por CPF também renova o token no servidor quando a API está disponível. Apagar histórico zera XP, baús, título equipado e, online, o ranking/título no servidor.
- Polimento visual: `.home-grid` com colunas de mesma altura; cartões da Estrada com `flex:1` e botão de resgate alinhado ao rodapé; dock mobile com 5 abas em linha única; XP do cabeçalho e do modal formatado com milhar (`1.050 XP`); linha redundante de ranking removida no perfil offline; checkbox de professor alinhado no cadastro.
- `package.json` ganhou `rank-server` e `test:v21`; `.gitignore` ignora banco e segredo do ranking.

### Pendente / bloqueado

- 306 GIFs ativos ainda são pares de fotos inicial/final (free-exercise-db) alternadas em 2 quadros, não animações contínuas; revisão profissional pendente.
- GPT Image/Nano Banana não estavam acessíveis (imagegen MCP sem DNS; ChatGPT/Gemini exigem login; Blender MCP desconectado e sem gerador de imagem); os Kettlebells passaram a usar mídia 2D da internet em vez de geração por IA.
- Kettlebell Halo (ExerciseGIF): GIF 2D com marca-d'água, licença comercial não adquirida, uso local acadêmico. Halo with Overhead Extension e Overhead Triceps Extension (PasteLift): ilustração 2D em 2 quadros, licença de imagem não declarada na página; confirmar antes de publicar.
- Login/conta é local e offline (sem servidor): uma conta por navegador, sem recuperação de senha por e-mail e sem sincronização entre dispositivos. O visualizador anatômico 3D estático continua separado; as demonstrações de execução são todas 2D.
- OpenPencil e arquivos v17+ (anteriores à v20) continuam não confirmados.
- Ranking online é uma API local (HTTP em `127.0.0.1`): para internet exige HTTPS, rate-limit e segredo forte; o servidor valida CPF/senha/título e o formato do XP, mas confia no XP enviado pelo app (não há prova criptográfica de treino) e não sincroniza o histórico de treinos entre dispositivos; sem recuperação de senha por e-mail. Os títulos não usam arte (decisão do responsável); ChatGPT/Nano Banana não foram usados para títulos.

## [v21 + galeria 3D/GIFs] — 2026-12-26

### Adicionado

- 451 GIFs de exercícios da internet (Gym visual via `hasaneyldrm/exercises-dataset`, 180×180, 10 fps) baixados, validados com ffprobe e embutidos no HTML offline v21; total de **455 de 897** exercícios com GIF (incluindo os 4 originais aprovados).
- Correspondência automática canônica (nome/equipamento/sinônimos) + aliases revisados em `data/gif-internet-aliases.json`; cada GIF de origem é usado por no máximo um exercício. Manifesto `data/gifs-internet.json`, índice `data/gif-internet-source.json`, relatório `reports/gif-internet-report.json`.
- Atribuição visível na galeria e no treino: `Demonstração 2D da internet · © Gym visual — gymvisual.com · revisão técnica pendente`.
- Testes E2E v21 para GIF da internet (180×180 + atribuição), legenda principal vermelha/secundária laranja e canvas 3D estático (duas capturas idênticas).

### Alterado

- Anatomia 3D do v21 agora é estática: removido o pulso dos músculos principais e a rotação/redesenho automático; secundários usam laranja único (`#ffac45`).
- Apenas os 4 GIFs originais aprovados continuam influenciando a escolha do plano; os GIFs da internet são apenas ilustrativos.
- `data/controle-897.csv` atualizado para as linhas com GIF da internet (origem, crédito, arquivo, SHA-256, correspondência e pendências).
- Textos da biblioteca informam a origem dos GIFs da internet e a revisão pendente.

### Pendente / bloqueado

- 442 exercícios sem GIF correspondente na fonte (permanecem com placeholder “Animação 2D em preparação”).
- Revisão profissional das correspondências e das instruções pendente; uso dos GIFs Gym visual somente local/acadêmico, sem redistribuição pública.
- OpenPencil e arquivos v17+ (anteriores à v20) continuam não confirmados; o 3D estático usa a base anatômica v20 recebida.

## [0.1.0] — 2026-12-25 (linha de base v15.1)

### Adicionado

- Estrutura do projeto em `C:\Users\User\Documents\Projetos\Krateus Academia` com `sources/`, `data/`, `assets/`, `scripts/`, `tests/`, `docs/`, `blender/`, `reports/` e `dist/`.
- Backup e manifesto SHA-256 das fontes recebidas em `sources/manifest.json`.
- Build reproduzível `scripts/build.mjs`: aplica 9 patches explícitos sobre a v15 imutável e valida o hash de origem.
- `data/controle-897.csv` com 897 linhas e 15 colunas (status, origem, licença, atribuição, restrições comerciais, arquivo, SHA-256, correspondência, revisão e pendências).
- `scripts/audit.mjs`: auditoria CSV × catálogo v15 × SQLite × mídia extraída; relatório `reports/auditoria-897.json`.
- `scripts/extract-media.mjs`: extrai os 6 GIFs originais aprovados sem recodificação e valida com ffprobe/ffmpeg (`reports/media-original.json`).
- Suíte `scripts/run-tests.mjs`: 5 testes unitários, 9 E2E no Chrome, 2 testes no Edge e capturas de revisão.
- Blender 5.3.1 instalado de ZIP oficial com SHA-256 conferido; addon MCP for Blender 2.11 habilitado; entrada `blender` no OpenCode; telemetria desligada; listener local.
- Rascunho Grease Pencil `Arm_Circles` (12 quadros, 352×352, `assets/generated/arm-circles/arm-circles-draft.gif`), não integrado ao HTML.
- Documentação permanente: `README.md`, `AGENTS.md`, `docs/INVENTARIO.md`, `docs/ANATOMIA.md`, `docs/MIDIA.md`, `docs/BLENDER.md`, `docs/TESTES.md`, `docs/DECISOES-E-LACUNAS.md`, `docs/RELATORIO.md`.
- Repositório criado como privado em `ugabrielbento/crateus-academia` (hoje público como `ugabrielbento/krateus-academia`) com commit inicial e push na branch `main`.

### Corrigido

- Calendário marcava faltas em dias previstos anteriores ao início do plano; agora só marca falta em dia previsto passado com `k >= startedOn`.
- Início do plano agora é persistido/inferido (`startedOn`) sem perder dados legados da chave `kfsetsV8`; schema local passa a 9 de forma aditiva.
- Sequência não quebra por dias previstos anteriores ao início do plano.
- Prévia do calendário ganhou suporte a foco de teclado (`onfocus`/`onblur`).

### Não alterado

- Anatomia 3D da v15, modelos, malha, shaders e controles.
- Mídias originais (preservadas byte a byte).
- Banco SQLite original e CSV original.

### Pendente / bloqueado

- Fontes v17/v20/v21 da anatomia aprovada não recebidas; login/perfis inexistentes na v15.
- 893 exercícios sem animação aprovada; rascunho Grease Pencil não integrado.
- Licença de redistribuição dos 4 GIFs originais não documentada.
- Revisão no OpenPencil não realizada (app desconectado).
- Revisão profissional de anatomia/mídia pendente.
