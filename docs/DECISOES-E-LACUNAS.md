# Decisões e lacunas

## Atualização 26/12/2026 — catálogo de musculação + alongamentos (743)

| Decisão | Motivo | Efeito |
|---|---|---|
| Filtrar o catálogo ativo para Força + Levantamento básico + Alongamento | Pedido do responsável: remover exercícios fora da musculação de academia, mantendo os alongamentos | 743 exercícios ativos; 154 removidos (Aeróbico 35, Pliometria 63, Provas de força 21, Levantamento olímpico 35); v20 de origem intacta |
| Plano feminino com 3 dias de glúteos/inferiores e 2 de superiores | Referências de treino feminino: prioridade a glúteos/pernas (2–3x/semana) e 2x superiores | Divisão feminina distinta da masculina; masculino mantém 3 superiores/2 inferiores |
| Descanso opcional com sugestões | Pedido do responsável: sábado não precisa ser descanso obrigatório | Sábado/domingo aceitam treino escolhido antecipadamente ou no dia; sem escolha continuam descanso e não contam falta |
| Leg_Press com GIF da internet | Joelho afundava no fim do GIF original aprovado | GIF `sled 45° leg press` embutido; original preservado em `assets/originals/gifs/Leg_Press.gif`, fora do app |
| Completar 743/743 com GIF de execução 2D | Pedido do responsável: todos os exercícios ativos precisam ter GIF 2D | 431 Gym visual + 3 GIFs 2D da internet (ExerciseGIF/PasteLift) + 3 originais + 306 pares de fotos free-exercise-db → GIF 180×180; 0 fallback vetorial e 0 mídia 3D de execução no catálogo ativo |
| Substituir os 3 GIFs 3D do brickgym por mídia 2D | Pedido expresso do responsável: nada 3D nas imagens de execução; GPT Image/Nano Banana indisponíveis (MCP sem DNS; ChatGPT/Gemini exigem login; Blender desconectado sem gerador) | 3 exercícios kettlebell agora usam 2D: Kettlebell Halo animado da ExerciseGIF (480×480, marca-d'água) e Halo with Overhead Extension/Overhead Triceps Extension em ilustração 2D de 2 quadros do PasteLift (352×352); `internetVideoGif: 0`, `internet2dGif: 3` |
| Conta local offline com CPF, usuário ou e-mail + senha | Pedido do responsável: tela de login/cadastro antes do app, sem backend disponível | Conta local única por navegador em `kfsetsV8` (aditivo, schema 21), senha como hash SHA-256 com salt, Sair/Entrar; dados legados sem `auth` continuam abertos e preservados |
| Onboarding rápido com plano por regras fixas (sem IA) | Pedido do responsável: ao cadastrar, informar homem/mulher e o que planeja; montar a semana por “cruzamento de informação” | `planFromOnboarding` cruza gênero, objetivo, nível e local: perfil mulher prioriza 3 dias de glúteos/inferiores e 2 de superiores; homem, 3 de superiores e 2 de inferiores; objetivo “Glúteos e pernas em destaque” só no perfil mulher e liga a ênfase; vai direto ao calendário |
| Remover o seletor “Anatomia Masculino/Feminino” do cabeçalho | Pedido do responsável: gênero já vem do cadastro | Sem `#anatMale/#anatFemale`; `anatomyModel` segue o gênero do perfil e não muda ao ajustar a divisão em “Ajustar plano” |
| “Iniciar treino” para o dia selecionado | Pedido do responsável: selecionar o dia e tocar em Iniciar treino | Botão disponível para hoje e futuros previstos/disponíveis; descanso opcional escolhe o treino sugerido e só inicia no clique de Iniciar treino; datas passadas sem treino continuam sem início |
| Remover rótulos “Animação 2D”/“Demonstração 2D”/“revisão técnica pendente” | Pedido do responsável: não repetir esses nomes na interface | Legendas/captions removidas; crédito de terceiros mantido no rodapé da biblioteca, manifesto e CSV |
| Troca de exercício na sessão com alternativas atuais | Pedido do responsável: academia pode não ter o equipamento; trocar mantendo músculo/função e evitar arcaicos/máquinas em desuso | Botão "Trocar exercício" na execução (antes da 1ª série), até 2 alternativas atuais do mesmo grupo, sem alterar plano/ciclos; original fica em swappedFrom e aparece no resumo |
| Entrada prática de carga/repetições e apagar histórico | Pedido do responsável: registrar série sem digitar, manter última carga/repetição indicada e poder apagar o histórico | Carga digitável + chips (última e presets 1–100 kg); repetições só botões 1–30; `lastReps`/`clearedHistory` aditivos no schema 21; histórico pré-indicado (“Última carga: X kg × Y rep.”) com fallback de sessões antigas e feedback tátil; “Limpar histórico deste exercício” na execução; “Apagar histórico” em Progresso com confirmação limpa treinos/cargas/repetições/XP e preserva conta/IMC/plano |
| Preview de GIF ao passar o mouse no dia | Pedido do responsável: ver o movimento antes de escolher | Hover/foco de 1 s na lista do dia abre cartão flutuante com o GIF e o nome; sai ao tirar o mouse |
| Cancelar treino em andamento | Pedido do responsável: opção pequena ao lado de Continuar treino, marcando incompleto/falta | Botão no aviso superior, confirmação, sessão `cancelled`, data marcada como falta; persiste após recarga |
| Ala do professor e vitrine de professores | Pedido do responsável: professor com acesso às ferramentas do app, montar treinos para alunos, título/XP/emblemas e aparecer na entrada | Papel `teacher` **definido somente pelo admin/staff** (nunca autodeclarado no cadastro); painel com foto/nome/títulos/emblemas/XP; alunos locais e treino “Treino do professor [Nome]” específico por aluno; “Visão do aluno” com opção do professor; lista pública de professores na tela inicial/login e perfil clicável; título PROFESSOR no progresso/ranking; +20 XP por treino montado. Limitação: gestão local offline; multiusuário real exige backend |
| Pacotes prontos para hospedagem | Pedido do responsável: deixar tudo preparado para enviar ao host | `npm run deploy:prepare` gera `deploy/static/` (estático) e `deploy/node/` (Node/Docker com API); `rank-server` com envs de produção e `/` direto; Dockerfile, .dockerignore, Procfile e render.yaml na raiz; `docs/DEPLOY.md` com passo a passo e checklist; `deploy/` fora do Git |
| Curadoria de planos atuais e limpeza de rótulos internos | Pedido do responsável como personal trainer e remoção de nomes internos | Motor aplica filtro de exercícios atuais também na montagem, prefere âncoras modernas e evita variações antigas; removidos “Tradução automática/revisão profissional pendente”, “Imagem repetida” e “Conferir medidas e instruções” da interface/build |

| Estrada de Conquistas estilo Duolingo | Pedido do responsável: gamificação viciante com “primeira semana e tal”, estrada de conquista e XP | 4 semanas (20 treinos, 12 nós: 1/3, 6/8, 11/13, 16/18 e um baú por semana); baús +50/+75/+100/+150 XP resgatáveis (XP só entra no clique); ofensiva 🔥 no chip de XP e no modal; gancho na tela de treino concluído; estado `chests` aditivo |
| Perfil individual com 100 títulos por XP | Pedido do responsável: cada pessoa com perfil exibindo títulos difíceis, como cargos do Discord, sem arte | Nome/Sobrenome no cadastro e no perfil; catálogo `src/v21/titles.js` com 100 títulos em 6 raridades (1.000 a 500.000 XP, incluindo Rei da Flexão, Rei da Barra Fixa, Guerreiro de Aço e Lenda Krateus); desbloqueia pelo XP acumulado sem gastar XP e equipa no perfil/ranking |
| API local de ranking por CPF protegido | Pedido do responsável: ranking no servidor com nome/sobrenome, cadastro por CPF para evitar fraude, proteção do CPF e perda de pontos por inatividade | `scripts/rank-server.mjs` serve o app + `/api/*` e SQLite fora do Git; CPF validado vira HMAC-SHA256 no servidor e hash+salt no app, sem máscara nem exibição no login/perfil/ranking, e nunca aparece no ranking; ranking só com nome, sobrenome, título e pontos; −20 pts por dia inteiro sem treino (piso 0, desconto permanece ao voltar); apagar histórico zera XP/ranking/título no app e no servidor, rebloqueando os títulos; offline mantém estrada/perfil/títulos e avisa ranking indisponível |
| Login primeiro, sem recuperação e sem autodeclaração de professor | Pedido do responsável: a primeira tela deve ser login; criar conta só se a pessoa quiser; quem define professor é o administrador/staff | Tela inicial “Entrar na sua conta” com link “Criar conta”; removido checkbox “Sou professor(a)”; todo cadastro começa `student` |
| Conta staff/admin e painel de papéis | Pedido do responsável: criar conta padrão de staff e só ele definir professores | `admin` configurado por `KRATEUS_ADMIN_LOGIN`/`KRATEUS_ADMIN_PASSWORD`; Painel administrativo lista usuários do ranking e promove/remove `teacher` via `/api/admin/role`; aluno/professor recebem 403; admin protegido |
| Sem ranking com pessoas fictícias | App é offline e ranking com nomes inventados seria enganoso | Ranking online usa somente contas registradas na API local; ofensiva e estrada continuam pessoais no modo offline |

Lacunas atuais: 306 GIFs ativos ainda são toggles de 2 fotos (inicial/final) do free-exercise-db — não animações contínuas; 2 GIFs de kettlebell do PasteLift também usam 2 quadros 2D; GPT Image/Nano Banana indisponíveis neste ambiente; Kettlebell Halo (ExerciseGIF) tem marca-d'água e licença comercial não adquirida; ilustrações PasteLift sem licença de imagem declarada; login/conta local é unitário por navegador; o ranking online é uma API local (HTTP em 127.0.0.1), sem HTTPS/rate-limit de produção, sem recuperação de senha e sem sincronizar o histórico de treinos entre dispositivos; o servidor valida CPF/senha/título e o formato do XP, mas confia no XP enviado pelo app; revisão profissional/anatômica pendente; uso local acadêmico sem redistribuição pública. O visualizador anatômico 3D estático permanece separado das demonstrações de execução, que são todas 2D.

## Atualização 26/12/2026 — 3D estático + GIFs da internet

| Decisão | Motivo | Efeito |
|---|---|---|
| 3D estático com principal vermelho e secundário laranja | Direção do responsável: o boneco não deve animar; só indicar o grupo muscular trabalhado | Removido pulso/redesenho automático; secundários com cor única laranja; biblioteca continua sem 3D |
| Buscar GIFs de execução na internet conforme a galeria | Direção do responsável; substitui a produção própria de animações | 451 GIFs baixados de `hasaneyldrm/exercises-dataset` (Gym visual, 180×180) e embutidos no HTML; 4 originais preservados |
| Usar mídia Gym visual sem preocupação de licença | Autorização expressa do responsável para uso acadêmico local, sem distribuição | Crédito `© Gym visual — https://gymvisual.com/` exibido e registrado; mídia fora do Git em `assets/generated/` |
| Correspondência canônica + aliases revisados | Evitar GIFs errados/genéricos para exercícios diferentes | 326 canônicos + 125 aliases; cada GIF de origem usado por no máximo um exercício; 442 sem correspondência na fonte |
| GIFs da internet não influenciam o plano | Evitar trocar exercícios do plano por causa de mídia não revisada | `mediaSet` do motor mantém apenas os 4 GIFs originais aprovados |
| Não integrar a animação 3D de `Arm_Circles` | Direção mudou para 3D estático + GIF | Arquivos de `assets/generated/arm-circles-3d/` e Blender ficam como experimento local não usado pelo app |

Lacunas atuais: **442 exercícios sem GIF correspondente** na fonte (permanecem com placeholder); revisão profissional das correspondências/instruções pendente; uso acadêmico local dos GIFs, sem redistribuição pública.

## Decisões tomadas na linha de base (25/12/2026)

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
| Excluir do Git HTML/dist/mídia/capturas | Prompt proíbe publicar mídia sem direitos mesmo em repositório privado | Repositório público (desde 26/12/2026) recebe código, testes, docs e metadados (CSV/hashes); mídia fica local |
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
- O HTML offline local não foi publicado em página pública; o repositório público contém apenas código, testes, docs e metadados sem mídia embutida.
