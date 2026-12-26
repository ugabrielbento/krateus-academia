# Decisões e lacunas

## Decisões tomadas nesta etapa

| Decisão | Motivo | Efeito |
|---|---|---|
| Executar apenas o que não depende das fontes aprovadas ausentes | O prompt manda continuar autonomamente e pedir decisão só em bloqueio essencial; a v17+ não foi fornecida | Avancei em infraestrutura, build, testes, mídia aprovada e Blender, sem substituir a anatomia |
| Manter a v15 imutável e aplicar patches via `scripts/build.mjs` | Evitar reescrita/regressão e permitir auditoria do diff lógico | 9 patches explícitos; hash da origem conferido; build v15.1 reproduzível |
| Manter a chave `localStorage` `kfsetsV8` e adicionar `schema: 9` + `startedOn` | Preservar dados locais existentes sem perda | Migração aditiva; estado legado testado (inferência do início pelo primeiro dia concluído) |
| Corrigir o calendário para não marcar faltas antes do início | Requisito explícito do prompt e bug observado na v15 | Dias previstos anteriores ao início ficam azuis; falta só após `startedOn` |
| Não alterar a paleta/controles da anatomia 3D da v15 | A versão aprovada v17+ não foi recebida | Divergência de cores dos secundários no diálogo ampliado registrada em `docs/ANATOMIA.md`; correção depende da fonte aprovada |
| Não baixar/incorporar imagens/GIFs de `free-exercise-db` ou `exercises-dataset` | Licenças não cobrem a mídia; risco de violar direitos | 893 exercícios permanecem sem mídia; nenhuma mídia sem licença no Git ou no HTML |
| Preservar os 4 GIFs originais aprovados localmente | Prompt manda preservar; CSV os marca como disponíveis | 6 arquivos extraídos byte a byte e validados; fora do Git até documentar redistribuição |
| Não usar `imagegen`/Créditos de IA | Não é Nano Banana/ChatGPT; créditos não autorizados explicitamente; sem licença clara para 893 imagens | Nenhum crédito gasto; pipeline Blender local usado no rascunho |
| Instalar Blender portátil oficial (ZIP) em vez de MSI | Usuário sem privilégio de administrador; ZIP oficial e checksum conferido | Blender 5.3.1 funcional em `C:\Users\User\Apps\Blender` |
| Usar o pacote oficial `mcp-for-blender` (sucessor do `blender-mcp`) | Documentação oficial atual; `uv` já instalado | Addon 2.11/protocolo 23, listener local, telemetria desligada, operação real bem-sucedida |
| Manter o rascunho Grease Pencil fora do HTML | Qualidade simplificada frente aos GIFs aprovados e revisão profissional pendente | Evita inflar a contagem ou degradar o padrão visual; fica disponível para aprovação/refinamento |
| Excluir do Git HTML/dist/mídia/capturas | Prompt proíbe publicar mídia sem direitos mesmo em repositório privado | Repositório privado recebe código, testes, docs e metadados (CSV/hashes); mídia fica local |
| Documentar MCPs pelos nomes reais | O config do OpenCode usa `codegraph`, `context7`, `serena`; não existem “CodeGrep”/“Context” literais | Evita instruções impossíveis para os próximos agentes |

## Lacunas e bloqueios (ordem de prioridade)

1. **v17/v20/v21 da anatomia aprovada**: enviar os arquivos. Sem eles não é possível validar paridade nem a regra “principais vermelhos, secundários laranja” em todas as vistas. Também não há `login/perfis` na v15; se existirem na versão aprovada, enviar junto.
2. **893 animações**: decidir se o padrão pode ser ilustração vetorial estilizada (como o rascunho `Arm_Circles`) ou se exige o nível de detalhe dos GIFs originais. Depois, produzir em lotes com revisão visual e profissional.
3. **Licença dos 4 GIFs originais**: obter titular, licença, atribuição e restrições comerciais. Sem isso eles continuam locais e fora do Git.
4. **OpenPencil**: abrir o app desktop com um documento para permitir a revisão de design; não foi iniciado automaticamente.
5. **Revisão profissional**: anatomista/Educador físico e designer para validar músculos, movimento, equipamento e instruções (inclusive os 2 exercícios sem instrução em inglês no SQLite: `Iron_Cross`, `Side_Jackknife`).
6. **Autorização de créditos** (se for usar ChatGPT/Nano Banana/imagens pagas) e definição de fonte/licença para eventual mídia externa.
7. **Firefox/Safari e dispositivos físicos**: cobertura adicional desejável antes de declarar compatibilidade universal.

## Registro de suposições

- Data de referência dos testes: 25/12/2026 (fuso local), com relógio controlado nos testes de calendário.
- Plano padrão de exemplo: segundas, quartas e sextas (`pattern = [1,3,5]`), alternando treinos A/B como na v15.
- O HTML offline local não foi publicado em página pública; foi entregue por caminho local e repositório privado.
