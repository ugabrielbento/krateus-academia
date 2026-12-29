# KRATEUS FIT V22 — Matriz de validação (V21 → V22)

Fase: **visual/protótipo no OpenPencil** · Página: **`V22 — Redesign Clean`** no arquivo `design/krateus-fit-MOBILE.FIG` · Data: 28/12/2026

> Regra da fase: nenhuma alteração em `src/v21/`, banco, dados, build ou deploy. A V21 está intacta. Dados dos frames são fictícios e identificados.

| Função V21 | Frame V22 | Estado | Ação | Regra preservada | Evidência | Pendência |
|---|---|---|---|---|---|---|
| Conta local e login | A02 Login; A03 erro/foco/offline; A04 Cadastro; A05 erro | default, erro, foco, offline, loading (S01) | entrar / criar conta / mostrar senha | Login por CPF, usuário ou e-mail + senha; 8–128 com letra e número; hash+salt; conta local única; sem recuperação de senha; erro de senha staff exige confirmação do servidor | `src/v21/app.js` (`handleLogin`, `handleSignup`), `tests/e2e-v21.mjs` | Conta única por navegador; sem backend multiusuário |
| Professores públicos | A02 (lista); A06 Perfil público | default / toque para abrir | tocar em professor | Nome, título, XP, aula(s), aluno(s), emblemas; somente dados públicos | `app.js` (`publicTeachersHtml`, `openTeacherProfile`) | OK |
| Onboarding real | B01 Sexo; B02 Objetivo; B03 Nível; B04 Local; B05 Plano pronto | selecionado / plano pronto | responder 4 perguntas / continuar | 4 perguntas determinísticas, sem IA; perfil mulher prioriza 3 dias inferiores e 2 superiores; homem 3 superiores e 2 inferiores; glúteos só no perfil mulher; leva ao Início | `engine.js` (`planFromOnboarding`), `tests/engine-v21.test.mjs` | Limitações só em Ajustar plano |
| Início — treino de hoje | C01 Início; C02 Em andamento | previsto / em andamento | iniciar / continuar / cancelar | Treino de hoje, grupos, séries, próximos 3, acesso ao plano e professores; não duplicar “Continuar treino” | `app.js` (`renderHome`, `renderActiveBanner`, `dayDetailsHtml`) | OK |
| Calendário e estados | C03 Dezembro/2026; C04 Sábado opcional (Jan/2027) | 7 estados + descanso opcional | navegar mês / dia / escolher treino | Sem falta antes do início; sábado/domingo opcional; conclusão automática; ciclos de 30 dias; 28/12 em andamento em Dez/2026 | `app.js` (`statusFor`, `previewDayInfo`, `sessionOnDate`), E2E calendário | Células do calendário corrigidas para 44 px no OpenPencil (28/12/2026) |
| Ajustar plano | C05 Ajustar plano | editado / salvo | salvar ajustes | Divisão, nível, equipamento, limitações (ombro/joelho/lombar), ênfase feminina; após início vale no próximo ciclo; aviso CREF | `app.js` (`savePlanForm`, `ensureCycles`), `engine.js` | OK |
| Execução e séries | D01 Execução em andamento | em andamento / concluído / editável | registrar / editar série | Carga 0–1000 kg até 2 casas (peso corporal opcional); reps 1–999; +10 XP idempotente; editar sem XP novo; trocar só antes da 1ª série | `app.js` (`completeSetAction`, `swapCurrentExercise`), E2E execução | Alvos de toque <44 px corrigidos no OpenPencil (28/12/2026): chips, steppers, “Outro valor” e navegação |
| Outro valor e Grade 1–30 | D02 Painel secundário de repetições | aberto / seleção 12 | usar valor personalizado | Grade 1–30 só em painel secundário; stepper −/+ 1–999; valor substitui atalho rápido; tela de execução continua limpa | `app.js` (`renderRepsGrid`, `selectRepsValue`), E2E repetições | OK |
| Cronômetro de descanso | D03 Descanso | contando / fim / pulado | +15 s / pular / som | Tempo prescrito (90/120 s); próxima série; bloqueia registro enquanto aberto; som conforme configuração | `app.js` (`startRestTimer`, `tickRest`, `bellSound`), E2E descanso | OK |
| Cancelar treino | D04 Confirmação | confirmação em 2 etapas | manter / cancelar | Marca falta; mantém XP das séries já registradas; não estorna; texto reflete o comportamento real | `app.js` (`cancelActiveSession`); revisão de texto | Texto da V21 prometia descartar séries/XP — V22 corrige a cópia; implementação precisa atualizar o texto |
| Conclusão e resumo | D05 Treino concluído | sucesso | voltar ao início / ver progresso | Conclusão automática; 21×10 + 20 = 230 XP; baú manual sem resgate automático; calendário atualizado; resumo preservado | `app.js` (`completeSetAction`, `claimChest`), E2E | OK |
| Biblioteca 743 exercícios | E01 Catálogo; E02 Detalhe | padrão, vazio, carregando, sem mídia (S01) | buscar / filtrar / expandir | 743 ativos; busca PT/EN e múltiplos termos; Músculo e Equipamento visíveis; “Mais filtros” recolhido; 20/página; detalhe lazy; sem 3D | `src/v21/library.js`, `scripts/build-v21.mjs`, `reports/build-v21.json` | Mídia real não embutida nos frames; 306 GIFs são pares de 2 quadros e há ressalvas de licença |
| Anatomia 3D estática | E03 Anatomia 3D | foco, seleção, isolamento, WebGL off (S01) | girar / zoom / pan / vistas / opacidade | Modelos M/F estáticos; principal vermelho `#ff384d`, secundário laranja `#ffac45`; 4 vistas; zoom 0,8–5×; pan; foco; opacidade 12–100%; seleção/isolamento; créditos CC BY 4.0 | `src/v21/anatomy-runtime.js`, E2E WebGL/câmera | Prévia do frame é ilustrativa; modelo real com malha/textura será reutilizado na implementação |
| Progresso, estrada e baús | F01 Progresso | 20/20, baú da Semana 4 liberado | resgatar +150 XP | Nível/XP/ofensiva; 4 semanas, 12 nós; baús 50/75/100/150 manuais; histórico, volume e últimas cargas | `app.js` (`trailState`, `claimChest`, `sessionVolume`) | OK |
| Perfil, títulos e ranking | F02 Perfil & Títulos; F03 Ranking online | busca/filtros; online/offline/erro | equipar título / atualizar ranking | 100 títulos em 6 raridades; desbloqueia por XP sem gastar; top 25; −20 pts por dia inteiro sem treino; CPF nunca aparece; sessão expira em 30 dias | `src/v21/titles.js`, `scripts/rank-server.mjs`, `tests/profile-ranking.mjs`, `tests/rank-api*.test.mjs` | Ranking online é API local; exige HTTPS/segredo forte para internet; streak ainda enviada pelo cliente |
| IMC e histórico | F04 IMC | resultado adulto/idoso/outro/erro | calcular e salvar | kg/m²; kg 0–500; altura 0,5–2,8 (m ou cm); faixas etárias; histórico local; links ABESO/MS; não é diagnóstico | `app.js` (`submitIMC`, `imcClass`), template | OK |
| Professor e alunos locais | G01 Painel; G02 Montar treino; G03 Visão do aluno (prévia) | com/sem plano; prévia | montar/reestruturar / ver como aluno | Perfil/foto/XP/emblemas; +20 XP e +1 aula por montagem; título “Treino do professor Marina Souza”; “Ver como aluno” só prévia | `app.js` funções de professor, `tests/admin-teacher.mjs` | Vínculo real professor/aluno, envio e sincronização fora desta fase; `teacherData` é compartilhado no mesmo navegador |
| Admin e papéis | H01 Painel; H02 offline/sem sessão | online, offline, sem token, 403 | promover / remover professor | Só admin/staff altera papel; admin protegido; validação no servidor em cada chamada; aluno/professor recebem 403 | `scripts/rank-server.mjs` (`/api/admin/users`, `/api/admin/role`), `tests/admin-teacher.mjs`, `tests/rank-api-security.test.mjs` | OK |
| Configurações e apagar histórico | F05 Configurações | confirmação aberta; online/offline | apagar histórico / sair | Preserva conta, perfil, IMC e plano; zera sessões, cargas, repetições, XP, baús, ranking, ofensiva, título e eventos; reset pendente se offline | `app.js` (`clearTrainingHistory`), E2E/reset | OK |
| Estados transversais | S01 Biblioteca de estados | vazio, carregando, erro, offline, sucesso, desabilitado, foco, confirmação, mídia ausente | ações de saída/retry | Todo estado tem mensagem, causa e próxima ação; foco visível; não esconder conteúdo necessário | S01 + tokens/componentes V22 | Validar acessibilidade real (leitores de tela/contraste) na implementação |
| Escopo 100% mobile | Todos os 34 frames mobile 390×844 | viewport única · 5 abas | navegar por 5 abas | Mobile 5 abas inferiores; sem desktop/tablet; aluno e professor sempre no celular; sem rolagem horizontal | Página V22 + Design System + docs | Testar em dispositivos físicos/navegadores móveis após aprovação |

## Estados obrigatórios da S01

Vazio · Carregando · Erro · Offline · Sucesso · Desabilitado · Foco · Confirmação · Mídia ausente.

## Checklist de acessibilidade do design system

- [x] Paleta com texto sobre laranja em `Orange ink` para contraste AA/AAA.
- [x] Alvos principais (botões, campos, abas, células de navegação) desenhados com ≥44 px.
- [x] Chips compactos, células de calendário em C04, filtros, paginação, ações de professor/admin e confirmação corrigidos para ≥44 px no OpenPencil (28/12/2026).
- [x] Foco visível documentado (anel laranja 3 px + offset 2 px) e variante `Focus`.
- [x] Redução de movimento documentada (`prefers-reduced-motion`).
- [x] Contraste: 2 ajustes de texto aplicados; lint `color-contrast` com 0 erros.
- [x] Mobile-only: base 360/390/430 px em viewport única; desktop/tablet removidos.
- [ ] Validar leitores de tela e teclado reais apenas na implementação.
- [ ] Revisar textos micro abaixo de 12 px apontados pelo lint `min-text-size` na implementação (mantidos nesta fase para preservar a densidade dos frames).

## Evidências e limites desta fase

- Este documento registra a **fase visual**; não declara testes de código executados nesta rodada.
- Última suíte registrada em `docs/TESTES.md` (27/12/2026): engine 15/15, rank-api 1/1, rank-api-security OK, e2e-v21 24/24, profile-ranking 1/1, admin-teacher 1/1.
- Pré-visualizações exportadas: `reports/v22-openpencil/` (40 PNGs; pasta gerada localmente e ignorada pelo Git).
