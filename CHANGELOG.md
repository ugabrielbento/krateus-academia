# CHANGELOG

## [0.1.0] — 2026-12-25 (linha de base v15.1)

### Adicionado

- Estrutura do projeto em `C:\Users\User\Documents\Projetos\Crateús Academia` com `sources/`, `data/`, `assets/`, `scripts/`, `tests/`, `docs/`, `blender/`, `reports/` e `dist/`.
- Backup e manifesto SHA-256 das fontes recebidas em `sources/manifest.json`.
- Build reproduzível `scripts/build.mjs`: aplica 9 patches explícitos sobre a v15 imutável e valida o hash de origem.
- `data/controle-897.csv` com 897 linhas e 15 colunas (status, origem, licença, atribuição, restrições comerciais, arquivo, SHA-256, correspondência, revisão e pendências).
- `scripts/audit.mjs`: auditoria CSV × catálogo v15 × SQLite × mídia extraída; relatório `reports/auditoria-897.json`.
- `scripts/extract-media.mjs`: extrai os 6 GIFs originais aprovados sem recodificação e valida com ffprobe/ffmpeg (`reports/media-original.json`).
- Suíte `scripts/run-tests.mjs`: 5 testes unitários, 9 E2E no Chrome, 2 testes no Edge e capturas de revisão.
- Blender 5.3.1 instalado de ZIP oficial com SHA-256 conferido; addon MCP for Blender 2.11 habilitado; entrada `blender` no OpenCode; telemetria desligada; listener local.
- Rascunho Grease Pencil `Arm_Circles` (12 quadros, 352×352, `assets/generated/arm-circles/arm-circles-draft.gif`), não integrado ao HTML.
- Documentação permanente: `README.md`, `AGENTS.md`, `docs/INVENTARIO.md`, `docs/ANATOMIA.md`, `docs/MIDIA.md`, `docs/BLENDER.md`, `docs/TESTES.md`, `docs/DECISOES-E-LACUNAS.md`, `docs/RELATORIO.md`.
- Repositório privado `ugabrielbento/crateus-academia` com commit inicial e push na branch `main`.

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
