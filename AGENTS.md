# AGENTS.md — regras permanentes para continuidade (OpenCode e ChatGPT)

Leia este arquivo, `README.md`, `docs/DECISOES-E-LACUNAS.md` e `docs/MIDIA.md` antes de qualquer alteração. O projeto é a continuação do KRATEUS FIT / Krateus Academia; não reconstrua nem descarte funcionalidades aprovadas.

## 1. Produto e idioma

- Identidade **KRATEUS FIT**, interface 100% em português brasileiro, responsiva.
- Preserve mascotes gorila masculino e feminino, seleção de modelo/perfil existente, calendário mensal, treino do dia, biblioteca de 897 exercícios, IMC com histórico, XP, celebrações sonoras, cronômetro de descanso, histórico de cargas e repetições.
- Preserve dados locais (`localStorage` chave `kfsetsV8`) e faça migrações aditivas sem perda. Nunca renomeie/apague campos sem migração e backup.
- O HTML entregue deve continuar funcionando como **arquivo único offline** em Chrome/Edge, desktop e celular, com mídias embutidas somente quando houver autorização.
- Não invente recursos, traduções, instruções ou aprovações. Não declare concluído o que não foi conferido.

## 2. Hierarquia de fontes e anatomia aprovada

- Identifique a versão mais recente real antes de editar. Prioridade: v21/v20/v17 (ou equivalente aprovado). A v15 é apenas fallback.
- **Se faltar a v17/v20/v21, peça os arquivos ao usuário antes de substituir a anatomia aprovada.** Enquanto faltarem, preserve a v15 e registre a lacuna; não apresente a v15 como anatomia final aprovada.
- Preserve a anatomia estática aprovada: modelos masculino e feminino, posição anatômica fixa, rotação 360°, vistas frontal/traseira/laterais, zoom, transparência, isolamento, nomes de músculos em português, principais em vermelho e secundários em laranja, sem roupas ou detalhes íntimos.
- Não crie movimentos 3D. Não reintroduza visualizador 2D no lugar do 3D. Não adicione visualizador 3D à biblioteca. GIF de execução é separado do visualizador anatômico.
- A v15 atual tem controles 3D com WebGL; o diálogo ampliado usa paleta de várias cores para secundários. Isso não foi alterado por falta da referência aprovada v17+. Verifique e corrija somente com a fonte aprovada/confirmada.
- Estado atual: a v15 está em `sources/original/KRATEUS-FIT-v15.html` (imutável, fora do Git) e o build em `dist/KRATEUS-FIT-v15.1.html`.

## 3. Calendário, sequência e IMC

- Cores do calendário: **verde** concluído; **vermelho** falta somente em treino previsto passado; **amarelo** em andamento; **branco** descanso; **azul** previsto.
- Nunca marque datas anteriores ao início do plano como falta. O início é `state.startedOn` (primeiro dia concluído/início da sessão; inferido para dados legados). Marcar dia, iniciar descanso ou salvar série deve definir `startedOn` se ainda não existir.
- A sequência deve respeitar dias de descanso e ignorar dias planejados antes de `startedOn`.
- Prévia do dia deve funcionar por mouse, toque e foco de teclado.
- IMC: peso e altura, cálculo kg/m², histórico, classificação adulta e faixas por idade, aviso de limitações e link de referência ABESO (`https://abeso.org.br/calculadora-imc/`). Não faça diagnóstico médico.

## 4. Catálogo e mídia (prioridade)

- Audite os **897 IDs**, nomes, músculos, equipamentos, instruções e mídia em cada lote. CSV, catálogo da v15 e SQLite devem bater.
- Preserve os **4 GIFs originais aprovados** (Rosca com halteres, Prensa de pernas, Tríceps na polia, Puxada na polia com pegada aberta — 6 arquivos com variantes em dois exercícios). Eles estão extraídos byte a byte em `assets/originals/gifs/`.
- Para novos GIFs, priorize mídia da internet **com permissão de uso comprovada** e integração offline. Registre por exercício: URL, licença, atribuição, restrições comerciais, correspondência com o movimento, caminho e SHA-256.
- Não compre acervos nem gaste créditos sem autorização explícita. Para geração de imagens, o responsável autorizou (26/12/2026) usar **ChatGPT e Nano Banana (Gemini)** pelo navegador autenticado; sempre que precisar gerar imagem, use essas ferramentas, e não outros geradores (como o MCP `imagegen`) sem autorização explícita.
- **Licença de código não é licença de imagem.** `free-exercise-db` tem dados sob Unlicense, mas o próprio README exclui as imagens; `hasaneyldrm/exercises-dataset` tem mídia © Gym visual. Nenhum dos dois foi baixado para o projeto.
- Não use GIFs genéricos para exercícios diferentes. Corrija vínculos, enquadramento, proporção e arquivos corrompidos.
- Se não houver mídia adequada, produza animação 2D quadro a quadro com Blender MCP/Grease Pencil (ou ChatGPT/Nano Banana pelo navegador, preferência autorizada pelo responsável): ilustração anatômica humana cinza, músculos ativos vermelhos, secundários laranja, fundo claro, sem roupa nem detalhes íntimos, equipamento correto, movimento contínuo. Não renderize personagens 3D no lugar dos GIFs.
- Confira visualmente início, meio e fim (movimento, equipamento, músculos). Valide decodificação, dimensões e número de quadros. Traduza integralmente para PT-BR sem inventar instruções. Identifique revisão profissional pendente.
- O CSV individual de controle é `data/controle-897.csv` (15 colunas: ID, status, origem, licença, atribuição, restrições, arquivo, SHA-256, correspondência, revisão, pendências). O original recebido fica em `sources/original/`.
- Trabalhe em lotes até cobertura real de 897, relatando bloqueios. Estado atual: 4 exercícios com GIF aprovado, 893 pendentes; rascunho Grease Pencil `Arm_Circles` fora do HTML.

## 5. Engenharia e testes

- Separe fontes (`sources/`), assets (`assets/`), banco (`data/`), scripts (`scripts/`), testes (`tests/`), documentação (`docs/`) e builds (`dist/`). `builds/` está reservado, não usado nesta etapa.
- A v15 em `sources/original/` é imutável. Ajustes devem ser patches explícitos em `scripts/build.mjs`, validados por contagem de ocorrências e hash do manifesto. Não regrave a fonte.
- Toda lógica não trivial nova precisa de teste pequeno. Execute a suíte real e registre resultados; nunca alegue testes não executados.
- Suíte atual: `node scripts/run-tests.mjs` (build, extração de mídia, auditoria 897, unidade, E2E Chrome, Edge). Capturas: `node tests/screenshots.mjs`.
- Testar abertura offline em Chrome/Edge, desktop e celular, console limpo, WebGL, calendário, IMC, persistência, cronômetro, XP, filtros e GIFs.
- Regressões conhecidas: 2 exercícios sem instrução em inglês no SQLite (`Iron_Cross`, `Side_Jackknife`), 24 sem linhas de imagem, 38 alertas de imagem repetida. Não preencha com conteúdo inventado.
- Atualize `README.md`, `CHANGELOG.md`, relatórios e CSV sempre que mudar comportamento/mídia.

## 6. GitHub público

- Repositório: `ugabrielbento/krateus-academia`, **público**, branch `main`.
- `.gitignore` deve excluir credenciais/tokens, caches, dados pessoais, node_modules, builds com mídia embutida e qualquer arquivo sem direito de redistribuição.
- Mesmo em repositório público, não publique mídia sem direitos. Hoje ficam fora do Git: HTMLs com mídia, `dist/`, `assets/originals/`, `assets/generated/`, `.blend`, frames e capturas PNG.
- Preserve outros repositórios; nunca altere projetos existentes nem exponha segredos/tokens em logs, commits ou documentação. Senhas administrativas reais só existem em variáveis de ambiente do servidor, nunca em arquivos versionados.
- Use Git LFS apenas quando necessário e autorizado. Verifique a visibilidade pública e o conteúdo versionado antes do push e informe URL, branch e commit.
- Código e documentação sob licença MIT (`LICENSE`); dados do catálogo derivados de `free-exercise-db` sob Unlicense; mídias de terceiros continuam fora do Git e não são cobertas pela licença.
- GitHub não permite impedir clone/download de um repositório público: quem pode ver o código pode baixá-lo. Se o código precisar ficar oculto, use repositório privado e publique o site em um repositório público separado só com os arquivos do site.
- O app completo com mídias de terceiros roda somente localmente; não publicar HTML com mídias no GitHub Pages. A antiga branch `gh-pages` foi removida e o GitHub Pages foi desativado; a `main` contém só código, testes, docs e metadados.
- Servidor local: XP só aumenta por eventos idempotentes (`/api/sync` → `events`), tokens expiram em 30 dias e `/api/logout` revoga, há rate limit nas rotas de login/registro/sync, bloqueio de conta após 8 senhas erradas, senha de cadastro com 8–128 caracteres (letra+número, sem controle), `scrypt` é assíncrono e admin configurado por ambiente rebaixa admins antigos. Não voltar a aceitar `xp` solto do cliente nem interpolar senha/login em SQL/HTML/comando.

## 7. MCPs, Blender, OpenPencil e IA

- Nomes reais registrados no OpenCode: `codegraph` (não “CodeGrep”), `context7` (não “Context”), `serena`, `openpencil`, `imagegen`, `browse`, `rea` e `blender` (adicionado).
- Blender estável instalado em `C:\Users\User\Apps\Blender\blender-5.3.1-windows-x64\blender.exe` (5.3.1). Addon MCP for Blender 2.11 habilitado, listener apenas localhost:9876, sem exposição pública, telemetria desligada. Config em `C:\Users\User\.config\opencode\opencode.jsonc`, entrada `mcp.servers.blender`; backup foi criado.
- Use Blender MCP efetivamente para produção/edição 2D com Grease Pencil, composição e exportação de quadros. Script de referência: `blender/arm_circles_draft.py` (Grease Pencil v3: `bpy.data.materials.create_gpencil_data`, `layer.use_lights=False`, `fill_id` único por preenchimento, câmera ortográfica em XZ).
- O addon permite executar Python arbitrário no Blender; mantenha o listener em loopback e salve o trabalho antes de operações destrutivas. Evite remover datablocks de Grease Pencil em uso; causou fechamento do Blender durante sondas iniciais.
- OpenPencil serve para revisar o design existente, não para substituí-lo indiscriminadamente. Nesta etapa o app não estava conectado; a revisão de design pelo OpenPencil continua pendente. Não inicie o app à força quando a ferramenta pedir intervenção do usuário.
- ChatGPT e Nano Banana (Gemini) estão acessíveis logados pelo navegador do OpenCode (testado em 26/12/2026), com autorização do responsável para gerar imagens; sempre preferi-los para geração de imagem.
- Preserve checkpoints: commits pequenos, relatórios e CSV atualizados; peça decisão apenas em bloqueios essenciais.

## 8. Critério de conclusão

Só declare 100% quando: anatomia aprovada v17+ estiver preservada e conferida; os 897 exercícios tiverem mídia válida/rastreada (ou bloqueio explicitamente aceito); traduções e instruções estiverem integrais e sem invenção; calendário/IMC/persistência/GIFs passarem em Chrome e Edge, desktop e celular; documentação e CSV estiverem atualizados; licenças estiverem documentadas; e a revisão profissional/anatômica tiver sido registrada.
