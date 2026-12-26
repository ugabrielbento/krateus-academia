# Relatório de entrega — KRATEUS FIT / Krateus Academia

Data local: 25/12/2026

## Identificação

- Caminho local do projeto: `C:\Users\User\Documents\Projetos\Krateus Academia`
- HTML offline entregue: `C:\Users\User\Documents\Projetos\Krateus Academia\dist\KRATEUS-FIT-v15.1.html`
- Controle individual dos 897: `C:\Users\User\Documents\Projetos\Krateus Academia\data\controle-897.csv`
- Repositório público: `https://github.com/ugabrielbento/krateus-academia` (público desde 26/12/2026)
- Branch: `main`
- Commit inicial: `6010b1ed6d549383e1450f1610aa57bfac7778a0` (`6010b1e`), push inicial confirmado em `origin/main`; visibilidade privada conferida antes e depois do envio inicial. Metadados em `reports/github-push.json`.
- Natureza: **linha de base v15.1 preservada**, não a versão final com 897 animações nem a anatomia v17+ aprovada.

## O que foi entregue

### 1. Projeto, backup e inventário

- Estrutura separada em fontes, banco/dados, assets, scripts, testes, docs, blender, reports e dist.
- Cópias preservadas em `sources/original/`; hashes SHA-256 em `sources/manifest.json`.
- Inventário em `docs/INVENTARIO.md`. Acharam-se apenas v15 (fallback) e v8 (mais antiga); v17/v20/v21 não existem nas fontes.

### 2. Produto offline v15.1

- Identidade KRATEUS FIT e recursos da v15 preservados: PT-BR, responsividade, mascotes, treino A/B, anatomia 3D WebGL, calendário, IMC com histórico e aviso, biblioteca de 897 exercícios, XP, celebração, descanso, histórico e sons.
- 9 patches explícitos sobre a v15 imutável; principais correções:
  - calendário não marca falta antes do início do plano;
  - `startedOn` persistido/inferido sem perder `kfsetsV8`; schema aditivo 9;
  - sequência ignora dias anteriores ao início;
  - prévia por foco de teclado.
- HTML único, offline, sem requisições HTTP.
- **Não foi possível adicionar/verificar**: anatomia aprovada v17+ (ausente) e `login/perfis` (não existe na v15). Nada foi inventado.

### 3. Catálogo e GIFs

- Auditoria cruzada de 897 IDs em CSV × catálogo da v15 × SQLite: 0 divergências de ID, nome, equipamento e músculos.
- **GIFs válidos aprovados: 4 exercícios / 6 arquivos** (todos 352×352, 12 quadros, decodificação ffmpeg OK):
  - Rosca com halteres (masculino/feminino)
  - Tríceps na polia (masculino/feminino)
  - Prensa de pernas (arquivo compartilhado)
  - Puxada na polia com pegada aberta (arquivo compartilhado)
- **Pendentes sem animação aprovada: 893 exercícios** (883 “A produzir” + 10 “A produzir em 2D”).
- Registro de controle com 15 colunas por ID (status, origem, licença, atribuição, restrições, arquivo, hash, correspondência, revisão, pendências).
- Fontes externas auditadas e rejeitadas por falta de licença para as imagens (`free-exercise-db` e Gym visual/`exercises-dataset`). Nenhuma mídia duvidosa incorporada.
- Rascunho Blender Grease Pencil de `Arm_Circles`: 12 quadros, 352×352, GIF 37.865 bytes; **não integrado** por ser simplificado e depender de revisão profissional.
- Lacunas de catálogo registradas sem invenção: 2 exercícios sem instruções em inglês, 24 sem linhas de imagem, 38 alertas de imagem repetida.

### 4. Blender e MCP

- Blender 5.3.1 instalado do ZIP oficial (SHA-256 `7545c1e6…b8005`) em `C:\Users\User\Apps\Blender\blender-5.3.1-windows-x64\blender.exe`.
- Addon **MCP for Blender 2.11** habilitado; telemetria desligada; listener só em localhost:9876.
- Entrada `blender` adicionada ao OpenCode com backup; em sessões futuras pode ser necessário reiniciar o OpenCode por completo.
- Operação real via MCP: handshake (protocolo 23), leitura de cena e `execute_blender_code` criando um Grease Pencil v3 com 5 camadas, 12 desenhos quadro a quadro, salvando `.blend` e renderizando 12 PNGs. Evidência: `reports/blender-mcp-test.json`.

### 5. Testes

Suíte completa: `node scripts/run-tests.mjs` → **SUÍTE OK em 96,5 s**.

- Unitários: **5/5**.
- E2E Chrome 159: **9/9** (offline, console, WebGL/3D, calendário novo e legado, descanso, treino/XP/histórico/persistência, modelos/GIFs, IMC, biblioteca 897, mobile 390×844).
- Edge 159: **2/2** (desktop e mobile offline).
- Auditoria: integridade OK (0 problemas; 2 lacunas de conteúdo registradas).
- Mídia: 6/6 GIFs originais decodificam; 12/12 quadros do rascunho e GIF validados.
- Capturas revisadas visualmente; evidências em `reports/`. Detalhes e não-coberturas em `docs/TESTES.md`.

### 6. GitHub (privado no envio inicial; público desde 26/12/2026)

- `ugabrielbento/crateus-academia`, visibilidade **privada** confirmada no push inicial; renomeado para `ugabrielbento/krateus-academia` e tornado **público** em 26/12/2026.
- Branch `main`, commit inicial e push realizados.
- `.gitignore` impede versionamento de HTML com mídia, `dist/`, assets de mídia, `.blend`, frames e capturas; nenhum token/segredo foi adicionado.
- Metadados sem mídia (CSV de controle, SQLite de catálogo, hashes, docs, scripts e testes) foram versionados.

## Limitações e bloqueios (não declarar conclusão total)

1. **v17/v20/v21 ausentes**: anatomia aprovada não foi preservada porque não foi fornecida; a v15 continua como fallback. Divergência de cores de secundários no diálogo ampliado da v15 está registrada e não foi alterada.
2. **893 animações pendentes**: cobertura real é 4/897 (0,45%). Não houve compra de acervo nem geração em massa.
3. **Licenças**: os 4 GIFs originais não têm licença/atribuição documentada; ficam fora do Git. A mídia do rascunho próprio também ficou fora do HTML e do Git.
4. **OpenPencil**: app desktop não conectado; revisão de design no OpenPencil não foi executada.
5. **Revisão profissional**: anatomia, movimento, equipamento e instruções continuam “Pendente”.
6. **MCPs**: `codegraph`, `context7`, `serena` estão configurados; não existe “CodeGrep”/“Context” com esses nomes. `imagegen` não foi usado (sem créditos autorizados).
7. **Cobertura de testes**: Firefox/Safari, aparelhos físicos, áudio audible, drag 360°/isolamento/click muscular no 3D e leitor de tela não foram testados.

## Próximos passos

1. Usuário enviar os HTMLs v17/v20/v21 (e, se existirem, login/perfis) para portar os patches e validar a anatomia aprovada.
2. Decidir se o padrão visual do rascunho Grease Pencil é aceitável; se sim, evoluir rig/equipamentos e produzir lotes de 10 exercícios “A produzir em 2D”, revisando cada GIF.
3. Documentar licenças dos 4 GIFs originais ou substituí-los por produções próprias aprovadas.
4. Abrir o OpenPencil e fazer a revisão de design solicitada.
5. Autorizar (ou não) créditos de IA e fontes pagas; sem autorização, manter produção local em Blender.
6. Repetir a suíte completa após cada lote e atualizar `data/controle-897.csv`, `docs/MIDIA.md` e `docs/RELATORIO.md`.
