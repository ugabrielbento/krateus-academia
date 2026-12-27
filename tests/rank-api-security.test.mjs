// Testes de segurança da API local: tokens, logout, rate limit, eventos de XP e troca de admin.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startRankServer } from '../scripts/rank-server.mjs';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const dirs = [];
function tempDir() { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'krateus-sec-')); dirs.push(d); return d; }
async function api(baseUrl, route, { method = 'GET', body = null, token = null } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(baseUrl.replace(/\/$/, '') + route, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let data = null; try { data = await res.json(); } catch { /* sem JSON */ }
  return { status: res.status, data, headers: res.headers };
}

let mainSrv = null, expSrv = null, rlSrv = null, oldAdminSrv = null, newAdminSrv = null, noAdminSrv = null;
try {
  const mainDir = tempDir();
  mainSrv = await startRankServer({ port: 0, dbPath: path.join(mainDir, 'rank.sqlite'), secret: 'sec-secret-0123456789abcdef0123456789', dateProvider: () => '2026-12-09', adminLogin: 'admin', adminPassword: 'adminpass' });
  const base = mainSrv.url;

  // logout revoga o token no servidor
  let r = await api(base, '/api/admin/login', { method: 'POST', body: { login: 'admin', password: 'adminpass' } });
  assert.equal(r.status, 200); const t1 = r.data.token;
  r = await api(base, '/api/admin/users', { token: t1 }); assert.equal(r.status, 200);
  r = await api(base, '/api/logout', { method: 'POST', token: t1 }); assert.equal(r.status, 200);
  r = await api(base, '/api/admin/users', { token: t1 }); assert.equal(r.status, 401, 'token não funciona depois do logout');

  // eventos de XP: xp solto não conta, evento válido soma uma vez, evento repetido/inválido não soma
  r = await api(base, '/api/register', { method: 'POST', body: { cpf: '529.982.247-25', name: 'Ana', surname: 'Souza', password: 'senha123' } });
  assert.equal(r.status, 201); const userToken = r.data.token;
  r = await api(base, '/api/sync', { method: 'POST', token: userToken, body: { name: 'Ana', surname: 'Souza', streak: 1, equippedTitle: null, xp: 9000000, events: [] } });
  assert.equal(r.status, 200); assert.equal(r.data.profile.xp, 0, 'XP enviado diretamente pelo cliente é ignorado');
  r = await api(base, '/api/sync', { method: 'POST', token: userToken, body: { name: 'Ana', surname: 'Souza', streak: 1, equippedTitle: null, events: [{ id: 'chest:w1', xp: 50 }] } });
  assert.equal(r.status, 200); assert.equal(r.data.profile.xp, 50); assert.equal(r.data.profile.score, 50);
  r = await api(base, '/api/sync', { method: 'POST', token: userToken, body: { name: 'Ana', surname: 'Souza', streak: 1, equippedTitle: null, events: [{ id: 'chest:w1', xp: 50 }] } });
  assert.equal(r.status, 200); assert.equal(r.data.profile.xp, 50, 'repetição do mesmo evento é idempotente');
  r = await api(base, '/api/sync', { method: 'POST', token: userToken, body: { name: 'Ana', surname: 'Souza', streak: 1, equippedTitle: null, events: [{ id: 'set:sTest:0:0', xp: 10 }] } });
  assert.equal(r.status, 200); assert.equal(r.data.profile.xp, 60);
  for (const bad of [{ id: 'set:sTest:1:0', xp: 100 }, { id: 'chest:w1', xp: 150 }, { id: 'livre:1', xp: 10 }, { id: 'bonus:sTest', xp: 10 }]) {
    r = await api(base, '/api/sync', { method: 'POST', token: userToken, body: { name: 'Ana', surname: 'Souza', streak: 1, equippedTitle: null, events: [bad] } });
    assert.equal(r.status, 400, 'evento inválido recusado: ' + JSON.stringify(bad));
  }
  r = await api(base, '/api/sync', { method: 'POST', token: userToken, body: { name: 'Ana', surname: 'Souza', streak: 0, equippedTitle: null, reset: true, events: [] } });
  assert.equal(r.status, 200); assert.equal(r.data.profile.xp, 0);
  r = await api(base, '/api/sync', { method: 'POST', token: userToken, body: { name: 'Ana', surname: 'Souza', streak: 1, equippedTitle: null, events: [{ id: 'chest:w1', xp: 50 }] } });
  assert.equal(r.status, 200); assert.equal(r.data.profile.xp, 50, 'reset limpa o histórico de eventos e permite novo evento');

  // token expirado é recusado
  expSrv = await startRankServer({ port: 0, dbPath: path.join(tempDir(), 'exp.sqlite'), secret: 'exp-secret-0123456789abcdef0123456789', dateProvider: () => '2026-12-09', adminLogin: 'admin', adminPassword: 'adminpass', tokenTtlMs: 60 });
  r = await api(expSrv.url, '/api/admin/login', { method: 'POST', body: { login: 'admin', password: 'adminpass' } });
  assert.equal(r.status, 200); const expToken = r.data.token;
  await sleep(120);
  r = await api(expSrv.url, '/api/admin/users', { token: expToken });
  assert.equal(r.status, 401, 'token expirado é recusado');

  // rate limit nas tentativas de login
  rlSrv = await startRankServer({ port: 0, dbPath: path.join(tempDir(), 'rl.sqlite'), secret: 'rl-secret-0123456789abcdef0123456789', dateProvider: () => '2026-12-09', adminLogin: 'admin', adminPassword: 'adminpass', authRateLimit: 2 });
  r = await api(rlSrv.url, '/api/admin/login', { method: 'POST', body: { login: 'admin', password: 'errada1' } }); assert.equal(r.status, 401);
  r = await api(rlSrv.url, '/api/admin/login', { method: 'POST', body: { login: 'admin', password: 'errada2' } }); assert.equal(r.status, 401);
  r = await api(rlSrv.url, '/api/admin/login', { method: 'POST', body: { login: 'admin', password: 'adminpass' } });
  assert.equal(r.status, 429); assert.equal(r.headers.get('retry-after'), '60');

  // troca do login admin pelo ambiente: admin antigo perde papel e token; sem admin configurado ninguém fica admin
  const seedDir = tempDir(); const seedDb = path.join(seedDir, 'seed.sqlite');
  oldAdminSrv = await startRankServer({ port: 0, dbPath: seedDb, secret: 'seed-secret-0123456789abcdef0123456789', dateProvider: () => '2026-12-09', adminLogin: 'adminA', adminPassword: 'adminpassA', adminName: 'Admin', adminSurname: 'Antigo' });
  r = await api(oldAdminSrv.url, '/api/admin/login', { method: 'POST', body: { login: 'adminA', password: 'adminpassA' } });
  assert.equal(r.status, 200); const oldAdminToken = r.data.token;
  await oldAdminSrv.close(); oldAdminSrv = null;
  newAdminSrv = await startRankServer({ port: 0, dbPath: seedDb, secret: 'seed-secret-0123456789abcdef0123456789', dateProvider: () => '2026-12-09', adminLogin: 'adminB', adminPassword: 'adminpassB', adminName: 'Admin', adminSurname: 'Novo' });
  r = await api(newAdminSrv.url, '/api/admin/users', { token: oldAdminToken }); assert.equal(r.status, 401, 'token do admin antigo é inválido');
  r = await api(newAdminSrv.url, '/api/admin/login', { method: 'POST', body: { login: 'adminA', password: 'adminpassA' } }); assert.equal(r.status, 401, 'login do admin antigo não entra mais');
  r = await api(newAdminSrv.url, '/api/admin/login', { method: 'POST', body: { login: 'adminB', password: 'adminpassB' } });
  assert.equal(r.status, 200); const newAdminToken = r.data.token;
  r = await api(newAdminSrv.url, '/api/admin/users', { token: newAdminToken });
  const oldRow = r.data.users.find(u => u.name === 'Admin' && u.surname === 'Antigo');
  assert.ok(oldRow && oldRow.role === 'student', 'admin antigo é rebaixado para aluno');
  await newAdminSrv.close(); newAdminSrv = null;
  noAdminSrv = await startRankServer({ port: 0, dbPath: seedDb, secret: 'seed-secret-0123456789abcdef0123456789', dateProvider: () => '2026-12-09' });
  r = await api(noAdminSrv.url, '/api/admin/users', { token: newAdminToken }); assert.equal(r.status, 401, 'sem admin configurado, token admin antigo não vale');
  r = await api(noAdminSrv.url, '/api/admin/login', { method: 'POST', body: { login: 'adminB', password: 'adminpassB' } }); assert.equal(r.status, 401);

  console.log('Rank API segurança: OK (logout, token expirado, rate limit, eventos de XP idempotentes e troca de admin)');
} finally {
  for (const s of [mainSrv, expSrv, rlSrv, oldAdminSrv, newAdminSrv, noAdminSrv]) { try { await s?.close(); } catch { /* já fechado */ } }
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
}
