# Estrada de Conquistas, perfil, títulos e ranking — desenho

## Objetivo
Deixar o XP viciante como no Duolingo, mas para musculação: uma estrada de conquistas com semanas, baús de XP, ofensiva em destaque, perfil individual, 100 títulos difíceis de desbloquear e ranking online por CPF protegido.

## O que entra
- **Estrada de Conquistas** no modal de Progresso: 4 semanas de 5 treinos (20 nós), 3 nós por semana (marco, marco, baú). Concluídos em verde, próximo em laranja pulsando, futuros bloqueados. Baús liberam +50/+75/+100/+150 XP com botão “Resgatar”; o XP só entra no clique (não altera pontuação antiga). Estado aditivo `state.chests`.
- **Ofensiva**: número de treinos seguidos (dias de descanso não quebram) visível no chip de XP do cabeçalho (`🔥 N`) e em destaque no modal.
- **Tela de treino concluído**: se um baú foi liberado, mostra o gancho “Baú da Semana X liberado: resgate +N XP em Ver progresso”.
- **Perfil** (novo botão na barra inferior): nome + sobrenome, título equipado, XP total, ofensiva, títulos desbloqueados, posição/pontos no ranking online, ranking dos usuários e catálogo de 100 títulos.
- **Cadastro**: passa a pedir Nome e Sobrenome além de CPF/usuário/e-mail + senha. O nome aparece no perfil e ranking.
- **Títulos**: `src/v21/titles.js` (fonte única app + servidor), 100 nomes em 6 raridades, de 1.000 a 500.000 XP. Desbloqueiam pelo XP acumulado (sem gastar XP) e podem ser equipados; servidor valida título bloqueado.
- **API local** (`scripts/rank-server.mjs`): cadastro/login por CPF, sync de perfil/XP/título, ranking. CPF vira HMAC-SHA256 com segredo do servidor; app local guarda só hash+salt, sem máscara nem exibição de CPF no login, perfil ou ranking; senha scrypt/salt; token aleatório com hash no banco. Ranking mostra só nome, sobrenome, título e pontos. Apagar histórico zera XP/ranking/título e rebloqueia os títulos.
- **Ranking**: pontos acompanham o XP, mas perdem 20 pontos por dia inteiro sem atividade (piso 0); o desconto permanece ao voltar e o XP novo é somado. Ofensiva da estrada ignora descanso.
- **Offline**: sem servidor (file:// ou estático), Estrada, títulos e perfil local funcionam; ranking online fica indisponível com orientação para subir o servidor.

## Fora do escopo / decisões
- Sem arte para títulos (pedido: só texto) e sem ranking com pessoas fictícias.
- Sem sincronização de histórico de treinos entre dispositivos; API cobre perfil, ranking e título.
- O servidor confia no XP enviado pelo cliente (valida formato e título); produção exigiria HTTPS/rate-limit e, para anti-cheat forte, registrar eventos de treino no servidor.

## Arquivos
- `src/v21/titles.js`, `src/v21/app.js`, `src/v21/app.css`, `src/v21/index.template.html`, `scripts/build-v21.mjs`
- `scripts/rank-server.mjs`, `docs/RANKING.md`, `.gitignore`, `package.json`
- `tests/rank-api.test.mjs`, `tests/profile-ranking.mjs`, `tests/e2e-v21.mjs`, `tests/helpers-v21.mjs`
