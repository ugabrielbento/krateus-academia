# Anatomia 3D — preservação e bloqueio

## Atualização 26/12/2026 (v21)

- As fontes v20 chegaram em `sources/received-v20/`; o build atual é `dist/KRATEUS-FIT-v21.html` sobre a base anatômica/dados da v20.
- **Boneco 3D estático**: o visualizador do treino (`#muscle3Dmini`) e o diálogo ampliado (`#muscle3Dlarge`) não pulsam nem giram sozinhos; desenham só quando há interação/zoom/rotação manual. Corpo em cinza, **músculos principais em vermelho** (`#ff384d`) e **secundários em laranja** (`#ffac45`), destacando apenas os grupos do exercício atual.
- A biblioteca continua sem visualizador 3D (regra preservada); o GIF 2D de execução fica em área separada do visualizador anatômico (743 exercícios ativos com GIF 2D; nenhum GIF/vídeo 3D de execução).
- O seletor de modelo “Anatomia · Masculino · Feminino” do cabeçalho foi removido; o modelo anatômico (masculino/feminino) é definido pelo gênero do cadastro/onboarding e permanece o mesmo ao ajustar a divisão em “Ajustar plano”. O diálogo ampliado e o runtime continuam aceitando o perfil recebido.
- O teste animado 3D/Grease Pencil de `Arm_Circles` não foi integrado.
- **Catálogo ativo em 26/12/2026: 743 exercícios** (Força + Levantamento básico + Alongamento); 154 exercícios de Aeróbico/Pliometria/Provas de força/Levantamento olímpico foram removidos do app. A anatomia 3D não foi alterada por esse filtro e segue funcionando no visualizador (`#muscle3Dmini` e `#muscle3Dlarge`, WebGL).
- A referência a “v17/v20/v21 ausentes” nas seções abaixo é histórica da linha de base v15.1.

## Regra (linha de base)

A anatomia aprovada é a v17 ou posterior equivalente. A v15 é apenas fallback. O prompt manda pedir os arquivos v17/v20/v21 ao usuário antes de substituir a anatomia aprovada. Esses arquivos não foram encontrados nas fontes recebidas.

## O que existe e foi preservado na v15.1

- Script de anatomia 3D mantido **sem edição**: `KRATEUS FIT – Anatomical mesh adapted from human-muscle-rig, CC BY 4.0` no bloco de anatomia da v15.
- Visualizador menor no treino (`#muscle3Dmini`) e diálogo ampliado (`#muscle3Ddialog`), em WebGL, com:
  - modelos masculino/feminino conforme seleção de modelo;
  - vista inicial frontal ou traseira conforme músculos do exercício;
  - rotação por arraste, frente/costas, zoom ±, ajuste, foco muscular, opacidade, isolar/limpar seleção, legenda em português e identificação ao clicar/toque;
  - textura/iluminação de fibra muscular ilustrativa e aviso de que o destaque não mede ativação individual.
- Sem movimento 3D, sem roupas ou detalhes íntimos, sem visualizador 2D no lugar do 3D, sem 3D na biblioteca. O GIF de execução fica em área separada do visualizador.
- No build v15.1, nenhum patch altera o script de anatomia, malha, shaders ou controles.

## Verificação executada

- Chrome 159 desktop offline: contexto WebGL ativo, não perdido, renderização visível no mini e no diálogo; console sem erros; ampliar, zoom e vista costas acionados; captura `reports/shots/desktop-3d-dialog.png`.
- Edge 159 desktop offline: WebGL ativo e renderização sem erro; captura `reports/shots/edge-home.png`.
- Capturas foram inspecionadas visualmente: figura humana cinza; músculos principais e secundários destacados; controle de opacidade em 56%; legenda PT-BR presente.

## O que não foi possível confirmar / divergência

1. **v17/v20/v21 ausentes**: não é possível afirmar que a anatomia da v15 seja a versão aprovada nem verificar paridade com ela. O bloqueio permanece.
2. Na v15, o diálogo ampliado usa uma paleta de várias cores para músculos secundários (por exemplo, panturrilhas laranja, glúteos roxo, posteriores da coxa ciano) e o marcador “Foco muscular” já inicia pressionado. O mini visualizador frontal mostrou principal vermelho e secundário laranja, mas a regra “principais vermelhos e secundários laranja” não vale para todos os secundários no diálogo grande da v15. **Isso não foi corrigido** para não alterar a anatomia sem a referência aprovada; deve ser conferido na v17+ ou decidido pelo usuário.
3. Rotação por arraste, isolamento e clique em músculo existem no código preservado, mas não têm teste automatizado dedicado nesta etapa; apenas zoom, vista costas, abertura/fechamento e renderização WebGL foram acionados em E2E.
4. `login/perfis` citado no prompt não existe na v15; só há seleção de modelo masculino/feminino. Não foi inventado.

## Próximo passo necessário

Fornecer os HTMLs v17/v20/v21 (ou indicar onde estão) e confirmar a regra de cores dos secundários. Só então comparar a v15 com a versão aprovada, portar os patches e validar paridade anatômica.
