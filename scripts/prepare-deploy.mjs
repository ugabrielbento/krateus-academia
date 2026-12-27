// Prepara os pacotes de hospedagem em `deploy/` a partir do build v21 atual.
// Gera: deploy/static (qualquer hospedagem estática/index.html) e deploy/node (app + API de ranking/perfil).
// Uso: npm run deploy:prepare
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = rel => path.join(root, rel);
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: root, stdio: 'inherit', ...opts });

// 1) Build sempre atualizado
if (run(process.execPath, ['scripts/build-v21.mjs']).status !== 0) {
  console.error('Falha no build v21; deploy não gerado.');
  process.exit(1);
}
const builtHtml = p('dist/KRATEUS-FIT-v21.html');
if (!fs.existsSync(builtHtml)) { console.error('Build ausente: dist/KRATEUS-FIT-v21.html'); process.exit(1); }

// 2) Limpa e recria deploy/
const deploy = p('deploy');
fs.rmSync(deploy, { recursive: true, force: true });
const staticDir = path.join(deploy, 'static');
const nodeDir = path.join(deploy, 'node');
fs.mkdirSync(staticDir, { recursive: true });
fs.mkdirSync(path.join(nodeDir, 'dist'), { recursive: true });
fs.mkdirSync(path.join(nodeDir, 'scripts'), { recursive: true });
fs.mkdirSync(path.join(nodeDir, 'src/v21'), { recursive: true });
fs.mkdirSync(path.join(nodeDir, 'data'), { recursive: true });

// 3) Pacote estático (upload direto / zip): index.html + card social do link
const socialCard = p('assets/brand/social-card.jpg');
if (!fs.existsSync(socialCard)) {
  console.error('Card social ausente: assets/brand/social-card.jpg. Rode node scripts/make-social-card.mjs antes do deploy.');
  process.exit(1);
}
fs.copyFileSync(builtHtml, path.join(staticDir, 'index.html'));
fs.copyFileSync(socialCard, path.join(staticDir, 'social-card.jpg'));
const favicons = ['favicon.ico', 'favicon.svg', 'favicon-32.png', 'favicon-192.png', 'apple-touch-icon.png'];
for (const name of favicons) {
  const src = p('assets/brand/' + name);
  if (!fs.existsSync(src)) { console.error(`Favicon ausente: assets/brand/${name}. Rode node scripts/make-favicon.mjs.`); process.exit(1); }
  fs.copyFileSync(src, path.join(staticDir, name));
}
fs.writeFileSync(path.join(staticDir, '.nojekyll'), '');
fs.writeFileSync(path.join(staticDir, 'robots.txt'), 'User-agent: *\nAllow: /\n');
fs.writeFileSync(path.join(staticDir, 'README-DEPLOY.txt'), [
  'KRATEUS FIT v21 — pacote estático',
  '',
  'Envie TODO o conteúdo desta pasta (index.html, social-card.jpg, favicon.ico, favicon.svg, favicon-32.png, favicon-192.png, apple-touch-icon.png, .nojekyll, robots.txt) para a raiz pública do host.',
  'Funciona em qualquer hospedagem estática: Netlify Drop, Cloudflare Pages, Vercel, GitHub Pages, Hostinger (public_html), etc.',
  'O index.html é um arquivo único offline com mídias embutidas (~78 MB).',
  'Sem servidor Node, o app funciona com conta local, professor, perfis, títulos, Estrada de Conquistas e IMC;',
  'apenas o ranking online (/api) fica indisponível.',
  '',
  'Antes de publicar publicamente, confirme os direitos das mídias (Gym visual, ExerciseGIF, PasteLift e free-exercise-db).',
  'Uso acadêmico local sem redistribuição pública conforme registrado no projeto.',
  '',
].join('\r\n'));
// Também deixa dist/index.html para quem preferir subir a pasta dist inteira.
fs.copyFileSync(builtHtml, p('dist/index.html'));

// 4) Pacote Node (app + API /api/health, /api/register, /api/login, /api/sync, /api/ranking)
fs.copyFileSync(builtHtml, path.join(nodeDir, 'dist/KRATEUS-FIT-v21.html'));
fs.copyFileSync(socialCard, path.join(nodeDir, 'dist/social-card.jpg'));
for (const name of favicons) fs.copyFileSync(p('assets/brand/' + name), path.join(nodeDir, 'dist', name));
fs.copyFileSync(p('scripts/rank-server.mjs'), path.join(nodeDir, 'scripts/rank-server.mjs'));
fs.copyFileSync(p('src/v21/titles.js'), path.join(nodeDir, 'src/v21/titles.js'));
fs.writeFileSync(path.join(nodeDir, 'package.json'), JSON.stringify({
  name: 'krateus-fit-host', version: '21.0.0', private: true, type: 'module',
  description: 'KRATEUS FIT v21 — app offline + API local de perfil/ranking para hospedagem',
  engines: { node: '>=22.5.0' },
  scripts: { start: 'node scripts/rank-server.mjs' },
}, null, 2) + '\n');
fs.writeFileSync(path.join(nodeDir, 'Dockerfile'), [
  'FROM node:24-bookworm-slim',
  'ENV NODE_ENV=production HOST=0.0.0.0 PORT=8770',
  'WORKDIR /app',
  'COPY package.json ./package.json',
  'COPY scripts/rank-server.mjs ./scripts/rank-server.mjs',
  'COPY src/v21/titles.js ./src/v21/titles.js',
  'COPY dist/KRATEUS-FIT-v21.html ./dist/KRATEUS-FIT-v21.html',
  'COPY dist/social-card.jpg ./dist/social-card.jpg',
  'COPY dist/favicon.ico ./dist/favicon.ico',
  'COPY dist/favicon.svg ./dist/favicon.svg',
  'COPY dist/favicon-32.png ./dist/favicon-32.png',
  'COPY dist/favicon-192.png ./dist/favicon-192.png',
  'COPY dist/apple-touch-icon.png ./dist/apple-touch-icon.png',
  'RUN mkdir -p /app/data /data && chown -R node:node /app /data',
  'USER node',
  'EXPOSE 8770',
  'HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD node -e "fetch(\'http://127.0.0.1:\'+(process.env.PORT||8770)+\'/api/health\').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"',
  'CMD ["node","scripts/rank-server.mjs"]',
  '',
].join('\n'));
fs.writeFileSync(path.join(nodeDir, '.dockerignore'), [
  'node_modules', '.git', '.env', '.env.*', 'data/*.sqlite*', 'data/rank-server.secret', 'data/*.db*', '',
].join('\n'));
fs.writeFileSync(path.join(nodeDir, 'Procfile'), 'web: node scripts/rank-server.mjs\n');
fs.writeFileSync(path.join(nodeDir, 'render.yaml'), [
  'services:',
  '  - type: web',
  '    name: krateus-fit',
  '    runtime: docker',
  '    plan: starter',
  '    envVars:',
  '      - key: NODE_ENV',
  '        value: production',
  '      - key: KRATEUS_RANK_SECRET',
  '        generateValue: true',
  '      - key: DATA_DIR',
  '        value: /data',
  '      - key: KRATEUS_ADMIN_LOGIN',
  '        value: admin',
  '      - key: KRATEUS_ADMIN_PASSWORD',
  '        generateValue: true',
  '      - key: KRATEUS_ADMIN_NAME',
  '        value: Administrador',
  '      - key: KRATEUS_ADMIN_SURNAME',
  '        value: Krateus',
  '    disk:',
  '      name: krateus-data',
  '      mountPath: /data',
  '      sizeGB: 1',
  '',
].join('\n'));
fs.writeFileSync(path.join(nodeDir, 'README-DEPLOY.txt'), [
  'KRATEUS FIT v21 — pacote Node (app + API de perfil/ranking)',
  '',
  'Requisitos: Node.js 22.5+ (recomendado 24) para o módulo nativo node:sqlite.',
  'Rodar local:  npm start   (ou node scripts/rank-server.mjs) e abrir http://127.0.0.1:8770/',
  'Porta/host: variáveis PORT (padrão 8770) e HOST (produção usa 0.0.0.0).',
  'Banco/segredo: use DATA_DIR=/data (disco persistente) ou KRATEUS_DB_PATH=/data/krateus-rank.sqlite',
  'e KRATEUS_RANK_SECRET com um segredo longo e estável. Sem isso, o servidor cria data/ efêmero.',
  'Docker: docker build -t krateus-fit . ; docker run -p 8770:8770 -e KRATEUS_RANK_SECRET=... -v krateus-data:/data krateus-fit',
  'Hospedagens: envie esta pasta (ou um zip dela) para Render/Railway/Fly/VPS com Docker ou Node;',
  'o Procfile e o render.yaml estão prontos. Ative HTTPS no painel do provedor.',
  'Admin/staff: defina KRATEUS_ADMIN_LOGIN, KRATEUS_ADMIN_PASSWORD, KRATEUS_ADMIN_NAME e KRATEUS_ADMIN_SURNAME.',
  'Sem essas variáveis ninguém vira professor; todo cadastro começa como aluno.',
  'Saúde: GET /api/health. App em / (index) ou /dist/KRATEUS-FIT-v21.html.',
  'Backup: copie o arquivo SQLite de DATA_DIR; ele guarda perfis/ranking/títulos (sem CPF em texto puro).',
  '',
  'Antes de publicar publicamente, confirme os direitos das mídias embutidas (Gym visual, ExerciseGIF, PasteLift, free-exercise-db).',
  'Uso acadêmico local sem redistribuição pública conforme registrado no projeto.',
  '',
].join('\r\n'));

// 5) Zips opcionais no Windows (facilita upload em hospedagens com upload de arquivo)
if (process.platform === 'win32') {
  const ps = (cmd) => run('powershell.exe', ['-NoProfile', '-Command', cmd]);
  ps(`Compress-Archive -Path '${staticDir.replace(/'/g, "''")}\\*' -DestinationPath '${p('deploy/KRATEUS-FIT-static.zip').replace(/'/g, "''")}' -Force`);
  ps(`Compress-Archive -Path '${nodeDir.replace(/'/g, "''")}\\*' -DestinationPath '${p('deploy/KRATEUS-FIT-node.zip').replace(/'/g, "''")}' -Force`);
}

console.log('Deploy pronto em deploy/:');
console.log(' - deploy/static/index.html  (upload estático; zip em deploy/KRATEUS-FIT-static.zip)');
console.log(' - deploy/node/              (Node/Docker: app + API; zip em deploy/KRATEUS-FIT-node.zip)');
console.log(`Tamanho do HTML: ${(fs.statSync(builtHtml).size / 1024 / 1024).toFixed(1)} MB`);
