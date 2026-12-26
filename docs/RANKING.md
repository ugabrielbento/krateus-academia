# Perfil, títulos e ranking online

## Como rodar

```powershell
node scripts/build-v21.mjs          # gera dist/KRATEUS-FIT-v21.html com títulos e perfil
node scripts/rank-server.mjs        # serve o app + API em http://127.0.0.1:8770/
```

- `PORT` muda a porta (padrão `8770`).
- `KRATEUS_RANK_SECRET` define o segredo HMAC do CPF; se ausente, o servidor cria `data/rank-server.secret` (fora do Git). Em produção, use um segredo estável e HTTPS.
- O banco fica em `data/krateus-rank.sqlite` (fora do Git). Apagar o banco zera perfis/ranking do servidor; o app continua funcionando em modo offline com os dados locais.
- Abrindo o HTML direto (`file://`) ou por um servidor estático sem `/api`, o app funciona offline: a Estrada de Conquistas, os títulos e o perfil local valem, e o ranking online aparece como indisponível.

## API

| Método | Rota | Corpo | Retorno |
|---|---|---|---|
| GET | `/api/health` | — | `{ ok, date, decayPerDay }` |
| POST | `/api/register` | `{ cpf, name, surname, password }` | `201 { token, profile }` ou `400/409` |
| POST | `/api/login` | `{ cpf, password }` | `{ token, profile }` ou `401` |
| POST | `/api/sync` (Bearer) | `{ name, surname, xp, streak, equippedTitle }` | `{ profile }` |
| GET | `/api/ranking` (Bearer opcional) | — | `{ date, decayPerDay, total, ranking: [{ rank, name, surname, score, streak, titleLabel, titleTier, me }] }` |

O `profile` retornado contém `{ name, surname, xp, streak, rank, score, equippedTitle, titleLabel, titleTier, titleCount, lastActiveDate }` — sem CPF, senha ou token.

## Segurança e CPF

- O CPF é validado pelos dígitos verificadores no cliente e no servidor, normalizado para 11 dígitos e convertido em **HMAC-SHA256** com o segredo do servidor. O banco guarda só o hash HMAC e nome/sobrenome: nenhum CPF, máscara, prefixo ou sufixo é gravado ou exibido na API, ranking, perfil ou login.
- No app local, contas novas por CPF guardam apenas `loginHash` SHA-256 com salt; o CPF não fica em texto puro nem como máscara no `localStorage` ou na interface. Contas antigas com CPF em texto puro migram para hash no primeiro login.
- Ao **apagar o histórico**, o app zera XP, baús, ofensiva e título equipado localmente e envia `reset: true`; o servidor zera `xp`, `score`, `streak` e `equipped_title` (e `last_active_date`). Como os títulos dependem do XP atual, todos voltam a ficar bloqueados e o ranking reflete o zero.
- Senhas usam `scrypt` + salt aleatório no servidor e SHA-256 + salt no app offline (conta local). Sessões usam token aleatório de 32 bytes; o banco guarda apenas o hash do token. Cada login rotaciona o token (sessão anterior deixa de valer).
- O ranking público mostra apenas nome, sobrenome, título equipado, pontos e ofensiva.
- Isto é uma API local para uso no mesmo computador/rede confiável. Para internet: publique atrás de HTTPS, troque o segredo, limite tentativas de login e não exponha o SQLite. O servidor não tem CORS aberto (same-origin).

## Pontuação, inatividade e títulos

- **XP total** (`xp`) só cresce com treino e baús; é a base dos títulos e nunca é gasto.
- **Pontos no ranking** (`score`) recebem os mesmos ganhos de XP, mas perdem 20 pontos por dia inteiro sem atividade registrada (`DECAY_PER_DAY = 20`), com piso em 0. O dia da última atividade e o dia atual (ainda dá para treinar) não contam; 1 dia completo sem treinar já gera 1 desconto. O desconto sofrido permanece quando a pessoa volta a treinar, e o XP novo é somado por cima. A ofensiva (`streak`) continua ignorando dias de descanso do plano, como na Estrada de Conquistas.
- **100 títulos** em `src/v21/titles.js`, em seis raridades (Bronze, Prata, Ouro, Platina, Diamante, Lendário), de 1.000 XP (`Recruta do Ferro`) a 500.000 XP (`Lenda Krateus`). Inclui nomes como `Rei da Flexão`, `Rainha da Flexão`, `Rei da Barra Fixa`, `Guerreiro de Aço` e `General da Constância`. Desbloqueiam automaticamente pelo XP acumulado; o servidor rejeita equipar título ainda bloqueado. Equipar não gasta XP.
- O título equipado aparece no perfil e no ranking; a Estrada de Conquistas tem 4 semanas (5 treinos cada) com baús de +50/+75/+100/+150 XP resgatáveis no progresso.
- **Limites conhecidos:** o servidor valida formato, CPF único, senha e título desbloqueado, mas confia no XP enviado pelo cliente (não há prova criptográfica de treino). O histórico de treinos não é sincronizado entre dispositivos; só perfil/ranking/título. Não há recuperação de senha por e-mail.
