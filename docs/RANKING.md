# Perfil, títulos e ranking online

## Como rodar

```powershell
node scripts/build-v21.mjs          # gera dist/KRATEUS-FIT-v21.html com títulos e perfil
# Conta staff/admin (defina antes de iniciar; o login administrativo fica no servidor):
$env:KRATEUS_ADMIN_LOGIN='admin'; $env:KRATEUS_ADMIN_PASSWORD='troque-esta-senha'; $env:KRATEUS_ADMIN_NAME='Administrador'; $env:KRATEUS_ADMIN_SURNAME='Krateus'
node scripts/rank-server.mjs        # serve o app + API em http://127.0.0.1:8770/
```

- `KRATEUS_ADMIN_LOGIN` aceita usuário/e-mail ou CPF; `KRATEUS_ADMIN_PASSWORD` (mínimo 8, até 128, sem caracteres de controle) cria/atualiza a conta staff com papel `admin` a cada inicialização e rebaixa para `student` qualquer admin antigo que não seja esse login, limpando o token antigo. Sem essas variáveis, o login administrativo fica desativado, nenhum admin permanece e o painel admin não carrega usuários. `KRATEUS_ADMIN_NAME`/`KRATEUS_ADMIN_SURNAME` definem o nome exibido.
- A tela inicial é o **login**; “Criar conta” só aparece ao clicar no link. Todo cadastro nasce com papel `student` (aluno); não existe mais a opção “Sou professor(a)” no cadastro.

- `PORT` muda a porta (padrão `8770`).
- `KRATEUS_RANK_SECRET` define o segredo HMAC do CPF; se ausente, o servidor cria `data/rank-server.secret` (fora do Git). Em produção, use um segredo estável e HTTPS.
- O banco fica em `data/krateus-rank.sqlite` (fora do Git). Apagar o banco zera perfis/ranking do servidor; o app continua funcionando em modo offline com os dados locais.
- Abrindo o HTML direto (`file://`) ou por um servidor estático sem `/api`, o app funciona offline: a Estrada de Conquistas, os títulos e o perfil local valem, e o ranking online aparece como indisponível.

## API

| Método | Rota | Corpo | Retorno |
|---|---|---|---|
| GET | `/api/health` | — | `{ ok, date, decayPerDay }` |
| POST | `/api/register` | `{ cpf, name, surname, password }` | `201 { token, profile }` (papel inicial `student`) ou `400/409` |
| POST | `/api/login` | `{ cpf, password }` | `{ token, profile }` ou `401` |
| POST | `/api/admin/login` | `{ login, password }` | `{ token, profile }` ou `401` (conta staff configurada por ambiente) |
| POST | `/api/logout` (Bearer) | — | `{ ok: true }`; revoga o token no servidor |
| GET | `/api/admin/users` (Bearer admin) | — | `{ users: [{ id, name, surname, role, xp, score, me }] }` sem CPF |
| POST | `/api/admin/role` (Bearer admin) | `{ userId, role: "teacher" \| "student" }` | `{ user }` ou `400/403/404` |
| POST | `/api/sync` (Bearer) | `{ name, surname, streak, equippedTitle, events: [{ id, xp }], reset? }` | `{ profile, appliedEvents }` ou `400/401/429` |
| GET | `/api/ranking` (Bearer opcional) | — | `{ date, decayPerDay, total, ranking: [{ rank, name, surname, score, streak, titleLabel, titleTier, me }] }` |

O `profile` retornado contém `{ name, surname, xp, streak, role, rank, score, equippedTitle, titleLabel, titleTier, titleCount, lastActiveDate }` — sem CPF, senha ou token.

**Eventos de XP (`events`)**: o XP não é aceito solto no corpo. O app envia eventos pendentes com IDs idempotentes: `set:s<id-sessão>:<exercício>:<série>` = +10, `bonus:s<id-sessão>` = +20 e `chest:w1..w4` = +50/+75/+100/+150. O servidor valida formato e valor, grava em `xp_events` com chave única por usuário/evento, soma só os novos, recalcula XP/pontos e devolve `appliedEvents`; repetição do mesmo evento não soma. `reset: true` zera XP, pontos, ofensiva, título e também apaga os eventos do usuário. O `xp` enviado no corpo é ignorado. O app limpa os eventos pendentes só após resposta de sucesso (enviando lotes de até 200 por sincronização) e, quando o servidor tem XP maior que o local (ex.: navegador novo), hidrata o XP/título do perfil. Se um reset online falhar por rede, o app marca `pendingServerReset`, não hidrata o XP antigo do servidor e reenvia o reset na próxima sincronização bem-sucedida.

## Segurança e CPF

- O CPF é validado pelos dígitos verificadores no cliente e no servidor, normalizado para 11 dígitos e convertido em **HMAC-SHA256** com o segredo do servidor. O banco guarda só o hash HMAC e nome/sobrenome: nenhum CPF, máscara, prefixo ou sufixo é gravado ou exibido na API, ranking, perfil ou login.
- No app local, contas novas por CPF guardam apenas `loginHash` SHA-256 com salt; o CPF não fica em texto puro nem como máscara no `localStorage` ou na interface. Contas antigas com CPF em texto puro migram para hash no primeiro login.
- Ao **apagar o histórico**, o app zera XP, baús, ofensiva, título equipado e eventos pendentes localmente e envia `reset: true`; o servidor zera `xp`, `score`, `streak`, `equipped_title`, `last_active_date` e apaga os `xp_events` do usuário. Como os títulos dependem do XP atual, todos voltam a ficar bloqueados e o ranking reflete o zero.
- Senhas usam `scrypt` assíncrono + salt aleatório no servidor e SHA-256 + salt no app offline (conta local). Sessões usam token aleatório de 32 bytes; o banco guarda apenas o hash do token e a expiração (30 dias). Cada login rotaciona o token e invalida a sessão anterior; `/api/logout` revoga o token no servidor e o app limpa o token local ao sair.
- Login/registro/login admin têm limite de 60 tentativas por minuto por IP (`429` com `Retry-After: 60`); `/api/sync` tem limite de 120 chamadas por minuto por IP. Além disso, 8 senhas erradas seguidas para o mesmo CPF/login bloqueiam novas tentativas por 10 minutos (`429` com `Retry-After: 600`), e o contador zera no login correto.
- Senhas de cadastro exigem de 8 a 128 caracteres, com pelo menos uma letra e um número, sem caracteres de controle; a senha é tratada sempre como dado opaco (nunca interpolada em SQL, HTML ou comando; consultas usam prepared statements e scrypt com salt). O campo de senha tem `maxlength=128`.
- Cabeçalhos de segurança nas respostas: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` e `Referrer-Policy: no-referrer`.
- O ranking público mostra apenas nome, sobrenome, título equipado, pontos e ofensiva.
- Isto é uma API local para uso no mesmo computador/rede confiável. Para internet: publique atrás de HTTPS, troque o segredo, use rate limit externo também e não exponha o SQLite. O servidor não tem CORS aberto (same-origin).

## Papéis, conta staff/admin e professores

- Papéis: `student` (aluno, padrão), `teacher` (professor) e `admin` (administrador/staff). O cadastro cria sempre `student`; o campo `role` enviado no `/api/sync` é ignorado.
- **Somente um admin/staff** acessa `/api/admin/users` e `/api/admin/role`. Aluno/professor recebem `403`. A conta `admin` não pode ser rebaixada por `/api/admin/role`.
- No app, a conta staff entra no **Painel administrativo** e vê a lista de usuários do ranking online (por CPF), com o papel de cada um e os botões **Tornar professor** / **Remover professor**. Ao promover, o usuário recebe `role: "teacher"` no próximo login (ou sincronização de perfil) e passa a abrir o painel do professor; ao remover, volta a aluno.
- A conta staff é criada/atualizada pelo servidor a partir de `KRATEUS_ADMIN_LOGIN`, `KRATEUS_ADMIN_PASSWORD`, `KRATEUS_ADMIN_NAME` e `KRATEUS_ADMIN_SURNAME`. No app local, faça o cadastro/login com o mesmo login e senha para receber o token administrativo; se o login for usuário/e-mail, o app chama `/api/admin/login`; se for CPF, usa o login normal do servidor. **Troque a senha padrão antes de expor o servidor.** Em um navegador sem conta local, quando a API está disponível, a tela de login valida o CPF ou a conta staff/admin direto no servidor e cria a conta local com o papel retornado (`student` faz onboarding; `teacher`/`admin` entram no painel).
- Usuários sem conta no ranking online (cadastro local só com usuário/e-mail e sem ativar o ranking por CPF) não aparecem no painel admin. Alunos cadastrados manualmente pelo professor continuam locais no navegador.

## Pontuação, inatividade e títulos

- **XP total** (`xp`) só cresce com treino e baús; é a base dos títulos e nunca é gasto.
- **Pontos no ranking** (`score`) recebem os mesmos ganhos de XP, mas perdem 20 pontos por dia inteiro sem atividade registrada (`DECAY_PER_DAY = 20`), com piso em 0. O dia da última atividade e o dia atual (ainda dá para treinar) não contam; 1 dia completo sem treinar já gera 1 desconto. O desconto sofrido permanece quando a pessoa volta a treinar, e o XP novo é somado por cima. A ofensiva (`streak`) continua ignorando dias de descanso do plano, como na Estrada de Conquistas.
- **100 títulos** em `src/v21/titles.js`, em seis raridades (Bronze, Prata, Ouro, Platina, Diamante, Lendário), de 1.000 XP (`Recruta do Ferro`) a 500.000 XP (`Lenda Krateus`). Inclui nomes como `Rei da Flexão`, `Rainha da Flexão`, `Rei da Barra Fixa`, `Guerreiro de Aço` e `General da Constância`. Desbloqueiam automaticamente pelo XP acumulado; o servidor rejeita equipar título ainda bloqueado. Equipar não gasta XP.
- O título equipado aparece no perfil e no ranking; a Estrada de Conquistas tem 4 semanas (5 treinos cada) com baús de +50/+75/+100/+150 XP resgatáveis no progresso.
- **Limites conhecidos:** o servidor valida formato dos eventos de XP, recompensas permitidas, idempotência e limites de taxa, mas não há prova criptográfica de que o treino aconteceu de verdade; um cliente autenticado determinado ainda pode fabricar eventos válidos ao longo do tempo. A ofensiva (`streak`) ainda é enviada pelo cliente no sync (não é calculada no servidor). O histórico de treinos/sessões, baús locais e perfis/alunos de professor continuam locais no navegador; o servidor sincroniza perfil, XP, ranking, título e papel, e o XP/título do servidor hidrata o estado local quando é maior. Não há recuperação de senha por e-mail.
