# Mídia, licenças e catálogo de animações

## Resumo real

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
