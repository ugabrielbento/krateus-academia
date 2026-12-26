# Hospedagem — KRATEUS FIT v21

## Caminho mais rápido (tudo já preparado)

```powershell
node scripts/prepare-deploy.mjs
# equivale a: npm run deploy:prepare (use npm.cmd se o PowerShell bloquear npm.ps1)
```

Isso gera a pasta `deploy/` (fora do Git) com **dois pacotes prontos**:

| Pacote | Pasta | Para onde enviar | O que funciona |
|---|---|---|---|
| **Estático** | `deploy/static/index.html` + `social-card.jpg` + `.nojekyll` + `robots.txt` | Qualquer hospedagem estática (Hostinger `public_html`, Netlify Drop, Cloudflare Pages, Vercel, GitHub Pages) | App completo offline: conta local, onboarding, calendário, treino, biblioteca, IMC, professor(a), alunos locais, preview de GIF, títulos, Estrada de Conquistas. Ranking online fica indisponível (modo offline). O `social-card.jpg` é o card 1200×630 exibido quando o link é compartilhado. |
| **Node/Docker** | `deploy/node/` | Render, Railway, Fly.io, VPS ou host com Node 22.5+ / Docker | Tudo do estático **+ API** `/api/health`, `/api/register`, `/api/login`, `/api/sync`, `/api/ranking` (perfil/ranking online por CPF). |

No Windows, o comando também gera `deploy/KRATEUS-FIT-static.zip` e `deploy/KRATEUS-FIT-node.zip` para upload direto em painéis que pedem arquivo zip.

## Opção 1 — Hospedagem estática (sem servidor)

1. Rode `node scripts/prepare-deploy.mjs` (ou `npm.cmd run deploy:prepare`).
2. Envie o conteúdo de `deploy/static/` (ou o zip `deploy/KRATEUS-FIT-static.zip`) para a raiz pública do host: `public_html`, `www`, ou upload do zip no Netlify Drop/Cloudflare Pages.
3. Abra o domínio. O `index.html` é o app completo, arquivo único offline (~78 MB), sem dependências externas.
4. O ranking online avisa que está indisponível; perfil, títulos, professor e treinos continuam locais no navegador.
5. O pacote leva `social-card.jpg` (1200×630) para o card do link; as metatags apontam para `/social-card.jpg` na raiz do domínio e, no pacote Node, `GET /social-card.jpg` serve a imagem. Ao publicar em subpasta ou com domínio próprio, troque `og:image`/`twitter:image` para a URL absoluta final (ex.: `https://seudominio.com/social-card.jpg`) para o WhatsApp/X/Facebook buscarem o card.

## Opção 2 — Node/Docker (app + API de perfil/ranking)

### Teste local antes de enviar
```powershell
cd deploy\node
node scripts/rank-server.mjs          # http://127.0.0.1:8770/
# ou: npm start
```

### Variáveis de ambiente (produção)
| Variável | Para quê | Exemplo |
|---|---|---|
| `PORT` | Porta HTTP (o host geralmente define) | `8770` |
| `HOST` | Interface de escuta | `0.0.0.0` em produção (padrão local `127.0.0.1`) |
| `NODE_ENV` | Ativa `HOST=0.0.0.0` por padrão | `production` |
| `KRATEUS_RANK_SECRET` | Segredo HMAC do CPF (estável; não troque depois) | valor aleatório longo |
| `DATA_DIR` | Pasta persistente para banco/segredo | `/data` |
| `KRATEUS_DB_PATH` | Caminho explícito do SQLite (opcional) | `/data/krateus-rank.sqlite` |
| `KRATEUS_ADMIN_LOGIN` | Login da conta staff/admin (usuário, e-mail ou CPF) | `admin` |
| `KRATEUS_ADMIN_PASSWORD` | Senha da conta staff/admin (mín. 6; troque) | valor forte gerado |
| `KRATEUS_ADMIN_NAME` | Nome exibido do admin/staff | `Administrador` |
| `KRATEUS_ADMIN_SURNAME` | Sobrenome exibido do admin/staff | `Krateus` |

- Sem `KRATEUS_ADMIN_LOGIN`/`KRATEUS_ADMIN_PASSWORD`, o login administrativo e o painel admin ficam desativados; alunos continuam criando conta como `student` e ninguém vira professor sem admin.
- Sem `KRATEUS_RANK_SECRET`, o servidor cria `data/rank-server.secret` (use segredo fixo em produção).
- O banco SQLite guarda usuários do ranking; **use disco persistente** (`DATA_DIR=/data` no Render/Railway/VPS). Sem disco persistente, dados somem no redeploy.
- Saúde: `GET /api/health`. App: `/` ou `/dist/KRATEUS-FIT-v21.html`.
- HTTPS: ative no painel do provedor (Render/Railway/Fly já fornecem TLS gerenciado).

### Docker
```powershell
docker build -t krateus-fit .
docker run -p 8770:8770 -e KRATEUS_RANK_SECRET="troque-por-um-segredo-longo" -e DATA_DIR=/data -e KRATEUS_ADMIN_LOGIN=admin -e KRATEUS_ADMIN_PASSWORD="troque-esta-senha-admin" -v krateus-data:/data krateus-fit
```
Arquivos prontos na raiz: `Dockerfile`, `.dockerignore`, `Procfile`, `render.yaml`.

### Render
1. Suba o projeto (ou o conteúdo de `deploy/node/`) para um repositório/seu provedor.
2. Use o `render.yaml` (Web Service Docker, disco persistente em `/data`, `KRATEUS_RANK_SECRET` gerado) ou crie o serviço manualmente com Dockerfile na raiz.
3. O app responde na URL `https://...` do Render; `/api/health` serve de health check.

## Depois de publicar (checklist)
- Abra o site, crie uma conta local de teste, entre na **Biblioteca**, **Anatomia 3D**, **IMC**, **Professor** e faça um treino curto.
- No pacote Node, teste `GET /api/health` e o ranking com um CPF de teste; confirme que `/data` persiste após redeploy.
- Faça backup do arquivo `.sqlite` periodicamente.
- **Direitos de mídia:** o HTML contém GIFs/mídias de Gym visual, ExerciseGIF, PasteLift e free-exercise-db; o projeto registra uso acadêmico local sem redistribuição pública. Antes de publicar publicamente/comercialmente, confirme as licenças ou substitua essas mídias.
- A API de ranking é local/confiável por origem e não prova XP criptograficamente; para internet, mantenha HTTPS, limite tentativas no proxy do host e não exponha o SQLite.

## Limitação atual
A ala do professor e os alunos são locais neste navegador (offline), inclusive no pacote Node; a API atual cobre perfil/ranking por CPF, não sincroniza treinos/alunos entre dispositivos.
