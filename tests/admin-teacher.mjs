// E2E online: tela inicial de login, cadastro só se escolher, sem autodeclaração de professor,
// conta staff/admin criada para o administrador e promoção de aluno a professor pelo painel admin.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startRankServer } from '../scripts/rank-server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'reports'); fs.mkdirSync(outDir, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'krateus-admin-'));
const srv = await startRankServer({
  port: 0, dbPath: path.join(tmp, 'rank.sqlite'), secret: 'admin-e2e-secret-0123456789abcdef',
  dateProvider: () => '2026-12-09', adminLogin: 'admin', adminPassword: 'adminpass1', adminName: 'Administrador', adminSurname: 'Krateus',
});
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
let adminCtx = null, candCtx = null, extraAdminCtx = null, extraTeacherCtx = null, ok = false;
const allErrors = [];
async function fresh() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'pt-BR' });
  const page = await ctx.newPage(); page.setDefaultTimeout(10000);
  page.on('console', m => { if (m.type() === 'error') allErrors.push('console: ' + m.text()); });
  page.on('pageerror', e => allErrors.push('pageerror: ' + e.message));
  await page.clock.install({ time: new Date(2026, 11, 9, 12, 0, 0) });
  await page.goto(srv.url, { waitUntil: 'load' }); await page.waitForTimeout(300);
  return { ctx, page };
}
try {
  // 1) Conta staff/administrador: primeiro acesso mostra LOGIN; cadastro só após escolher
  const admin = await fresh(); adminCtx = admin.ctx; const ap = admin.page;
  assert.equal(await ap.locator('#loginForm').isVisible(), true, 'primeira tela é o login');
  assert.equal(await ap.locator('#signupForm').isHidden(), true, 'cadastro não aparece por padrão');
  assert.equal(await ap.locator('#authTitle').innerText(), 'Entrar na sua conta');
  assert.equal(await ap.locator('#signupTeacher').count(), 0, 'sem opção de autodeclarar professor');
  assert.equal(await ap.locator('#showSignupBtn').isVisible(), true);
  await ap.locator('#showSignupBtn').click(); await ap.waitForTimeout(60);
  assert.equal(await ap.locator('#signupForm').isVisible(), true);
  await ap.locator('#signupName').fill('Administrador'); await ap.locator('#signupSurname').fill('Krateus');
  await ap.locator('#signupId').fill('admin'); await ap.locator('#signupPass').fill('adminpass1'); await ap.locator('#signupPass2').fill('adminpass1');
  await ap.locator('#signupForm button[type=submit]').click();
  await ap.locator('#adminView').waitFor({ state: 'visible' });
  let st = await ap.evaluate(() => window.KrateusApp.getState());
  assert.equal(st.auth.account.role, 'admin', 'conta staff/admin criada com papel administrativo');
  assert.equal(st.auth.onboarded, true, 'admin não passa pelo onboarding de aluno');
  assert.match(st.online.token, /^[a-f0-9]{64}$/, 'admin tem sessão no servidor');
  assert.equal(await ap.locator('#navAdmin').isVisible(), true); assert.equal(await ap.locator('#navTeacher').isHidden(), true);
  await ap.locator('#adminUserList').waitFor({ state: 'visible' });
  const adminList = await ap.locator('#adminUserList').innerText();
  assert.match(adminList, /Administrador Krateus/); assert.match(adminList, /Administrador \(staff\)/); assert.match(adminList, /Staff protegido/);
  assert.equal(await ap.locator('#adminUserList [data-admin-action="set-role"]').count(), 0, 'staff não tem botão de rebaixar a si mesmo');
  await ap.screenshot({ path: path.join(outDir, 'admin-painel.png') });
  // logout volta para login por padrão
  await ap.locator('#logoutBtn').click(); await ap.waitForTimeout(120);
  assert.equal(await ap.locator('#loginForm').isVisible(), true); assert.equal(await ap.locator('#signupForm').isHidden(), true);
  assert.match(await ap.locator('#loginAccountHint').innerText(), /Conta neste dispositivo: Administrador Krateus/);

  // 1b) Conta staff local com senha desatualizada: login com a senha atual do servidor atualiza o hash local
  const staleHash = 'sha256:' + crypto.createHash('sha256').update(st.auth.account.salt + ':senha-antiga').digest('hex');
  await ap.evaluate(hash => { const raw = JSON.parse(localStorage.getItem('kfsetsV8')); raw.auth.account.passwordHash = hash; raw.auth.signedIn = false; localStorage.setItem('kfsetsV8', JSON.stringify(raw)); }, staleHash);
  await ap.reload({ waitUntil: 'load' }); await ap.waitForTimeout(300);
  await ap.locator('#loginId').fill('admin'); await ap.locator('#loginPass').fill('adminpass1');
  await ap.locator('#loginForm button[type=submit]').click(); await ap.locator('#adminView').waitFor({ state: 'visible' });
  st = await ap.evaluate(() => window.KrateusApp.getState());
  assert.equal(st.auth.account.role, 'admin', 'senha atual do servidor mantém o papel admin');
  assert.equal(st.auth.account.passwordHash, 'sha256:' + crypto.createHash('sha256').update(st.auth.account.salt + ':adminpass1').digest('hex'), 'hash local atualizado para a senha nova');
  await ap.locator('#logoutBtn').click(); await ap.waitForTimeout(120);
  // 1c) senha antiga que ainda bate no hash local mas o servidor recusa: não entra no painel sem sessão
  const oldLocalHash = 'sha256:' + crypto.createHash('sha256').update(st.auth.account.salt + ':senha-antiga').digest('hex');
  await ap.evaluate(hash => { const raw = JSON.parse(localStorage.getItem('kfsetsV8')); raw.auth.account.passwordHash = hash; raw.auth.signedIn = false; raw.online = { token: null }; localStorage.setItem('kfsetsV8', JSON.stringify(raw)); }, oldLocalHash);
  await ap.reload({ waitUntil: 'load' }); await ap.waitForTimeout(300);
  await ap.locator('#loginId').fill('admin'); await ap.locator('#loginPass').fill('senha-antiga');
  await ap.locator('#loginForm button[type=submit]').click(); await ap.waitForTimeout(1000);
  st = await ap.evaluate(() => window.KrateusApp.getState());
  assert.equal(st.auth.signedIn, false, 'senha antiga não entra como admin sem sessão do servidor');
  assert.match(await ap.locator('#loginError').innerText(), /senha da conta staff foi alterada/);
  assert.equal(await ap.locator('#adminView').isHidden(), true);
  assert.equal(await ap.locator('#loginForm').isVisible(), true);
  await ap.locator('#loginId').fill('admin'); await ap.locator('#loginPass').fill('adminpass1');
  await ap.locator('#loginForm button[type=submit]').click(); await ap.locator('#adminView').waitFor({ state: 'visible' });
  await ap.locator('#adminUserList').waitFor({ state: 'visible' });
  await ap.locator('#logoutBtn').click(); await ap.waitForTimeout(120);

  // 2) Candidato cria conta por CPF: começa aluno e não vê painel admin/professor
  const cand = await fresh(); candCtx = cand.ctx; const cp = cand.page;
  await cp.locator('#showSignupBtn').click(); await cp.waitForTimeout(60);
  await cp.locator('#signupName').fill('Carlos'); await cp.locator('#signupSurname').fill('Mendes');
  await cp.locator('#signupId').fill('111.444.777-35'); await cp.locator('#signupPass').fill('segredo1'); await cp.locator('#signupPass2').fill('segredo1');
  await cp.locator('#signupForm button[type=submit]').click(); await cp.locator('#onboardingView').waitFor({ state: 'visible' });
  st = await cp.evaluate(() => window.KrateusApp.getState());
  assert.equal(st.auth.account.role, 'student', 'cadastro por CPF começa como aluno');
  assert.match(st.online.token, /^[a-f0-9]{64}$/);
  await cp.locator('input[name="onboardGender"][value="male"]').check();
  await cp.locator('#onboardingForm button[type=submit]').click(); await cp.locator('#homeView').waitFor({ state: 'visible' });
  assert.equal(await cp.locator('#navTeacher').isHidden(), true, 'aluno não tem aba Professor');
  assert.equal(await cp.locator('#navAdmin').isHidden(), true, 'aluno não tem aba Admin');
  await cp.locator('#logoutBtn').click(); await cp.waitForTimeout(100);
  assert.equal(await cp.locator('#loginForm').isVisible(), true);

  // 3) Admin entra e promove Carlos a professor (única forma de virar professor)
  await ap.locator('#loginId').fill('admin'); await ap.locator('#loginPass').fill('adminpass1');
  await ap.locator('#loginForm button[type=submit]').click(); await ap.locator('#adminView').waitFor({ state: 'visible' });
  await ap.locator('#adminUserList').waitFor({ state: 'visible' }); await ap.waitForTimeout(150);
  let carlosRow = ap.locator('.admin-user').filter({ hasText: 'Carlos Mendes' });
  assert.equal(await carlosRow.count(), 1, 'Carlos aparece no painel admin');
  assert.match(await carlosRow.innerText(), /Aluno/);
  await carlosRow.locator('[data-admin-action="set-role"][data-role="teacher"]').click();
  await ap.waitForFunction(() => { const row = [...document.querySelectorAll('.admin-user')].find(el => el.textContent.includes('Carlos Mendes')); return row && /Professor\(a\)/.test(row.textContent) && /Remover professor/.test(row.textContent); }, null, { timeout: 6000 });
  carlosRow = ap.locator('.admin-user').filter({ hasText: 'Carlos Mendes' });
  assert.match(await carlosRow.innerText(), /Professor\(a\)/);
  assert.equal(await carlosRow.locator('[data-admin-action="set-role"][data-role="student"]').isVisible(), true);
  const adminDump = await ap.locator('#adminView').innerText();
  assert.ok(!/111\.444\.777-35|11144477735/.test(adminDump), 'painel admin não mostra CPF');

  // 4) Carlos entra de novo: o servidor devolve papel teacher e abre o painel do professor
  await cp.locator('#loginId').fill('111.444.777-35'); await cp.locator('#loginPass').fill('segredo1');
  await cp.locator('#loginForm button[type=submit]').click();
  await cp.locator('#teacherView').waitFor({ state: 'visible' }); await cp.waitForTimeout(200);
  st = await cp.evaluate(() => window.KrateusApp.getState());
  assert.equal(st.auth.account.role, 'teacher', 'promoção feita pelo admin chega ao usuário no próximo login');
  assert.equal(await cp.locator('#navTeacher').isVisible(), true);
  assert.equal(await cp.locator('#navAdmin').isHidden(), true);
  assert.match(await cp.locator('#teacherName').innerText(), /Carlos Mendes/);
  await cp.screenshot({ path: path.join(outDir, 'professor-promovido-pelo-admin.png') });

  // 5) Navegador NOVO, sem conta local: login staff admin e login CPF do professor funcionam pelo servidor
  const fa = await fresh(); extraAdminCtx = fa.ctx; const fap = fa.page;
  assert.equal(await fap.locator('#loginForm').isVisible(), true, 'navegador novo abre no login');
  assert.equal(await fap.locator('#loginAccountHint').innerText(), '', 'sem conta local ainda');
  await fap.locator('#loginId').fill('admin'); await fap.locator('#loginPass').fill('adminpass1');
  const tp = fap.locator('.toggle-pass[data-toggle-pass="loginPass"]');
  await tp.click();
  assert.equal(await fap.locator('#loginPass').getAttribute('type'), 'text', 'botão Mostrar revela a senha digitada');
  assert.equal(await tp.innerText(), 'Ocultar'); assert.equal(await tp.getAttribute('aria-pressed'), 'true');
  await tp.click();
  assert.equal(await fap.locator('#loginPass').getAttribute('type'), 'password'); assert.equal(await tp.innerText(), 'Mostrar');
  await fap.locator('#loginForm button[type=submit]').click();
  await fap.locator('#adminView').waitFor({ state: 'visible' });
  st = await fap.evaluate(() => window.KrateusApp.getState());
  assert.equal(st.auth.account.role, 'admin', 'login admin em navegador novo cria a conta local staff');
  assert.equal(st.auth.account.login, 'admin'); assert.equal(st.auth.account.name, 'Administrador'); assert.match(st.online.token, /^[a-f0-9]{64}$/);
  await fap.locator('#adminUserList').waitFor({ state: 'visible' });
  assert.match(await fap.locator('#adminUserList').innerText(), /Carlos Mendes/);

  const ft = await fresh(); extraTeacherCtx = ft.ctx; const ftp = ft.page;
  await ftp.locator('#loginId').fill('111.444.777-35'); await ftp.locator('#loginPass').fill('segredo1');
  await ftp.locator('#loginForm button[type=submit]').click();
  await ftp.locator('#teacherView').waitFor({ state: 'visible' });
  st = await ftp.evaluate(() => window.KrateusApp.getState());
  assert.equal(st.auth.account.role, 'teacher', 'login CPF em navegador novo recupera o papel de professor do servidor');
  assert.equal(st.auth.account.loginType, 'cpf'); assert.match(st.auth.account.loginHash, /^sha256:/);
  assert.match(await ftp.locator('#teacherName').innerText(), /Carlos Mendes/);
  const expected401 = allErrors.filter(e => /status of 401/.test(e));
  const unexpectedErrors = allErrors.filter(e => !/status of 401/.test(e));
  assert.ok(expected401.length <= 1, 'apenas o 401 proposital do login com senha antiga: ' + allErrors.join(' | '));
  assert.deepEqual(unexpectedErrors, [], 'console/página sem erros: ' + unexpectedErrors.join(' | '));
  ok = true;
  console.log('Admin/professor E2E: 1/1 OK (login primeiro, sem autodeclaração, staff admin promove aluno a professor e papel chega no login)');
} finally {
  await adminCtx?.close().catch(() => {});
  await candCtx?.close().catch(() => {});
  await extraAdminCtx?.close().catch(() => {});
  await extraTeacherCtx?.close().catch(() => {});
  await browser.close().catch(() => {});
  await srv.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  if (!ok) process.exitCode = 1;
}
