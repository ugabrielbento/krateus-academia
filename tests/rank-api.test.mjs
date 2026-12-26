// Teste da API local de perfil/ranking/títulos (sem navegador).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startRankServer } from '../scripts/rank-server.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'krateus-rank-'));
const dbPath = path.join(tmp, 'rank.sqlite');
let today = '2026-12-01';
const srv = await startRankServer({ port: 0, dbPath, secret: 'test-secret-rank-api-0123456789abcdef', dateProvider: () => today });
const base = `http://127.0.0.1:${srv.port}`;
async function api(route, { method = 'GET', body = null, token = null } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + route, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let data = null; try { data = await res.json(); } catch { /* resposta sem JSON */ }
  return { status: res.status, data };
}
try {
  let r = await api('/api/health');
  assert.equal(r.status, 200); assert.equal(r.data.ok, true); assert.equal(r.data.date, '2026-12-01'); assert.equal(r.data.decayPerDay, 20);

  // validações de cadastro
  r = await api('/api/register', { method: 'POST', body: { cpf: '111.111.111-11', name: 'Maria', surname: 'Silva', password: 'senha123' } });
  assert.equal(r.status, 400); assert.match(r.data.error, /CPF inválido/);
  r = await api('/api/register', { method: 'POST', body: { cpf: '529.982.247-25', name: '', surname: 'Silva', password: 'senha123' } });
  assert.equal(r.status, 400); assert.match(r.data.error, /nome válido/);
  r = await api('/api/register', { method: 'POST', body: { cpf: '529.982.247-25', name: 'Maria', surname: 'Silva', password: '123' } });
  assert.equal(r.status, 400); assert.match(r.data.error, /senha/);

  // cadastro por CPF: sem CPF nem senha em texto puro na resposta/banco
  r = await api('/api/register', { method: 'POST', body: { cpf: '529.982.247-25', name: 'Maria', surname: 'Silva', password: 'senha123' } });
  assert.equal(r.status, 201); assert.match(r.data.token, /^[a-f0-9]{64}$/);
  const aToken = r.data.token;
  assert.equal(r.data.profile.name, 'Maria'); assert.equal(r.data.profile.surname, 'Silva'); assert.equal(r.data.profile.xp, 0);
  assert.ok(!JSON.stringify(r.data).includes('52998224725') && !JSON.stringify(r.data).includes('529.982.247-25'), 'CPF não aparece na resposta');
  assert.ok(!JSON.stringify(r.data).includes('senha123'), 'senha não aparece na resposta');
  const rawDb = fs.readFileSync(dbPath);
  assert.equal(rawDb.includes('52998224725'), false, 'CPF em texto puro não vai para o SQLite');
  assert.equal(rawDb.includes('529.982.247-25'), false, 'CPF formatado não vai para o SQLite');
  assert.equal(rawDb.includes('***.***.***-25'), false, 'nem máscara de CPF é guardada');
  assert.equal(rawDb.includes('senha123'), false, 'senha em texto puro não vai para o SQLite');

  // CPF duplicado (mesmo formatado de outro jeito) é rejeitado
  r = await api('/api/register', { method: 'POST', body: { cpf: '52998224725', name: 'Outra', surname: 'Pessoa', password: 'senha123' } });
  assert.equal(r.status, 409);

  // login: senha errada e certa
  r = await api('/api/login', { method: 'POST', body: { cpf: '529.982.247-25', password: 'errada1' } });
  assert.equal(r.status, 401);
  r = await api('/api/login', { method: 'POST', body: { cpf: '529.982.247-25', password: 'senha123' } });
  assert.equal(r.status, 200); const aToken2 = r.data.token; assert.notEqual(aToken2, aToken);
  r = await api('/api/sync', { method: 'POST', token: aToken, body: { name: 'Maria', surname: 'Silva', xp: 1000, streak: 1, equippedTitle: null, today: '2026-12-01' } });
  assert.equal(r.status, 401, 'token antigo é invalidado no novo login');
  r = await api('/api/register', { method: 'POST', body: { cpf: '111.444.777-35', name: 'João', surname: 'Souza', password: 'outra123' } });
  assert.equal(r.status, 201); const bToken = r.data.token;

  // XP sobe, ranqueia e títulos desbloqueiam por XP
  r = await api('/api/sync', { method: 'POST', token: aToken2, body: { name: 'Maria', surname: 'Silva', xp: 1000, streak: 3, equippedTitle: 't001', today: '2026-12-01' } });
  assert.equal(r.status, 200); assert.equal(r.data.profile.xp, 1000); assert.equal(r.data.profile.score, 1000); assert.equal(r.data.profile.rank, 1);
  assert.equal(r.data.profile.equippedTitle, 't001'); assert.equal(r.data.profile.titleLabel, 'Recruta do Ferro'); assert.ok(r.data.profile.titleCount >= 1);
  r = await api('/api/sync', { method: 'POST', token: bToken, body: { name: 'João', surname: 'Souza', xp: 300, streak: 1, equippedTitle: null, today: '2026-12-01' } });
  assert.equal(r.status, 200); assert.equal(r.data.profile.score, 300); assert.equal(r.data.profile.rank, 2);
  r = await api('/api/sync', { method: 'POST', token: bToken, body: { name: 'João', surname: 'Souza', xp: 300, streak: 1, equippedTitle: 't001', today: '2026-12-01' } });
  assert.equal(r.status, 400); assert.match(r.data.error, /não desbloqueado/);
  r = await api('/api/sync', { method: 'POST', token: bToken, body: { name: 'João', surname: 'Souza', xp: -1, streak: 1, equippedTitle: null, today: '2026-12-01' } });
  assert.equal(r.status, 400);

  // ranking esconde CPF e mostra nome, sobrenome, título e pontos
  r = await api('/api/ranking', { token: aToken2 });
  assert.equal(r.status, 200); assert.equal(r.data.total, 2); assert.equal(r.data.ranking.length, 2);
  assert.equal(r.data.ranking[0].name, 'Maria'); assert.equal(r.data.ranking[0].surname, 'Silva'); assert.equal(r.data.ranking[0].score, 1000); assert.equal(r.data.ranking[0].titleLabel, 'Recruta do Ferro'); assert.equal(r.data.ranking[0].me, true);
  assert.equal(r.data.ranking[1].name, 'João'); assert.equal(r.data.ranking[1].score, 300); assert.equal(r.data.ranking[1].me, false);
  const rankJson = JSON.stringify(r.data);
  assert.ok(!/52998224725|529\.982\.247-25|11144477735|111\.444\.777-35|senha123|outra123/.test(rankJson), 'ranking não expõe CPF nem senha');

  // inatividade: 1 dia sem treinar já conta como dia perdido; desconta 20 pts por dia (piso 0)
  today = '2026-12-05'; // 01/12 ativo; 02, 03 e 04 sem treinar => 3 dias perdidos
  r = await api('/api/ranking', { token: aToken2 });
  assert.equal(r.data.ranking[0].score, 940, '1000 - 3×20');
  assert.equal(r.data.ranking[1].score, 240, '300 - 3×20');
  assert.equal(r.data.ranking[0].rank, 1);
  // ao voltar a treinar, o desconto já sofrido permanece e o XP novo é somado
  r = await api('/api/sync', { method: 'POST', token: aToken2, body: { name: 'Maria', surname: 'Silva', xp: 1200, streak: 1, equippedTitle: 't001', today: '2026-12-05' } });
  assert.equal(r.status, 200); assert.equal(r.data.profile.xp, 1200); assert.equal(r.data.profile.score, 1140, '1000 - 60 + 200');
  r = await api('/api/ranking', { token: aToken2 });
  assert.equal(r.data.ranking[0].score, 1140); assert.equal(r.data.ranking[1].score, 240);
  r = await api('/api/ranking', { token: bToken });
  assert.equal(r.data.ranking[1].me, true, 'ranking marca o próprio usuário pelo token');
  // apagar histórico (XP zerado): zera XP, pontos, ofensiva e título no servidor; os títulos voltam a ficar bloqueados
  r = await api('/api/sync', { method: 'POST', token: aToken2, body: { name: 'Maria', surname: 'Silva', xp: 0, streak: 0, equippedTitle: null, reset: true, today: '2026-12-05' } });
  assert.equal(r.status, 200); assert.equal(r.data.profile.xp, 0); assert.equal(r.data.profile.score, 0); assert.equal(r.data.profile.titleCount, 0); assert.equal(r.data.profile.equippedTitle, null); assert.equal(r.data.profile.titleLabel, null);
  r = await api('/api/ranking', { token: bToken });
  assert.equal(r.data.ranking[0].name, 'João', 'quem ficou ativo passa à frente de quem zerou'); assert.equal(r.data.ranking[0].score, 240);
  assert.equal(r.data.ranking[1].name, 'Maria'); assert.equal(r.data.ranking[1].score, 0); assert.equal(r.data.ranking[1].titleLabel, null);
  // sem token não sincroniza
  r = await api('/api/sync', { method: 'POST', body: { name: 'X', surname: 'Y', xp: 1, streak: 1, equippedTitle: null } });
  assert.equal(r.status, 401);
  console.log('Rank API: 1/1 OK (CPF protegido, login, ranking, títulos e perda por inatividade)');
} finally {
  await srv.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
