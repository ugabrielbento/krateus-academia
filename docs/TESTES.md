# Testes e revisão

## Ambiente

- Windows, Chrome **159.0.8154.113**, Microsoft Edge **159.0.4402.78**.
- Playwright Core (devDependency `^1.58.0` instalada; apenas `playwright-core`) usando os navegadores já instalados.
- Node `v26.13.1`; `node:sqlite` built-in; ffmpeg/ffprobe 9.1 instalados.
- Telas testadas: desktop 1280×900/1440×1000; viewport móvel 390×844.
- Suíte completa executada em 25/12/2026; evidência agregada em `reports/test-summary.json`.

## Resultado da última suíte (`node scripts/run-tests.mjs`)

**SUÍTE OK em 96,5 s** — 6 etapas passaram.

| Etapa | Resultado | Evidência |
|---|---|---|
| `build` (9 patches, hash da v15 conferido) | PASS (0,4 s) | `reports/build.json` |
| `extract-media` (6 GIFs) | PASS; 6/6 decodificam, 352×352, 12 quadros | `reports/media-original.json` |
| `audit-897` | PASS; integridade ok, 0 divergências; 2 lacunas de instrução | `reports/auditoria-897.json` |
| `unit` (`node --test tests/unit.test.mjs`) | PASS 5/5 | saída da suíte |
| `e2e-chrome` (`tests/e2e.mjs`) | PASS 9/9 | `reports/e2e.json`, `reports/shots/` |
| `cross-browser-edge` (`tests/cross-browser.mjs`) | PASS 2/2 | `reports/cross-browser.json`, `reports/shots/edge-*.png` |

### Casos unitários (5)

1. Build v15.1 presente, hash de saída confere, patches críticos aplicados e código antigo de falta removido.
2. Auditoria 897: contagens, status, lacunas e alertas.
3. CSV de controle: 897 linhas, IDs únicos, 4 disponíveis com arquivo/hash reais e 893 pendentes.
4. Mídia original: 6 GIFs 352×352, 12 quadros, decodificação/probe OK, hashes.
5. Rascunho Blender: 12 PNGs, `.blend`, GIF e relatório MCP com hashes/versões.

### Casos E2E Chrome (9)

1. **Smoke offline desktop**: título v15.1, ausência de recursos HTTP, console/página sem erros, WebGL ativo/não perdido, mini 3D e diálogo ampliado abrindo, zoom e vista costas; `desktop-home.png`, `desktop-3d-dialog.png`.
2. **Calendário novo**: em 25/12/2026, nenhum dia vermelho de falta; dia 2 previsto azul, dia 25 previsto; marcar hoje como treinado → verde, `startedOn=2026-12-25`, schema 9, dias anteriores continuam azuis.
3. **Calendário legado**: estado sem `startedOn` com dia 09/12 concluído infere início; dias 11,14,16,18,21,23 previstos passados ficam vermelhos; dias antes do dia 9 e hoje não; dia 9 verde.
4. **Descanso**: inicia perto de 01:00, +15 s soma exatamente 15.000 ms em `state.end` e reflete na saída, persiste `startedOn`/`rests[0]`, fechar reduz para 2/3 e não cria faltas passadas.
5. **Treino completo**: sexta (Pernas e costas) mostra GIF 352×352; 6 séries com 40 kg × 12; troca para Puxada na polia após a 3ª; XP `60 XP`; celebração; histórico contém os dois exercícios e as cargas; calendário marca dia 25; recarga mantém estado/histórico.
6. **Modelos**: segunda 14/12 (Bíceps e tríceps) usa GIF masculino; trocar para Feminino muda o data URI do GIF (ambos 352×352), persiste após recarga.
7. **IMC**: 75,5 kg / 175 cm → `24,65`, “Faixa adequada”; histórico com `75,5 kg` e `IMC 24,65`; link ABESO; entrada inválida mostra erro e não adiciona registro; recarga mantém histórico.
8. **Biblioteca**: `897 de 897`, 20 itens, página `1 / 45`; busca “Rosca com halteres” reduz a lista e encontra o card; animação inline carrega GIF 352×352; filtro Músculo=Bíceps reduz sem zerar; “Próxima” vai para `2 / 45`; busca inexistente mostra “Nenhum resultado” e `0 / 0`; limpar filtros restaura 897.
9. **Mobile 390×844**: sem overflow horizontal no treino, calendário dentro de 390 px, biblioteca sem overflow, console sem erros.

### Edge (2)

- **edge-desktop** (1440×1000, offline): título, modal, WebGL ativo e sem erro, sem overflow, biblioteca 897, calendário abre, sem recursos externos, sem erros; captura `edge-home.png`.
- **edge-mobile** (390×844, offline): mesmo fluxo sem overflow; captura `edge-mobile-home.png`.

## Capturas de revisão visual (`node tests/screenshots.mjs`)

Geradas capturas sem relógio falso, offline: `reports/shots/desktop-home.png`, `calendar.png`, `library.png`, `imc.png`, `mobile-home.png`, `mobile-calendar.png`, `mobile-library.png`, além das capturas de Edge e do 3D. Todas foram inspecionadas pelo menos uma vez. Observações:

- Layout escuro/identidade laranja preservados; no desktop o conteúdo fica em coluna central ~500 px; no móvel ocupa a largura com margens.
- Barra inferior fixa (`#dock`) sobrepõe conteúdo durante a rolagem, mas `main` tem `padding-bottom: 105px`; comportamento preservado da v15.
- Calendário novo: dias previstos azuis, descanso branco, nenhum vermelho artificial; dia atual com contorno laranja.
- Biblioteca: busca, filtros e cartões legíveis; apenas 4 exercícios exibem “Animação”.
- IMC: resultado e histórico claros, aviso de limitações e links ABESO/MS visíveis.
- Home mobile: 3D e GIF lado a lado permanecem legíveis em 390 px.

## Revisão específica de mídia

- 6/6 GIFs originais: ffprobe + ffmpeg sem erros; folha de contato conferida (`reports/gifs-contact.png`, fora do Git).
- Rascunho Grease Pencil: 12 frames 352×352; folhas `reports/arm-circles-draft-12.png` e `arm-circles-draft-strip.png` conferidas; loop visualmente contínuo.
- GIF do rascunho validado por ffprobe: 12 quadros, 352×352, `avg_frame_rate 25/2`.

## Não testado / limitações honestas

- Não testado em Firefox ou Safari, nem em aparelhos físicos (apenas viewport móvel em Chromium).
- Som não foi ouvido em teste automatizado (o teste desmarca “Som” para evitar bloqueio de áudio headless); o código de áudio foi preservado sem alterações.
- Rotação 360° por arraste, clique em músculo, isolamento e foco muscular no 3D não têm testes E2E dedicados; foram preservados e a renderização/zoom/vista costas foram exercitados.
- OpenPencil não foi testado porque o app desktop não estava conectado.
- Não há teste humano de acessibilidade (leitores de tela, contraste em todos os temas) nem revisão profissional de anatomia/instruções.
- Os 893 exercícios sem animação não têm GIF para testar; o rascunho Grease Pencil não está integrado.

## Atualização v21 (26/12/2026) — troca, carga/repetições, histórico, cancelamento, preview, professor e curadoria

- `node scripts/build-v21.mjs`: build offline v21 gerado.
- `node --test tests/engine-v21.test.mjs`: 15/15 PASS (alternativas atuais, filtros de equipamento/limitação, fallback, cobertura dos planos e curadoria de personal trainer com âncoras modernas).
- `node tests/e2e-v21.mjs`: 23/23 PASS em Chrome real (troca antes da 1ª série, persistência, resumo, ausência de alternativa compatível, chips de carga, grade 1–30 com histórico pré-indicado, limpeza só do exercício, apagar histórico, hover de 1 s com GIF, cancelamento com confirmação/falta, professor com painel/alunos/treino/XP/emblemas/perfil público/login e rótulos internos removidos).
- Regressão do botão duplicado: com sessão em andamento no dia selecionado, `#activeBanner [data-action="continue-session"]` existe (1) e `#dayDetails [data-action="continue-session"]` não existe (0); a nota do card aponta para “Continuar treino” no aviso superior. O teste “treino” cobre o caso após voltar ao calendário.
- O print com “Anatomia · Masculino · Feminino” era DOM antigo da aba aberta antes do rebuild: o arquivo servido em `http://127.0.0.1:8766/dist/KRATEUS-FIT-v21.html` e o build têm 0 ocorrências de `.anatomy-seg/#anatMale/#anatFemale`; após recarregar a aba real, o cabeçalho ficou “KRATEUS FIT · 90 XP · Sair”, com 1 botão “Continuar treino” apenas no aviso superior e 0 no card do dia.

## Atualização v21 (26/12/2026) — conta local, onboarding, início por dia selecionado e Kettlebells 2D

- `node scripts/build-v21.mjs`: PASS; `dist/KRATEUS-FIT-v21.html` com 77.921.345 bytes, `catalogCount: 743`, `totalGifExercises: 743`, `internetGifCount: 740`, `overriddenApprovedCount: 1`, `internetGifMissing: 0`.
- `node tests/engine-v21.test.mjs`: 15/15 PASS; o caso novo cobre `planFromOnboarding` (mulher/glúteos → divisão feminina + ênfase; homem → divisão masculina; mulher/emagrecer → divisão feminina sem ênfase; fallback determinístico).
- `node tests/e2e-v21.mjs`: 23/23 PASS em Chrome real. Casos novos/atualizados:
  - conta local por CPF (validação de CPF, senha mínima, confirmação, hash SHA-256 sem senha em texto puro), onboarding mulher/glúteos, plano no calendário, início de treino em dia futuro selecionado, Sair, login com CPF formatado, sessão retomada e persistência após recarregar; mobile 390×844 sem overflow em cadastro/onboarding;
  - conta local por e-mail e por usuário (login sem diferenciar maiúsculas); no perfil homem o objetivo “Glúteos e pernas em destaque” fica oculto e o objetivo volta para “Ganhar massa muscular”;
  - cabeçalho sem `#anatMale/#anatFemale/.anatomy-seg`; `anatomyModel` segue o perfil e não muda ao ajustar a divisão para feminina;
  - futuro previsto e descanso opcional escolhido exibem “Iniciar treino”; escolher sugestão de descanso não inicia sozinho;
  - biblioteca: Kettlebell Halo (480×480), Halo with Overhead Extension (352×352) e Overhead Triceps Extension (352×352) carregam GIF 2D em `data:image/gif` e os cartões não exibem brickgym/vídeo 3D.
- Manifesto `data/gifs-internet.json`: `internetVideoGif: 0`, `internet2dGif: 3`; CSV atualizado nas 3 linhas Kettlebell.
- Capturas de revisão visual em `reports/v21-auth/` (criar conta, onboarding desktop/mobile, calendário mulher/homem, dia selecionado, execução, login), sem erros de console.
- Limitações: conta local única por navegador, sem backend, sem recuperação de senha e sem sincronização; o teste de autenticação usa Web Crypto (`crypto.subtle`) do Chrome/Edge offline. O Kettlebell Halo da ExerciseGIF tem marca-d'água (licença comercial não adquirida) e as ilustrações PasteLift não declaram licença de imagem; ambos ficam para uso local acadêmico sem redistribuição.

## Atualização v21 (26/12/2026) — Estrada de Conquistas, perfil, 100 títulos e ranking por CPF

- `node scripts/build-v21.mjs`: PASS; build com `src/v21/titles.js` embutido (`titlesChars`), 743 exercícios e 743 GIFs.
- `node tests/engine-v21.test.mjs`: 15/15 PASS (mantém curadoria/planos e alternativas; o caso de onboarding continua coberto).
- `node tests/rank-api.test.mjs`: 1/1 PASS — CPF inválido/duplicado, cadastro sem CPF/senha em texto puro no SQLite ou nas respostas, login com senha errada/certa, token antigo invalidado, sync de XP/streak/título, título bloqueado rejeitado, ranking sem CPF/senha, empate/ordem, perda de 20 pts por dia inteiro sem treino (piso 0), desconto mantido ao voltar e XP novo somado.
- `node tests/profile-ranking.mjs`: 1/1 PASS em Chrome real com o servidor local — cadastro por CPF com nome/sobrenome registra no servidor automaticamente e não guarda CPF/senha em texto puro no `localStorage`; onboarding; perfil com 100 títulos; 26.000 XP desbloqueia 42 títulos e mostra “Próximo: Rainha da Flexão (faltam 500 XP)”; “Rei da Flexão” equipado aparece no perfil e no ranking (`#1`, 26.000 pts); recarga mantém; Sair/Entrar com CPF + senha restaura token/ranking; `/api/ranking` não expõe CPF. Captura: `reports/profile-online.png`.
- `node tests/e2e-v21.mjs`: 23/23 PASS em Chrome real; casos novos:
  - “Estrada de Conquistas com ofensiva, baú resgatável, XP e persistência”: 5 treinos concluídos → `#streakText` “🔥 5”, Semana 2 de 4, 1 semana concluída, 2 nós concluídos, 1 baú liberado, 8 bloqueados; baú não soma XP sozinho; “Resgatar +50 XP” → 1.050 XP, nó `is-claimed`, toast e persistência após reload.
  - “quinto treino libera o Baú da Semana 1”: ao concluir o 5º treino a tela de treino concluído mostra o gancho do baú; abrir “Ver progresso” exibe o baú resgatável e o resgate soma +50 XP (1.000 → 1.050).
  - Perfil e Estrada no mobile 390×844 sem overflow; 100 títulos no perfil; cadastro por CPF sem CPF nem máscara no estado local/login/perfil/ranking; apagar histórico zera XP, baús, título equipado e (online) ranking/título.
- Capturas: `reports/v21-auth/12-estrada-conquistas.png` (estrada/baú/semanas), `reports/profile-online.png` (perfil, ranking e títulos).
- Limitações: ranking é API local HTTP; o servidor valida CPF/senha/título e formato do XP, mas confia no XP enviado pelo app; histórico de treinos não sincroniza entre dispositivos; sem recuperação de senha. O modo offline (file:// ou servidor estático) mantém estrada/perfil/títulos e informa que o ranking online está indisponível.
- Revisão visual/UI (26/12/2026): 15 capturas em `reports/v21-ui/` (cadastro, onboarding, home, progresso, perfil, plano, biblioteca, IMC e execução em desktop; cadastro, onboarding, home, progresso, perfil e execução em mobile 390×844), sem erros de console. Ajustes aplicados após revisão: colunas do calendário/card do dia com altura igualada, cartões da estrada alinhados, CTA do baú no rodapé, dock de 5 abas em linha única no mobile, XP com separador de milhar, perfil offline sem aviso duplicado e checkbox de professor alinhado.
- `node scripts/prepare-deploy.mjs`: PASS; gerou `deploy/static` e `deploy/node` (zips inclusos). O pacote `deploy/node` foi iniciado com `DATA_DIR`/`KRATEUS_RANK_SECRET` temporários: `GET /api/health` → 200, `GET /` → 200 com HTML contendo títulos e Estrada, `POST /api/register` → 201 com token e banco criado em `DATA_DIR` sem CPF na resposta; o pacote estático é o mesmo HTML único validado offline nos testes E2E.
- Microsoft Edge (smoke offline em `reports/_edge-smoke.mjs`): desktop e mobile 390×844 sem erros de console/overflow; Estrada (4 semanas, 12 nós, 1 baú liberado), perfil com 100 títulos, XP `26.000 XP`, ofensiva `🔥 5` e barra inferior com 5 abas visíveis em linha única (44 px de altura).

## Atualização v21 (26/12/2026) — login primeiro, sem autodeclaração e admin/staff definindo professores

- `node tests/rank-api.test.mjs`: **1/1 PASS**, agora também com servidor admin: `/api/admin/login` valida a conta staff; aluno recebe `403` em `/api/admin/users` e `/api/admin/role`; admin lista usuários sem CPF/senha; admin promove `student → teacher` e remove `teacher → student`; admin não é rebaixado; `/api/login` devolve `role` atualizado; `role` enviado no `/api/sync` é ignorado.
- `node tests/admin-teacher.mjs`: **1/1 PASS** em Chrome real com servidor local e admin configurado — primeira tela é **Entrar na sua conta** (`#loginForm` visível, `#signupForm` oculto, link “Criar conta”); `#signupTeacher` não existe; conta staff/admin criada via cadastro com login `admin` entra direto no **Painel administrativo** e lista usuários; candidato por CPF nasce `student` e não vê abas Professor/Admin; admin promove Carlos a `teacher` no painel; Carlos entra novamente e o servidor devolve `role: teacher`, abrindo o painel do professor (`#teacherView`, `#navTeacher` visível, `#navAdmin` oculto). Capturas: `reports/admin-painel.png` e `reports/professor-promovido-pelo-admin.png`.
- `node tests/e2e-v21.mjs`: **23/23 PASS** em Chrome real — caso de cadastro agora valida login como primeira tela, erro genérico sem conta, “Criar conta” só ao clicar, “Voltar para entrar”, ausência de recuperação e de checkbox de professor; caso do professor usa conta com papel `teacher` definido pelo admin e valida painel, alunos, treino, XP/emblemas, perfil público e login.
- `node tests/profile-ranking.mjs`: **1/1 PASS** adaptado ao fluxo login-primeiro + link “Criar conta”.
- `node tests/engine-v21.test.mjs`: **15/15 PASS** (sem regressão).
- Fluxo local verificado no navegador: `http://127.0.0.1:8770/` abriu em “Entrar na sua conta”; a conta staff `admin`/Administrador Krateus foi criada e caiu no Painel administrativo com `role: admin`, token do servidor e lista de usuários; sem CPF na interface.
- **Mostrar/ocultar senha e login em navegador novo (26/12/2026)**: `tests/e2e-v21.mjs` valida o botão “Mostrar” no login (tipo `text`, rótulo “Ocultar”, `aria-pressed=true`, volta a `password` e “Mostrar” ao ocultar, e reset ao trocar de formulário); `tests/admin-teacher.mjs` valida login **sem conta local** em contexto novo: staff `admin` entra pelo `/api/admin/login` e abre o Painel administrativo; CPF promovido a professor entra pelo `/api/login` e abre o painel do professor sem precisar de cadastro local prévio. Motivo do problema relatado: a aba antiga `http://127.0.0.1:8766/...` é outro servidor estático/origem, sem a conta local nem `/api`; as abas foram redirecionadas para `http://127.0.0.1:8770/` e o login `admin` com a senha staff definida no servidor foi testado com sucesso no navegador real (com “Mostrar” exibindo a senha digitada).

## Atualização v21 (26/12/2026) — entrada KRATEUS FIT, tela de carregamento e card do link

- `node tests/engine-v21.test.mjs`: **15/15 PASS** (sem regressão).
- `node tests/e2e-v21.mjs`: **24/24 PASS** em Chrome real, incluindo o caso de entrada: `#splash` presente com `aria-label` e escondida após o carregamento; HTML/entrada sem “Crateús Academia”/“KRATEUS ACADEMIA”; título/metatags/splash/entrada sem “grátis” ou “personal”; hero só com marca **KRATEUS FIT** e CTA **COMEÇAR AGORA** (sem selo, “SEU TREINO”, “EVOLUÇÃO”, 743, professor, anatomia, números ou badges); CTA abre o cadastro e foca `#signupName`; `.gate-woman` presente com duas artes WebP distintas e animação `gate-flex` de 3.2s; no mobile 390×844 o hero e o CTA ficam visíveis sem overflow horizontal. A arte de entrada é atleta **mulher** (`assets/brand/hero-entry.webp` + `hero-entry-flex.webp`) e o card social (`assets/brand/social-card.jpg`, 1200×630) usa a arte base com “TREINO INTELIGENTE.”.
- Revisão visual em desktop 1440×900 e mobile 390×844: splash mostra logo/anel/barra; entrada desktop com atleta à esquerda, marca/CTA no canto superior esquerdo e painel de login separado à direita; mobile com atleta no topo, CTA em largura total e card abaixo; zero erros de console e zero overflow horizontal.
- `node scripts/make-social-card.mjs`: gera `assets/brand/social-card.jpg` (1200×630, ~134 KB).
- `node scripts/prepare-deploy.mjs`: PASS; `deploy/static` e `deploy/node` incluem `social-card.jpg` e o `rank-server` serve `GET /social-card.jpg` (200, `image/jpeg`).

## Atualização v21 (26/12/2026) — logo KRATEUS FIT metálico com reflexo animado

- Revisão visual do logo (recortes em 100%, 65%, 35% e 0% da animação e splash): KRATEUS em Impact itálico prata/azul, FIT em laranja/dourado, palavras separadas com gap e banda de luz branca atravessando as letras (`logo-sheen`, 3,6s); no splash o reflexo aparece no centro de “KRATEUS” e em “FIT”; card social com o mesmo logo em gradiente estático.
- `prefers-reduced-motion`: reflexo do logo fica estático em `background-position:50% 0`.

## Atualização v21 (26/12/2026) — remoção de “personal grátis” e atleta animada

- `node scripts/build-v21.mjs`: PASS; embute `hero-entry.webp` (95.512 bytes) e `hero-entry-flex.webp` (90.766 bytes) no CSS, além de validar ambos como WebP.
- Revisão visual desktop 1440×900 e mobile 390×844: entrada só com **KRATEUS FIT** + **COMEÇAR AGORA** + atleta mulher; sem selo, sem “personal/grátis”, sem overflow; crossfade alterna a pose normal e o bíceps flexionado com o halter mais alto; card social com “TREINO INTELIGENTE.” e sem “grátis/sem mensalidade”. Zero erros de console.
- `node tests/e2e-v21.mjs`: **24/24 PASS** (caso de entrada atualizado: título **KRATEUS FIT — Musculação e Treino**, metatags/splash/entrada sem “grátis” ou “personal”, animação `gate-flex` 3.2s com duas artes distintas, CTA e mobile).
- `node scripts/make-social-card.mjs`: gera `assets/brand/social-card.jpg` (1200×630, 131.352 bytes).
- `node scripts/prepare-deploy.mjs` e smoke do pacote Node: `GET /` 200 (74,5 MB, título novo, splash presente, sem marca antiga), `GET /social-card.jpg` 200 `image/jpeg`, `GET /api/health` 200.

## Atualização v21 (26/12/2026) — artes da atleta fora do KRATEUS FIT, entrada em luz/energia e logo corrigido

- Artes da atleta e prévias movidas para `C:\Users\User\Documents\Projetos\_backups\CrateusAcademia-pre-v21-20261225-211945\artes-atleta` (`hero-entry.webp`, `hero-entry-flex.webp`, `social-card.jpg` antigo, `preview/` com GIF `entrada-mulher.gif`, frames, capturas e scripts de captura); removidas de `assets/brand` e do Git do KRATEUS FIT.
- Revisão visual desktop 1440×900 e mobile 390×844: entrada sem imagens de atleta (`#authView img` = 0, `.gate-woman` = 0, overflow = 0), fundo `gate-fx` com grade animada, feixes e orbe; logo com gap de ~8 px entre KRATEUS e FIT, KRATEUS prata/azul e FIT laranja vivo com `logo-sheen`; nenhum erro de console. Card social novo em `assets/brand/social-card.jpg` (1200×630, tipográfico, sem atleta).
- `node scripts/build-v21.mjs`: PASS sem embutir WebPs da atleta.
- `node tests/e2e-v21.mjs`: **24/24 PASS** (entrada valida ausência de `hero-entry`/`.gate-woman`, `gate-fx` com `gate-grid-move`/`gate-beam-a`/`gate-beam-b`/`gate-orb`, logo com gap entre 6 e 9 px e reflexo `logo-sheen`).
- `node tests/engine-v21.test.mjs`: **15/15 PASS**; `rank-api` **1/1**, `profile-ranking` **1/1**, `admin-teacher` **1/1**.
- `node scripts/prepare-deploy.mjs` e smoke do pacote Node: `GET /` 200, `GET /social-card.jpg` 200 `image/jpeg`, `GET /api/health` 200; site local em `http://127.0.0.1:8770/`.

## Atualização v21 (27/12/2026) - mobile compacto, revelação progressiva, dock centralizado e texto branco

- Em `@media(max-width:730px)` o layout ficou compacto: cabeçalho, cards, login/cadastro/onboarding, calendário (células 40px, legenda/mês menores), card do dia, execução (palco e formulário), IMC, biblioteca e diálogos com paddings/fontes reduzidos; `#dock` mais baixo (ícones 28px, 26px em ≤360px, fonte 10px) e centralizado (`left:0;right:0;transform:none`, abas `flex:1 1 0`, ícones `margin:0 auto`, rótulos centralizados).
- Revelação progressiva: `<details>` recolhidos por padrão para `authMore` (“Sobre esta conta”), “Depois do cadastro”, `calHelp` (“Regras do calendário”), `dayHelp` (“Como funciona o treino semanal”) e `imcHelp` (“Entenda o IMC e referências”); `nextCard` (“Próximos treinos”) é `<details open>` no desktop e fechado no mobile por `matchMedia('(max-width:730px)')`.
- Texto branco em superfícies laranja/amarelo: `button.primary`, `.gate-cta`, `#cheer`, `.splash-ring span`, trail dots ativos, avatar de perfil e 1º lugar do ranking; gradiente `#b84700 → #c45600` e `text-shadow` para legibilidade (contraste com branco ≳4,5:1).
- `node tests/e2e-v21.mjs`: **24/24 PASS**, incluindo novas asserções: CTA e botão laranja com `color:rgb(255,255,255)`, `authMore` fechado/abrindo no mobile, célula do calendário ≤42px, `nextCard`/`calHelp`/`dayHelp` fechados no mobile, abertura de Próximos treinos e centralização matemática da barra/ícones/rótulos. Capturas em `reports/_ui-review/40`–`46` (console limpo).

## Atualização v21 (27/12/2026) - ícones, centralização, mobile sem scrollbar e repetições personalizadas

- Dock inferior recebeu ícones SVG e layout centralizado (ícone acima do rótulo) nas 7 abas; Som ganhou ícone; hero/logo/CTA centralizados no mobile; títulos, lead, troca de formulário e nota de conta centralizados nos cartões de auth/onboarding; `day-actions` e chips de carga centralizados.
- Mobile (`max-width: 730px`): barra de rolagem escondida em todos os elementos (`scrollbar-width:none`, `::-webkit-scrollbar{display:none}`) e `overflow-x:hidden`, mantendo rolagem por toque.
- Repetições: bloco **Mais usados** dinâmico com 4 atalhos (padrão 8/10/12/15, reordenados pelo histórico de séries + última repetição), bloco **Personalizado** com − / + e valor central (1–999) e botão laranja **Grade 1–30** que abre/fecha a grade completa (30 botões; 10 colunas desktop, 6 mobile). Botões ativos laranja com texto branco. Corrigido o `<output>` que herdava 200×200px do cronômetro antigo.
- `node tests/e2e-v21.mjs`: **24/24 PASS** com novas asserções de ícones no dock, 4 atalhos mais usados, grade recolhida/aberta com 30 opções, botões −/+, reordenação dinâmica (12/10/8/15) e “Mais cargas”. `engine 15/15`, `rank-api 1/1`, `rank-api-security OK`, `profile-ranking 1/1`, `admin-teacher 1/1`; capturas em `reports/_ui-review/30`–`34`.
- **Ícones do dock/som gerados no Nano Banana (Gemini, navegador autenticado) em 27/12:** 8 WebP originais em `assets/brand/ui/` (`nav-home`, `nav-library`, `nav-anatomy`, `nav-imc`, `nav-profile`, `nav-teacher`, `nav-admin`, `icon-sound`), refinados em **256×256** a partir das artes de 1024×1024 (recorte central de 488px, downscale de alta qualidade, sem o upscale da versão 128px). `scripts/build-v21.mjs` embute cada um como data URI via `/*__ICON_*__*/`; o dock renderiza `<img class="dock-ico">` com 34px (30px em ≤480px) e o Som com 24px. Capturas novas em `reports/_ui-review/35`–`39` (desktop 1440×950, mobile 390×844 e zoom do dock em DSF 3; `errors=0`, ícones com `naturalWidth=256`). Suíte completa (engine 15/15, rank-api 1/1, rank-api-security OK, e2e 24/24, profile-ranking 1/1, admin-teacher 1/1) executada após a troca.

## Atualização v21 (27/12/2026) - Leis de UX (laws-of-ux) aplicadas

- `node tests/e2e-v21.mjs`: **24/24 PASS** com novas asserções: biblioteca com 2 selects primários e `<details id="advancedFilters">` recolhido/abrindo; 14 atalhos de repetição; “Mais cargas” abre/fecha e expõe 100 kg; ordem CTA antes da lista e barra sticky.
- `node tests/profile-ranking.mjs`: **1/1 OK**; `tests/admin-teacher.mjs`: **1/1 OK**; `tests/engine-v21.test.mjs`: **15/15**; `tests/rank-api.test.mjs`: **1/1**; `tests/rank-api-security.test.mjs`: **OK**.
- Capturas da revisão após ajustes: `reports/_ui-review/20-signup-desktop.png`, `21-home-desktop.png`, `22-exec-desktop.png`, `23-exec-desktop-more.png`, `24-lib-desktop.png`, `25-lib-open-desktop.png`, `26-home-mobile.png`, `27-exec-mobile.png`; console sem erros; sem overflow em 390×844.
- `build-v21` e `prepare-deploy` regenerados.

## Atualização v21 (27/12/2026) - melhorias de UI/UX da revisão como usuário

- Revisão visual em Chrome real (1440×950 e 390×844, `file://`): capturas em `reports/_ui-review/01`–`14`. Problemas encontrados: cabeçalho da execução ficava fora da tela ao iniciar o treino (scroll ia para `#execContent`); CTA de iniciar treino ficava abaixo da lista de exercícios no celular; lista de 100 títulos sem busca/filtro; texto técnico na biblioteca.
- Correções: barra `.exec-top` sticky + `window.scrollTo(0,0)` ao renderizar execução; `.day-actions` antes da lista de exercícios; busca e filtros de títulos no perfil com contador; dica amigável na biblioteca.
- Testes: `tests/e2e-v21.mjs` **24/24 PASS** (novas asserções: `.exec-top` com `position: sticky`; `.day-actions` antes de `.session-preview`); `tests/profile-ranking.mjs` **1/1 OK** (filtros Todos/Desbloqueados/Bloqueados, contador, busca “flexão”, busca sem resultado e reset); `engine 15/15`, `rank-api 1/1`, `rank-api-security OK`, `admin-teacher 1/1`; `build-v21` e `prepare-deploy` regenerados.

## Atualização v21 (27/12/2026) - segurança do servidor, XP por eventos e limpeza do Pages

- `node tests/engine-v21.test.mjs`: **15/15 PASS**.
- `node tests/rank-api.test.mjs`: **1/1 OK** atualizado para eventos idempotentes de XP (`set` +10, `bonus` +20, baús 50/75/100/150), rejeição de evento inválido e confirmação de que `xp` solto no corpo é ignorado.
- `node tests/rank-api-security.test.mjs`: **OK** cobrindo logout/revogação, token expirado, rate limit 429, repetição de evento sem somar XP, reset limpando eventos e troca de admin por ambiente (admin antigo rebaixado e sem token; sem admin configurado nenhum admin permanece).
- `node tests/e2e-v21.mjs`: **24/24 PASS**.
- `node tests/profile-ranking.mjs`: **1/1 OK** com lotes de eventos validados até 26.000 XP e teste de navegador novo: XP e título equipado vêm do servidor (hidratação) e CPF continua só como hash local.
- `node tests/admin-teacher.mjs`: **1/1 OK**, incluindo conta staff local com hash de senha antiga entrando com a senha atual do servidor.
- Verificação manual no navegador local (`http://127.0.0.1:8770/`): login `admin` com a senha local nova entra no Painel administrativo; conta local simulada com hash antigo entra com a senha nova; console sem erros.
- **Revisão de uso (QA) com servidor temporário e Chrome real**: cadastro por CPF + onboarding + 5 treinos concluídos em datas futuras (04–08/01/2027), XP/eventos sincronizados a cada treino, baú da Semana 1 resgatado (+50 XP validado no servidor), título `t001` equipado e refletido no ranking, logout revogando token e novo login preservando XP, apagar histórico online zerando servidor sem ressuscitar XP, mobile 390×844 sem overflow — 6/6 PASS, console limpo.
- **Bugs encontrados e corrigidos na revisão**: (1) conta admin local com senha antiga entrava no painel sem token quando o hash local ainda batia mas o servidor recusava — agora o login admin exige confirmação do servidor e mostra erro claro; (2) reset online com falha de rede ressuscitava XP antigo na sincronização seguinte — agora `pendingServerReset` mantém o reset pendente e o aplica quando a rede volta (`tests/profile-ranking.mjs` cobre com rota abortada); (3) eventos pendentes agora vão em lotes de até 200 por sync.
- **Revisão de segurança da senha (27/12/2026)**: `tests/rank-api-security.test.mjs` cobre também política de senha (8–128, letra+número, sem controle), injeção SQL/shell/HTML em cadastro/login/admin login tratada como dado (sem autenticar, sem refletir senha, tabelas intactas), nome com HTML recusado, lockout de conta após 8 erros (429 + Retry-After 600) e cabeçalhos `X-Frame-Options`/`Referrer-Policy`. `tests/e2e-v21.mjs` valida a mensagem de mínimo 8 caracteres no cadastro.
- GitHub Pages: branch `gh-pages` apagada (local/remota), Pages desativado (`has_pages=false`), homepage limpa, URL pública retorna 404; pacote `deploy/static` local regenerado.
- Inicializador local: `C:\Users\User\AppData\Local\KrateusFit\iniciar.ps1` lê a senha de `admin.secret` (DPAPI CurrentUser); script sem senha em texto puro; atalhos da Área de Trabalho e Startup testados por linha de comando (iniciar, idempotência e auto-reparo de servidor antigo).

## Atualização v21 (26/12/2026) - login com senha staff atualizada e Pages estático

- Diagnóstico: o login em conta local antiga comparava apenas o hash local; depois de rotacionar a senha staff no servidor, a senha nova era recusada com “CPF, usuário, e-mail ou senha inválidos.” antes de chamar a API. No GitHub Pages estático o POST `/api/admin/login` retorna 405 (não há API Node), caindo no mesmo erro genérico.
- Correção: na conta local com login correspondente e hash divergente, o app valida a senha nova no servidor, atualiza salt/hash local e entra; no host estático sem `/api`, mostra aviso para criar conta local.
- `node tests/admin-teacher.mjs` cobre a conta staff local com hash antigo e a senha atual do servidor; suíte completa reexecutada (engine 15/15, rank-api 1/1, e2e 24/24, perfil 1/1, admin 1/1).

## Atualização v21 (26/12/2026) - correção do logo cortado (entrada e splash)

- Diagnóstico: com `background-clip: text`, o gradiente só pinta dentro da caixa do span; as letras itálicas do Impact ultrapassavam essa caixa na base e nas laterais, deixando o logo com aspecto cortado na entrada e na tela de carregamento.
- Correção: `line-height: 1` em `.gate-logo`/`.splash-logo` e `padding: .08em .14em` com margens negativas equivalentes em `.logo-krateus` e `.logo-fit`; mesma proteção no logo do card.
- Conferência visual com capturas 2× (desktop 1440×900 e mobile 390×844): `reports/_logo-bug-desktop-entry.png`, `_logo-bug-mobile-entry.png`, `_logo-bug-desktop-splash.png`, `_logo-bug-mobile-splash.png`; letras completas, sem corte, sem overflow horizontal; card social regenerado (1200×630).
- `node tests/e2e-v21.mjs`: **24/24 PASS** com novas asserções de padding (`> 0`) e `line-height ≥ font-size` no logo; `engine 15/15`, `rank-api 1/1`, `profile-ranking 1/1`, `admin-teacher 1/1`; deploy regenerado e smoke `200`.
