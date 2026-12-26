# Inventário das fontes e do catálogo

Data da inspeção: 25/12/2026. Nenhuma fonte original foi editada.

## Arquivos recebidos e preservados

| Arquivo em `sources/original/` | Bytes | SHA-256 | Uso |
|---|---:|---|---|
| `KRATEUS-FIT-v15.html` | 12.418.956 | `4bdc5764e6567ac2ee4be03728234204d7b81d87de14f915c3240c78dd8cf031` | Linha de base offline (fallback); fora do Git por conter mídia embutida |
| `KRATEUS-FIT-PT.sqlite` | 4.177.920 | `46e362a04d40948705f02f857bdcaa03fc134ba0177ee95806b262cf31fb5795` | Catálogo PT/EN, músculos, instruções, alertas e hashes de imagens |
| `KRATEUS-FIT-v20-controle-897.csv` | 104.513 | `baf7e9f3eb2f295fa1d8ff7067b55b8eb3799407b5db95b8817430cf56164ca7` | Controle recebido de 897 exercícios |
| `PROMPT-MESTRE.txt` | 5.976 | `d321bc070a7494ec504145f97363577bf216375d287eecd69a89ef72b9fb7e1b` | Especificação recebida |

O manifesto legível por máquina está em `sources/manifest.json`. A cópia de trabalho do SQLite (`data/krateus-fit.sqlite`) é idêntica à original. A cópia original do CSV está em `sources/original/`; a saída atualizada com 15 colunas está em `data/controle-897.csv`.

## Versões e achados

- **v15** presente e preservada; título interno: “Versão 15 – Anatomia 3D refinada”.
- **v8** existe em `C:\Users\User\Downloads\KRATEUS-FIT-v8.html`, é mais antiga e não foi importada nem usada como base.
- **v17/v20/v21** não foram encontradas em `Downloads`, `Documents`, `Desktop` ou `OneDrive`; são o bloqueio essencial registrado no prompt.
- O HTML não usa tag `<body>` explícita: contém `<style>`, markup e três blocos `<script>` (catálogo+aplicativo, biblioteca, anatomia 3D). Tamanho: 12.398.288 caracteres.

## Conteúdo da v15

- Cabeçalho KRATEUS FIT, XP, treino do dia, seleção de modelo masculino/feminino, dois blocos de treino A/B (4 exercícios no total: rosca com halteres, tríceps na polia, prensa de pernas, puxada na polia).
- Anatomia 3D interativa em WebGL (mini visualizador + diálogo ampliado), com frente/costas, zoom, ajuste, foco muscular, opacidade, isolar, limpar seleção e legenda PT-BR.
- Calendário mensal configurável (dias da semana), status e prévia.
- Calculadora de IMC com histórico, faixas etárias, aviso de limitações e links ABESO/MS.
- Biblioteca com 897 exercícios, busca, 6 filtros, paginação de 20 itens e animação inline para 4 exercícios.
- Cronômetro de descanso, +15 s, som, histórico de cargas/repetições e persistência em `localStorage` (`kfsetsV8`).
- **Não existe login/autenticação** na v15; existe escolha de “modelo” (masculino/feminino) e o estado local. Isso foi registrado como lacuna, não inventado.

## Banco SQLite (`KRATEUS-FIT-PT.sqlite`)

| Tabela | Linhas | Observação |
|---|---:|---|
| `exercicios` | 897 | ID, nome original/PT, equipamento, nível, categoria, ação, mecânica, revisão |
| `musculos` | 2.676 | Principal/Secundário por exercício |
| `instrucoes` | 3.812 | Inglês; 2 IDs sem linhas (`Iron_Cross`, `Side_Jackknife`) |
| `instrucoes_pt` | 3.806 | Português; todos os 897 IDs têm ao menos uma linha |
| `imagens` | 1.746 | 873 IDs com 2 referências cada; guarda `url`, `blob_git` (hash) e ocorrências, **não o binário** |
| `alertas` | 64 | 38 “Imagem repetida”, 24 “Sem imagens”, 2 “Sem instruções” |
| `fonte` | 1 | `yuhonas/free-exercise-db` em commit fixo; licença do repositório não cobre imagens (ver `docs/MIDIA.md`) |

- Exercícios sem linha em `imagens` (24): `Aqua_Jogging`, `Assault_Runner`, `Burpees`, `Butt_Kicks`, `Fan_Bike`, `High_Knees`, `Hiking`, `Hill_Sprints`, `Jumping_Jacks`, `Kettlebell_Halo`, `Kettlebell_Halo_With_Overhead_Extension`, `Kettlebell_Overhead_Triceps_Extension`, `Kickboard_Swimming`, `Rowing_On_Water`, `Rucking`, `Running_Outdoor`, `Shadow_Boxing`, `Shuttle_Runs`, `Sprints`, `Swimming_Backstroke`, `Swimming_Breaststroke`, `Swimming_Butterfly`, `Swimming_Freestyle`, `Walking_Outdoor`.

## Auditoria cruzada (897)

Resultado em `reports/auditoria-897.json`:

- CSV: 897 linhas, 897 IDs únicos; `A produzir` 883, `A produzir em 2D` 10, `Disponível` 4.
- Catálogo da v15: 897 entradas (chaves `id,n,en,t,m,s,f,p,im,i`).
- SQLite: 897 exercícios.
- **0 divergências** de ID, nome, equipamento, músculos principais ou secundários entre CSV, catálogo v15 e SQLite.
- 2 lacunas de dados: instruções em inglês ausentes para `Iron_Cross` e `Side_Jackknife` (não foram inventadas).
- 4 exercícios com animação aprovada/Disponível: `Dumbbell_Bicep_Curl`, `Leg_Press`, `Triceps_Pushdown`, `Wide-Grip_Lat_Pulldown`.

## Extração de mídia

`scripts/extract-media.mjs` extraiu 6 GIFs (4 exercícios) byte a byte a partir dos data URIs da v15; todos 352×352, 12 quadros, codec GIF, decodificação ffmpeg OK. Ver `docs/MIDIA.md` e `reports/media-original.json`.
