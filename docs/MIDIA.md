# Mídia, licenças e catálogo de animações

## Estado atual em 26/12/2026 (v21)

- **Catálogo ativo: 743 exercícios** (Força 584 + Levantamento básico 38 + Alongamento 121). Foram removidos 154 exercícios fora da musculação de academia: Aeróbico (35), Pliometria (63), Provas de força (21) e Levantamento olímpico (35). Alongamentos mantidos por decisão do responsável.
- **743 de 743 exercícios ativos com GIF**:
  - 431 GIFs Gym visual via `hasaneyldrm/exercises-dataset` (180×180, 10 fps; correspondência canônica/alias; crédito © Gym visual — https://gymvisual.com/);
  - **3 GIFs 2D da internet** para os kettlebells (substituindo os antigos vídeos 3D do brickgym): Kettlebell Halo da ExerciseGIF (GIF 2D animado 480×480, 15 fps, 28 quadros, 1,87 s, com marca-d'água); Kettlebell Halo with Overhead Extension e Kettlebell Overhead Triceps Extension do PasteLift (ilustração 2D em 2 quadros início/fim, 352×352, 1 s cada, loop);
  - 3 GIFs originais aprovados preservados (Dumbbell Bicep Curl, Triceps Pushdown, Wide-Grip Lat Pulldown; 352×352). O `Leg_Press` original foi substituído pelo GIF da internet (`sled 45° leg press`) por causa do joelho afundando no fim; o arquivo original permanece preservado localmente;
  - 306 GIFs montados a partir do par de fotos inicial/final (`0.jpg`/`1.jpg`) do próprio free-exercise-db (180×180, 2 quadros, 1 s cada, loop), para exercícios sem GIF na internet.
  - **0 GIFs/vídeos 3D de execução e 0 animações vetoriais de fallback no catálogo ativo** (os 20 fallbacks vetoriais de Aeróbicos saíram com o filtro; os 3 kettlebells restantes agora usam mídia 2D da internet). No manifesto: `internetVideoGif: 0`, `internet2dGif: 3`.
- **Kettlebells em 2D — fontes e licenças**:

| ID | Arquivo | Fonte / página | Formato | Licença / observação |
|---|---|---|---|---|
| `Kettlebell_Halo` | `assets/generated/gif-internet/Kettlebell_Halo.gif` | ExerciseGIF — `https://exercisegif.com/gifs/kettlebell-halo/kettlebell-halo-male.gif` (página `https://exercisegif.com/kettlebell-halo-gif`) | GIF 2D animado 480×480, 15 fps, 28 quadros, 1,87 s, loop, marca-d'água ExerciseGIF | Licença comercial não adquirida; preview com marca-d'água; uso local acadêmico, sem redistribuição pública nem compartilhamento como acervo |
| `Kettlebell_Halo_With_Overhead_Extension` | `assets/generated/gif-internet/Kettlebell_Halo_With_Overhead_Extension.gif` | PasteLift — `https://get.pastelift.com/images/exercises/kettlebell-halo-with-overhead-extension-1.webp` + `-2.webp` (página `https://get.pastelift.com/exercises/kettlebell-halo-with-overhead-extension`) | Ilustração 2D em 2 quadros (giro atrás da cabeça → extensão acima), 352×352, 1 s cada, loop | Licença de imagem não declarada explicitamente na página; uso local acadêmico, sem redistribuição pública; confirmar antes de publicar |
| `Kettlebell_Overhead_Triceps_Extension` | `assets/generated/gif-internet/Kettlebell_Overhead_Triceps_Extension.gif` | PasteLift — `https://get.pastelift.com/images/exercises/kettlebell-overhead-triceps-extension-1.webp` + `-2.webp` (página `https://get.pastelift.com/exercises/kettlebell-overhead-triceps-extension`) | Ilustração 2D em 2 quadros (kettlebell atrás da cabeça → braços estendidos), 352×352, 1 s cada, loop | Licença de imagem não declarada explicitamente na página; uso local acadêmico, sem redistribuição pública; confirmar antes de publicar |

- Fontes/licenças em geral: uso local acadêmico, sem redistribuição pública. Créditos © Gym visual, © ExerciseGIF e © PasteLift ficam no rodapé da biblioteca, em `data/gifs-internet.json` e em `data/controle-897.csv` (as 154 linhas removidas estão marcadas como “Removido do catálogo”).
- Os arquivos 3D antigos do brickgym em `reports/leg-press/` são histórico de diagnóstico e não são referenciados pelo manifesto nem embutidos no build.
- Manifesto: `data/gifs-internet.json`; relatórios: `reports/gif-internet-report.json`, `reports/gif-missing-report.json`, `reports/gif-fallback-report.json`.
- O rascunho/animação 3D de `Arm_Circles` em `assets/generated/arm-circles-3d/` e Blender não foi integrado: a direção atual usa 3D estático para músculos e GIF 2D para execução.

## Resumo histórico da linha de base (25/12/2026)

- 897 exercícios no catálogo.
- **4 exercícios com GIFs originais aprovados** = **6 arquivos** (2 exercícios têm variante masculino/feminino; 2 têm arquivo único compartilhado).
- **893 exercícios sem animação aprovada**.
- 1 rascunho próprio em Grease Pencil (`Arm_Circles`) gerado e validado tecnicamente, **não integrado** ao HTML e **não contado** como exercício concluído.
- Nenhum acervo pago ou de licença duvidosa foi baixado.

## CSV individual de controle

Arquivo: `data/controle-897.csv` (897 linhas; delimitador `;`; UTF-8 com BOM).

Colunas: `ID`, `Exercício`, `Equipamento`, `Músculos principais`, `Músculos secundários`, `Animação`, `Origem`, `Licença`, `Atribuição`, `Restrições comerciais`, `Arquivo`, `SHA-256`, `Correspondência`, `Revisão técnica`, `Pendências`.

- Os 4 disponíveis têm `Arquivo` e `SHA-256` reais, conferidos com os arquivos extraídos.
- `Licença` = `Não documentada (confirmar antes de redistribuir)`; `Atribuição` = `Não informada nas fontes recebidas`; `Restrições comerciais` = `Desconhecidas`.
- Os 893 restantes mantêm `A produzir` (883) ou `A produzir em 2D` (10), sem arquivo/hash, com pendências explícitas.
- Alertas do SQLite (imagem repetida etc.) e ausência de instruções são registrados em `Pendências`.
- `Revisão técnica` permanece `Pendente` em todos os 897.

## GIFs originais aprovados (extraídos byte a byte da v15)

| Exercício | ID | Variante | Arquivo local | Bytes | Quadros | Dimensões | SHA-256 |
|---|---|---|---|---:|---:|---|---|
| Rosca com halteres | `Dumbbell_Bicep_Curl` | masculino | `Dumbbell_Bicep_Curl.male.gif` | 242.640 | 12 | 352×352 | `ffd7730b82d3a39152c39a08b60b94d65ee8ed1ef80d0ee583cc9ef8a90d6f80` |
| Rosca com halteres | `Dumbbell_Bicep_Curl` | feminino | `Dumbbell_Bicep_Curl.female.gif` | 213.637 | 12 | 352×352 | `e8445ba2cbed2cba2013aa7157fef09e04343bf8f5e63826e07089b684e27d99` |
| Tríceps na polia | `Triceps_Pushdown` | masculino | `Triceps_Pushdown.male.gif` | 280.524 | 12 | 352×352 | `64ec2164c46c30897d85fcc789bb79abad65a3a8eb202ecb1a6a4249c51a6df9` |
| Tríceps na polia | `Triceps_Pushdown` | feminino | `Triceps_Pushdown.female.gif` | 337.158 | 12 | 352×352 | `58e158e4815960ed9857f6975a28fec06af31ad1520b1d6e6fe6c4976a28b35d` |
| Prensa de pernas (leg press) | `Leg_Press` | compartilhado | `Leg_Press.gif` | 355.568 | 12 | 352×352 | `1be5689e23b941cbb5375a06a5b453084c6702ee869117ac83549de8ce8b38de` |
| Puxada na polia com pegada aberta | `Wide-Grip_Lat_Pulldown` | compartilhado | `Wide-Grip_Lat_Pulldown.gif` | 313.609 | 12 | 352×352 | `7fdb0981904c801fbf3bf951749bc0e0482a9e7078be1ba002edc74b4cfd1cf4` |

Pasta local (fora do Git): `assets/originals/gifs/`. Evidência: `reports/media-original.json`. Todos decodificam sem erro no ffmpeg e têm 12 quadros.

### Conferência visual (início/meio/fim)

Folha de contato `reports/gifs-contact.png` (fora do Git) com quadros 1, 7 e 12 de cada arquivo:

- Movimento contínuo e loop coerente; equipamento visível e correspondente (halteres, polia alta, prensa, puxada).
- Músculos ativos em vermelho; ilustração cinza; fundo claro.
- Nos GIFs originais há bermuda/sunga escura (diferente da regra de “sem roupa” para novas produções); foram preservados porque são os aprovados.
- **Licença/origem**: apenas “Animação anterior preservada” no CSV recebido. Não há URL, titular, licença ou atribuição documentada. Use localmente; não redistribuir; confirmar direitos antes de publicar.

## Auditoria de fontes externas (rejeitadas para reuso)

1. **`yuhonas/free-exercise-db`** (referência do SQLite): README diz que dados JSON estão sob Unlicense, mas as **imagens não são presumidamente de domínio público** e têm issue aberta sobre direitos. O SQLite recebido guardava apenas URLs/hashes, não binários. Não baixei nem incorporei essas imagens.
2. **`hasaneyldrm/exercises-dataset`**: 1.324 GIFs/thumbnails © Gym visual, redistribuídos com permissão do repositório, mas o LICENSE exclui a mídia e exige licença própria da Gym visual. Rejeitado.
3. **`imagegen` (gpt-image-2)**: disponível, porém não é Nano Banana/ChatGPT; créditos não foram autorizados explicitamente e não foram gastos.
4. **Blender MCP / Nano Banana / MiniMax**: recursos de geração de mídia por IA estão desligados na configuração (sem chaves) e não foram acionados.

## Rascunho produzido com Blender Grease Pencil via MCP

- Exercício alvo: `Arm_Circles` — Círculos com os braços, `Peso corporal`, principais `Ombros`, secundário `Trapézio`.
- Script: `blender/arm_circles_draft.py`; execução real registrada em `reports/blender-mcp-test.json`.
- Saída: 12 quadros 352×352 renderizados em `blender/arm-circles-draft/frames/`; `.blend` local em `blender/arm-circles-draft/arm-circles-draft.blend`; GIF `assets/generated/arm-circles/arm-circles-draft.gif` (37.865 bytes, 12 quadros, SHA-256 `413dc7fa91fa99fba403a6cad9c027081e07a4429770b76701b2beaac9ecd5c1`).
- Revisão visual (folhas `reports/arm-circles-draft-12.png` e `reports/arm-circles-draft-strip.png`): figura humana estilizada cinza, sem roupa/detalhes íntimos, ombros vermelhos, trapézio laranja, fundo claro, braços estendidos fazendo pequenos círculos contínuos; loop de 12 quadros; sem equipamento (exercício de peso corporal).
- **Limitação**: é um rascunho simplificado, com anatomia estilizada e menos detalhada que os GIFs originais. Não foi integrado ao HTML, não altera a contagem oficial (continua 4/897) e está identificado como “rascunho; revisão profissional pendente”. A integração depende de aprovação visual/técnica.

## Próximos lotes (sem fingir cobertura)

1. Obter licença/atribuição dos 4 GIFs originais e confirmar redistribuição.
2. Definir com o usuário se o padrão visual pode ser a ilustração vetorial estilizada (como o rascunho) ou se exige o nível de detalhe dos originais.
3. Se aprovado, evoluir o rig 2D/equipamentos no Grease Pencil e gerar lotes pequenos, começando pelos 10 marcados “A produzir em 2D”, validando cada GIF (12 quadros, loop, músculos, equipamento, PT-BR).
4. Para fontes externas, usar somente mídia com licença compatível e documentar URL, licença, atribuição, restrições, correspondência e hash antes de incorporar.
5. Atualizar `data/controle-897.csv`, `docs/MIDIA.md` e `reports/auditoria-897.json` a cada lote.
