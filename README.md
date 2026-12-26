# KRATEUS FIT — Crateús Academia

Projeto local: `C:\Users\User\Documents\Projetos\Crateús Academia`
Repositório privado: `https://github.com/ugabrielbento/crateus-academia` (branch `main`)
HTML offline local: `dist/KRATEUS-FIT-v15.1.html`
Controle individual: `data/controle-897.csv`
Relatório completo: [`docs/RELATORIO.md`](docs/RELATORIO.md)

## Situação real em 25/12/2026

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
| GitHub privado | Criado e verificado privado; commit inicial e push na `main` |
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

- Nada de mídia com licença não documentada foi enviado ao GitHub, nem mesmo no repositório privado.
- O HTML v15, `dist/`, GIFs, `.blend` e capturas derivadas estão no `.gitignore`; permanecem apenas localmente.
- Credenciais não foram gravadas no projeto. O token do `imagegen` está apenas na configuração local do OpenCode e não foi copiado para logs/documentos.
- Nenhum crédito de geração de imagem/vídeo foi consumido.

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
