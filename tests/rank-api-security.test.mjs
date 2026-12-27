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

let mainSrv = null, expSrv = null, rlSrv = null, lockSrv = null, oldAdminSrv = null, newAdminSrv = null, noAdminSrv = null;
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

  // política de senha, injeção (SQL/comando/script) tratada como dado e nome com HTML recusado
  for (const weak of ['12345678', 'abcdefgh', 'Abc1', 'Abcdefgh']) {
    r = await api(base, '/api/register', { method: 'POST', body: { cpf: '111.444.777-35', name: 'Lucas', surname: 'Teste', password: weak } });
    assert.equal(r.status, 400, 'senha fraca recusada: ' + weak);
  }
  const evilPass = "Ab1'; DROP TABLE users;-- $(id) `whoami` <script>alert(1)</script>";
  r = await api(base, '/api/register', { method: 'POST', body: { cpf: '111.444.777-35', name: 'Lucas', surname: 'Teste', password: evilPass } });
  assert.equal(r.status, 201, 'senha com payload é tratada como texto comum');
  assert.ok(!JSON.stringify(r.data).includes('DROP TABLE') && !JSON.stringify(r.data).includes(evilPass), 'senha nunca é refletida na resposta');
  r = await api(base, '/api/login', { method: 'POST', body: { cpf: '111.444.777-35', password: evilPass } });
  assert.equal(r.status, 200, 'login funciona com a senha literal, sem executar nada');
  for (const attempt of ["' OR 1=1--", "' OR '1'='1", 'admin"--', '$(whoami)', '`id`', '<script>alert(1)</script>']) {
    r = await api(base, '/api/login', { method: 'POST', body: { cpf: '111.444.777-35', password: attempt } });
    assert.ok(r.status === 401 || r.status === 429, 'injeção não autentica: ' + attempt);
  }
  r = await api(base, '/api/admin/login', { method: 'POST', body: { login: "admin' OR '1'='1", password: "' OR 1=1--" } });
  assert.ok(r.status === 401 || r.status === 429, 'injeção no login admin não autentica');
  r = await api(base, '/api/register', { method: 'POST', body: { cpf: '529.982.247-25', name: '<img src=x onerror=alert(1)>', surname: 'Teste', password: 'senha123' } });
  assert.equal(r.status, 400, 'nome com HTML é recusado');
  r = await api(base, '/api/ranking'); assert.equal(r.status, 200, 'ranking/tabelas continuam funcionando depois das tentativas');
  assert.equal(r.headers.get('x-frame-options'), 'DENY'); assert.equal(r.headers.get('referrer-policy'), 'no-referrer');

  // bloqueio temporário da conta após 8 senhas erradas
  lockSrv = await startRankServer({ port: 0, dbPath: path.join(tempDir(), 'lock.sqlite'), secret: 'lock-secret-0123456789abcdef0123456789', dateProvider: () => '2026-12-09', authRateLimit: 200 });
  r = await api(lockSrv.url, '/api/register', { method: 'POST', body: { cpf: '529.982.247-25', name: 'Bia', surname: 'Lima', password: 'senha123' } });
  assert.equal(r.status, 201);
  for (let i = 0; i < 8; i++) {
    r = await api(lockSrv.url, '/api/login', { method: 'POST', body: { cpf: '529.982.247-25', password: 'errada' + i + 'x' } });
    assert.equal(r.status, 401, 'tentativa errada ' + (i + 1));
  }
  r = await api(lockSrv.url, '/api/login', { method: 'POST', body: { cpf: '529.982.247-25', password: 'senha123' } });
  assert.equal(r.status, 429, 'conta bloqueada temporariamente após 8 erros'); assert.match(r.data.error, /Muitas tentativas de senha/);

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

  console.log('Rank API segurança: OK (logout, token expirado, rate limit, lockout, injeção, política de senha, eventos de XP idempotentes e troca de admin)');
} finally {
  for (const s of [mainSrv, expSrv, rlSrv, lockSrv, oldAdminSrv, newAdminSrv, noAdminSrv]) { try { await s?.close(); } catch { /* já fechado */ } }
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
}
