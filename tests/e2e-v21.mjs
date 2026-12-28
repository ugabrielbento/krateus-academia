// Testes E2E v21 — Chrome real (Playwright Core) no HTML offline.
// Cobre tela inicial, calendário, hipertrofia, execução, séries, descanso, retomada, renovação,
// plano, anatomia/câmera, IMC, biblioteca, legado, mobile e console limpo.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildSeedState, loadData, addDays } from './helpers-v21.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_URL = pathToFileURL(path.join(root, 'dist/KRATEUS-FIT-v21.html')).href;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const { engine } = loadData();
const CFG_M = { template: 'male', level: 'intermediate', equipment: 'academy', limitations: [], lowerEmphasis: false };
const T = (y, m, d, h = 12) => new Date(y, m - 1, d, h, 0, 0);

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const activeContexts = new Set();
const results = [];

async function test(name, fn) {
  const started = Date.now(); const problems = [];
  try {
    await fn(problems);
    results.push({ name, ok: true, durationMs: Date.now() - started });
    console.log(`PASS ${name} (${Date.now() - started} ms)`);
  } catch (error) {
    results.push({ name, ok: false, error: error.stack || String(error), durationMs: Date.now() - started });
    console.log(`FAIL ${name}: ${error.message}`);
  } finally {
    for (const ctx of [...activeContexts]) { activeContexts.delete(ctx); await ctx.close().catch(() => {}); }
  }
}

async function openApp({ time = null, seed = null, rawSeed = null, fresh = false, viewport = { width: 1280, height: 1000 }, offline = true, hasTouch = false } = {}) {
  const context = await browser.newContext({ viewport, locale: 'pt-BR', offline, hasTouch });
  activeContexts.add(context);
  const page = await context.newPage(); page.setDefaultTimeout(10000);
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
  page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
  if (time) await page.clock.install({ time });
  // Sem `fresh`, os testes existentes abrem já autenticados (seed com conta local e onboarding concluído).
  if (!fresh) {
    const seeded = rawSeed !== null ? JSON.stringify(rawSeed) : JSON.stringify(seed || buildSeedState({ engine, ...CFG_M }));
    // Semeia apenas a primeira carga; recarregamentos no mesmo teste preservam o localStorage real do app.
    await page.addInitScript(raw => {
      try { if (!sessionStorage.getItem('__kf_seeded')) { localStorage.setItem('kfsetsV8', raw); sessionStorage.setItem('__kf_seeded', '1'); } } catch { /* origem sem storage */ }
    }, seeded);
  }
  await page.goto(APP_URL, { waitUntil: 'load' });
  await page.waitForTimeout(250);
  return { context, page, errors };
}
async function finish({ context, errors }) {
  activeContexts.delete(context); await context.close();
  assert.deepEqual(errors, [], `Erros de console/página: ${errors.join(' | ')}`);
}
const stateOf = page => page.evaluate(() => window.KrateusApp.getState());
const isRestOpen = page => page.locator('#restDialog').evaluate(el => el.open);
// Cliques diretos no DOM para laços longos sob relógio falso (o Playwright às vezes espera frames de estabilidade
// que o relógio falso congela). Os handlers, validações e eventos reais do app continuam sendo exercitados.
const jsClick = locator => locator.evaluate(el => el.click());
async function skipRestIfOpen(page) {
  if (await isRestOpen(page)) { await jsClick(page.locator('#restSkip')); await page.waitForTimeout(45); return true; }
  return false;
}
async function selectReps(page, reps) {
  const s = String(reps);
  const quick = page.locator(`#repsGrid .rep-quick[data-reps="${s}"]`);
  if (await quick.count()) { await jsClick(quick); return; }
  const grid = page.locator('#repFullGrid');
  if (await grid.isHidden()) await jsClick(page.locator('#toggleRepGrid'));
  await jsClick(page.locator(`#repFullGrid [data-reps="${s}"]`));
}
async function submitSet(page, load = '20', reps = '8') {
  await page.locator('#load').fill(String(load));
  await selectReps(page, reps);
  await jsClick(page.locator('#completeSetBtn')); await page.waitForTimeout(60);
}
async function completeSession(page, { load = '20', reps = '8' } = {}) {
  let guard = 0;
  while (guard++ < 70) {
    if (await page.locator('#sessionDone').isVisible()) return guard;
    if (await skipRestIfOpen(page)) continue;
    if (await page.locator('#exerciseDoneNote').isVisible()) {
      const next = page.locator('#nextExercise');
      if (!(await next.isDisabled())) await jsClick(next);
      await page.waitForTimeout(60); continue;
    }
    if (process.env.DEBUG_E2E) console.log('DEBUG', guard, JSON.stringify({ ex: await page.locator('#exCounter').innerText(), name: await page.locator('#nameEx').innerText(), set: await page.locator('#setCounter').innerText(), noteVisible: await page.locator('#exerciseDoneNote').isVisible(), formHidden: await page.locator('#setForm').isHidden(), btn: await page.locator('#completeSetBtn').innerText(), btnDisabled: await page.locator('#completeSetBtn').isDisabled() }));
    await submitSet(page, load, reps);
  }
  throw new Error('completeSession: limite de iterações excedido');
}
async function calendarMap(page) {
  return page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#calendarGrid .cal-day')].map(b => [b.dataset.date, b.className])));
}

// 0 — Conta local, cadastro rápido e plano semanal
await test('conta local: cadastro com CPF, onboarding mulher/glúteos, plano semanal, início em dia selecionado, login e mobile', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9), fresh: true });
  const { page, errors } = ctx;
  assert.equal(await page.locator('#authView').isVisible(), true, 'primeiro acesso mostra login');
  assert.equal(await page.locator('#appMain').isHidden(), true, 'app fica oculto sem login');
  assert.equal(await page.locator('#dock').isHidden(), true);
  assert.equal(await page.locator('#loginForm').isVisible(), true, 'tela inicial é o login');
  assert.equal(await page.locator('#signupForm').isHidden(), true, 'criar conta só aparece se a pessoa escolher');
  assert.equal(await page.locator('#authTitle').innerText(), 'Entrar na sua conta');
  assert.equal(await page.locator('#signupTeacher').count(), 0, 'cadastro não tem opção de autodeclarar professor');
  assert.equal(await page.locator('#showSignupBtn').isVisible(), true);
  assert.ok(!/recuper|esqueci/i.test(await page.locator('#authView').innerText()), 'sem recuperação de conta');
  // mostrar/ocultar senha no login
  await page.locator('#loginId').fill('529.982.247-25'); await page.locator('#loginPass').fill('qualquer1');
  const loginToggle = page.locator('.toggle-pass[data-toggle-pass="loginPass"]');
  await loginToggle.click();
  assert.equal(await page.locator('#loginPass').getAttribute('type'), 'text'); assert.equal(await loginToggle.innerText(), 'Ocultar'); assert.equal(await loginToggle.getAttribute('aria-pressed'), 'true'); assert.equal(await loginToggle.getAttribute('aria-label'), 'Ocultar senha');
  await loginToggle.click();
  assert.equal(await page.locator('#loginPass').getAttribute('type'), 'password'); assert.equal(await loginToggle.innerText(), 'Mostrar'); assert.equal(await loginToggle.getAttribute('aria-pressed'), 'false');
  await jsClick(page.locator('#loginForm button[type=submit]')); await page.waitForTimeout(80);
  assert.match(await page.locator('#loginError').innerText(), /inválidos/, 'sem conta, login responde genérico');
  assert.equal(await page.locator('#loginForm').isVisible(), true);
  // só entra no cadastro quando a pessoa escolhe
  await page.locator('#showSignupBtn').click(); await page.waitForTimeout(80);
  assert.equal(await page.locator('#signupForm').isVisible(), true);
  assert.equal(await page.locator('#loginForm').isHidden(), true);
  assert.equal(await page.locator('#authTitle').innerText(), 'Criar sua conta');
  assert.equal(await page.locator('#showLoginBtn').isVisible(), true);
  assert.equal(await page.locator('#showSignupBtn').isHidden(), true);
  assert.equal(await page.locator('#loginPass').getAttribute('type'), 'password', 'trocar de formulário volta a senha para oculta');
  assert.equal(await page.locator('.toggle-pass[data-toggle-pass="signupPass"]').innerText(), 'Mostrar');
  assert.equal(await page.locator('#anatMale, #anatFemale, .anatomy-seg').count(), 0, 'seletor de anatomia removido do HTML');
  // validações de cadastro
  await page.locator('#signupName').fill('Maria'); await page.locator('#signupSurname').fill('Silva');
  await page.locator('#signupId').fill('111.111.111-11'); await page.locator('#signupPass').fill('segredo1'); await page.locator('#signupPass2').fill('segredo1');
  await jsClick(page.locator('#signupForm button[type=submit]')); await page.waitForTimeout(80);
  assert.match(await page.locator('#signupError').innerText(), /CPF inválido/);
  await page.locator('#signupId').fill('529.982.247-25'); await page.locator('#signupPass').fill('123'); await page.locator('#signupPass2').fill('123');
  await jsClick(page.locator('#signupForm button[type=submit]')); await page.waitForTimeout(80);
  assert.match(await page.locator('#signupError').innerText(), /pelo menos 8 caracteres/);
  await page.locator('#signupPass').fill('segredo1'); await page.locator('#signupPass2').fill('segredo2');
  await jsClick(page.locator('#signupForm button[type=submit]')); await page.waitForTimeout(80);
  assert.match(await page.locator('#signupError').innerText(), /não coincidem/);
  // cadastro válido com CPF -> onboarding rápido
  await page.locator('#signupPass2').fill('segredo1');
  await jsClick(page.locator('#signupForm button[type=submit]'));
  await page.locator('#onboardingView').waitFor({ state: 'visible' });
  let st = await stateOf(page);
  assert.equal(st.auth.account.login, null, 'CPF não é guardado em texto puro');
  assert.equal(st.auth.account.loginType, 'cpf'); assert.equal(st.auth.account.loginMasked, undefined, 'nem máscara de CPF fica guardada no estado local');
  assert.equal('loginMasked' in st.auth.account, false, 'conta por CPF não guarda máscara');
  assert.match(st.auth.account.loginHash, /^sha256:/); assert.equal(st.auth.account.name, 'Maria'); assert.equal(st.auth.account.surname, 'Silva'); assert.equal(st.auth.account.role, 'student');
  assert.equal(st.auth.signedIn, true); assert.equal(st.auth.onboarded, false); assert.equal(st.profile, null);
  assert.ok(!/segredo1/.test(JSON.stringify(st.auth.account)), 'senha não é gravada em texto puro');
  assert.ok(!/52998224725|529\.982\.247-25/.test(JSON.stringify(st)), 'CPF não fica exposto no estado local');
  assert.match(st.auth.account.passwordHash, /^sha256:/);
  assert.equal(await page.locator('#appMain').isHidden(), true); assert.equal(await page.locator('#dock').isHidden(), true);
  // onboarding: gênero obrigatório
  await jsClick(page.locator('#onboardingForm button[type=submit]')); await page.waitForTimeout(80);
  assert.match(await page.locator('#onboardingError').innerText(), /Escolha/);
  assert.equal(await page.locator('#onboardingView').isVisible(), true);
  await page.locator('input[name="onboardGender"][value="female"]').check();
  assert.equal(await page.locator('#goalGlutesCard').isVisible(), true);
  await page.locator('input[name="onboardGoal"][value="glutes"]').check();
  await page.locator('#onboardLevel').selectOption('beginner'); await page.locator('#onboardEquipment').selectOption('home');
  await jsClick(page.locator('#onboardingForm button[type=submit]'));
  await page.locator('#homeView').waitFor({ state: 'visible' }); await page.waitForTimeout(120);
  assert.equal(await page.locator('#appMain').isVisible(), true); assert.equal(await page.locator('#dock').isVisible(), true);
  st = await stateOf(page);
  assert.equal(st.trainingTemplate, 'female'); assert.equal(st.anatomyModel, 'female'); assert.equal(st.lowerEmphasis, true);
  assert.equal(st.level, 'beginner'); assert.equal(st.equipment, 'home'); assert.equal(st.auth.onboarded, true); assert.equal(st.auth.legacy, false);
  assert.equal(st.profile.gender, 'female'); assert.equal(st.profile.goal, 'glutes'); assert.equal(st.profile.goalLabel, 'Glúteos e pernas em destaque');
  assert.equal(st.programStart, null, 'onboarding não inicia ciclo antes do primeiro treino'); assert.equal(st.cycles.length, 0);
  assert.equal(await page.locator('#dayDetails h2').innerText(), 'Quadríceps e panturrilhas');
  const planInfo = await page.locator('#planCycleInfo').innerText();
  assert.match(planInfo, /Divisão Feminina/); assert.match(planInfo, /Iniciante/); assert.match(planInfo, /Em casa/);
  assert.match(planInfo, /3 dias de glúteos\/membros inferiores e 2 de superiores/); assert.match(planInfo, /Objetivo: Glúteos e pernas em destaque/);
  // selecionar um dia futuro e iniciar o treino nele
  await page.locator('#calendarGrid [data-date="2026-12-14"]').click(); await page.waitForTimeout(100);
  assert.equal(await page.locator('#dayDetails h2').innerText(), 'Glúteos e posteriores');
  assert.equal(await page.locator('#dayDetails [data-action="start-session"]').isVisible(), true, 'dia selecionado tem Iniciar treino');
  assert.match(await page.locator('#dayDetails').innerText(), /iniciar agora mesmo/);
  await page.locator('#dayDetails [data-action="start-session"]').click(); await page.waitForTimeout(450);
  assert.equal(await page.locator('#executionView').isVisible(), true);
  assert.equal(await page.locator('#execTitle').innerText(), 'Glúteos e posteriores');
  st = await stateOf(page);
  assert.equal(st.programStart, '2026-12-14'); assert.equal(st.sessions.length, 1); assert.equal(st.sessions[0].date, '2026-12-14');
  assert.equal(st.sessions[0].status, 'in_progress'); assert.equal(st.anatomyModel, 'female');
  // sair e entrar novamente com o CPF formatado
  await page.locator('#execBack').click(); await page.waitForTimeout(200);
  await page.locator('#logoutBtn').click(); await page.waitForTimeout(100);
  assert.equal(await page.locator('#authView').isVisible(), true); assert.equal(await page.locator('#loginForm').isVisible(), true);
  assert.equal(await page.locator('#signupForm').isHidden(), true); assert.equal(await page.locator('#authTitle').innerText(), 'Entrar na sua conta');
  assert.match(await page.locator('#loginAccountHint').innerText(), /Conta neste dispositivo: Maria Silva/);
  assert.ok(!/529\.982\.247-25|52998224725|\*\*\*\.\*\*\*/.test(await page.locator('#authView').innerText()), 'nenhum CPF ou máscara aparece na tela de login');
  await page.locator('#loginId').fill('529.982.247-25'); await page.locator('#loginPass').fill('errada1');
  await jsClick(page.locator('#loginForm button[type=submit]')); await page.waitForTimeout(150);
  assert.match(await page.locator('#loginError').innerText(), /inválidos/);
  await page.locator('#loginPass').fill('segredo1'); await jsClick(page.locator('#loginForm button[type=submit]'));
  await page.locator('#homeView').waitFor({ state: 'visible' }); await page.waitForTimeout(100);
  st = await stateOf(page); assert.equal(st.auth.signedIn, true);
  assert.equal(await page.locator('#activeBanner').isVisible(), true, 'sessão em andamento retomada após login');
  assert.equal((await page.locator('#activeBanner').innerText()).includes('14/12'), true);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(300);
  assert.equal(await page.locator('#authView').isHidden(), true); assert.equal(await page.locator('#homeView').isVisible(), true);
  assert.equal(await page.locator('#activeBanner').isVisible(), true, 'login e sessão persistem após recarregar');
  assert.deepEqual(errors, []);
  await finish(ctx);

  // mobile 390x844: login/cadastro e onboarding sem overflow
  const mctx = await openApp({ time: T(2026, 12, 9), fresh: true, viewport: { width: 390, height: 844 } });
  const mp = mctx.page; const mOverflow = () => mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.equal(await mp.locator('#authView').isVisible(), true); assert.equal(await mp.locator('#loginForm').isVisible(), true); assert.ok(await mOverflow() <= 1, 'overflow no login');
  assert.equal(await mp.locator('#heroStartBtn').evaluate(el => getComputedStyle(el).color), 'rgb(255, 255, 255)', 'CTA com texto branco');
  assert.equal(await mp.locator('#authMore').evaluate(el => el.open), false, 'nota da conta recolhida por padrão no mobile');
  assert.equal(await mp.locator('#authMore .auth-note').isVisible(), false, 'detalhe da conta só aparece ao expandir');
  await mp.locator('#authMore > summary').click(); await mp.waitForTimeout(50);
  assert.equal(await mp.locator('#authMore .auth-note').isVisible(), true, 'nota da conta abre ao tocar');
  await mp.locator('#showSignupBtn').click(); await mp.waitForTimeout(60);
  assert.equal(await mp.locator('#signupForm').isVisible(), true); assert.ok(await mOverflow() <= 1, 'overflow no cadastro');
  await mp.locator('#signupName').fill('Ana'); await mp.locator('#signupSurname').fill('Costa');
  await mp.locator('#signupId').fill('mobile@exemplo.com'); await mp.locator('#signupPass').fill('segredo1'); await mp.locator('#signupPass2').fill('segredo1');
  await mp.locator('#signupForm button[type=submit]').click(); await mp.locator('#onboardingView').waitFor({ state: 'visible' });
  assert.ok(await mOverflow() <= 1, 'overflow no onboarding'); assert.equal(await mp.locator('#onboardingView').isVisible(), true);
  assert.deepEqual(mctx.errors, []);
  await finish(mctx);
});

await test('conta local: cadastro por e-mail, onboarding homem e troca de objetivo para glúteos bloqueada no perfil homem', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9), fresh: true });
  const { page, errors } = ctx;
  assert.equal(await page.locator('#loginForm').isVisible(), true);
  await page.locator('#showSignupBtn').click(); await page.waitForTimeout(60);
  await page.locator('#signupName').fill('João'); await page.locator('#signupSurname').fill('Pereira');
  await page.locator('#signupId').fill('Aluno@Exemplo.com'); await page.locator('#signupPass').fill('senha123'); await page.locator('#signupPass2').fill('senha123');
  await jsClick(page.locator('#signupForm button[type=submit]')); await page.locator('#onboardingView').waitFor({ state: 'visible' });
  await page.locator('input[name="onboardGender"][value="female"]').check();
  assert.equal(await page.locator('#goalGlutesCard').isVisible(), true);
  await page.locator('input[name="onboardGoal"][value="glutes"]').check();
  await jsClick(page.locator('input[name="onboardGender"][value="male"]'));
  assert.equal(await page.locator('#goalGlutesCard').isHidden(), true, 'objetivo glúteos fica oculto para homem');
  assert.equal(await page.locator('input[name="onboardGoal"]:checked').getAttribute('value'), 'muscle');
  await jsClick(page.locator('#onboardingForm button[type=submit]'));
  await page.locator('#homeView').waitFor({ state: 'visible' }); await page.waitForTimeout(100);
  let st = await stateOf(page);
  assert.equal(st.auth.account.login, 'aluno@exemplo.com'); assert.equal(st.auth.account.loginType, 'email');
  assert.equal(st.trainingTemplate, 'male'); assert.equal(st.anatomyModel, 'male'); assert.equal(st.lowerEmphasis, false);
  assert.equal(st.profile.gender, 'male'); assert.equal(st.profile.goal, 'muscle'); assert.equal(st.profile.goalLabel, 'Ganhar massa muscular');
  assert.equal(await page.locator('#dayDetails h2').innerText(), 'Quadríceps e panturrilhas');
  const info = await page.locator('#planCycleInfo').innerText();
  assert.match(info, /Divisão Masculina/); assert.match(info, /3 dias de superiores e 2 de membros inferiores/); assert.match(info, /Objetivo: Ganhar massa muscular/);
  await page.locator('#logoutBtn').click(); await page.waitForTimeout(80);
  await page.locator('#loginId').fill('ALUNO@EXEMPLO.COM'); await page.locator('#loginPass').fill('senha123');
  await jsClick(page.locator('#loginForm button[type=submit]')); await page.locator('#homeView').waitFor({ state: 'visible' });
  st = await stateOf(page); assert.equal(st.auth.signedIn, true);
  assert.deepEqual(errors, []); await finish(ctx);
});

await test('conta local: cadastro por usuário e login sem diferenciar maiúsculas', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9), fresh: true });
  const { page, errors } = ctx;
  assert.equal(await page.locator('#loginForm').isVisible(), true);
  await page.locator('#showSignupBtn').click(); await page.waitForTimeout(60);
  await page.locator('#signupName').fill('Lucas'); await page.locator('#signupSurname').fill('Andrade');
  await page.locator('#signupId').fill('Aluno.Teste_1'); await page.locator('#signupPass').fill('senha123'); await page.locator('#signupPass2').fill('senha123');
  await jsClick(page.locator('#signupForm button[type=submit]')); await page.locator('#onboardingView').waitFor({ state: 'visible' });
  await page.locator('input[name="onboardGender"][value="male"]').check();
  await jsClick(page.locator('#onboardingForm button[type=submit]')); await page.locator('#homeView').waitFor({ state: 'visible' });
  let st = await stateOf(page);
  assert.equal(st.auth.account.login, 'aluno.teste_1'); assert.equal(st.auth.account.loginType, 'username'); assert.equal(st.trainingTemplate, 'male');
  await page.locator('#logoutBtn').click(); await page.waitForTimeout(80);
  await page.locator('#loginId').fill('ALUNO.TESTE_1'); await page.locator('#loginPass').fill('senha123');
  await jsClick(page.locator('#loginForm button[type=submit]')); await page.locator('#homeView').waitFor({ state: 'visible' });
  st = await stateOf(page); assert.equal(st.auth.signedIn, true);
  assert.deepEqual(errors, []); await finish(ctx);
});

// 1 — Tela inicial
await test('home: calendário é a tela inicial, sem boas-vindas, dia atual destacado e próximos treinos', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9) });
  const { page } = ctx;
  assert.equal(await page.locator('dialog[open]').count(), 0, 'nenhum painel de boas-vindas deve abrir');
  assert.equal(await page.locator('#choose').count(), 0);
  assert.equal(await page.locator('#homeView').isVisible(), true);
  assert.equal(await page.locator('#executionView').isHidden(), true);
  assert.equal(await page.locator('#dock button:not([hidden]) .dock-ico').count(), 5, 'dock tem ícones nas 5 abas visíveis');
  assert.match(await page.title(), /KRATEUS FIT — Musculação e Treino/);
  assert.ok(!/grátis|gratis|personal/i.test(await page.title()), 'título sem "grátis" ou "personal"');
  assert.equal(await page.locator('#dayDetails h2').innerText(), 'Quadríceps e panturrilhas');
  assert.equal(await page.locator('#dayDetails em').innerText(), 'QUARTA-FEIRA, 9 DE DEZEMBRO DE 2026');
  assert.match(await page.locator('#dayDetails').innerText(), /6 exercícios · 18 séries/);
  assert.doesNotMatch(await page.locator('#dayDetails').innerText(), /GIF disponível/i, 'texto GIF disponível removido da prévia');
  assert.ok(await page.locator('#dayDetails [data-action="start-session"]').isVisible(), 'botão Iniciar treino');
  assert.ok(await page.locator('#dayDetails .day-actions').evaluate(el => Boolean(el.compareDocumentPosition(el.parentElement.querySelector('.session-preview')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'CTA de iniciar treino aparece antes da lista de exercícios');
  assert.match(await page.locator('#dayDetails .chip').first().innerText(), /Disponível para iniciar/);
  assert.equal(await page.locator('#calendarGrid .cal-day.is-today').count(), 1);
  assert.equal(await page.locator('#calendarGrid .cal-day.is-today').getAttribute('data-date'), '2026-12-09');
  assert.equal(await page.locator('#nextWorkouts .next-item').count(), 3);
  assert.match(await page.locator('#nextWorkouts').innerText(), /10\/12\/2026/);
  assert.match(await page.locator('#planCycleInfo').innerText(), /Divisão Masculina/);
  const days = await calendarMap(page);
  assert.equal(Object.values(days).filter(c => /\bst-missed\b/.test(c)).length, 0, 'sem faltas antes do início');
  for (const d of ['2026-12-01', '2026-12-02', '2026-12-07', '2026-12-08']) assert.ok(!/\bst-missed\b/.test(days[d]), `${d} não pode ser falta`);
  assert.match(days['2026-12-06'], /\bst-rest\b/); assert.match(days['2026-12-09'], /\bst-open\b/);
  assert.equal(await page.locator('#homeView img').count(), 0, 'mascotes não aparecem na tela inicial');
  assert.equal(await page.locator('#executionView').count(), 1);
  await finish(ctx);
});

// 2 — Fluxo completo de treino
await test('treino: iniciar, série decimal, descanso, edição sem duplicar, retomada, conclusão e calendário', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9) });
  const { page, errors } = ctx;
  await page.locator('#dayDetails [data-action="start-session"]').click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#executionView').isVisible(), true);
  assert.equal(await page.locator('.exec-top').evaluate(el => getComputedStyle(el).position), 'sticky', 'barra de topo do treino fica fixa ao rolar');
  assert.equal(await page.locator('#execTitle').innerText(), 'Quadríceps e panturrilhas');
  assert.equal(await page.locator('#nameEx').innerText(), 'Prensa de pernas (leg press)');
  assert.equal(await page.locator('#exCounter').innerText(), 'Exercício 1 de 6');
  assert.equal(await page.locator('#setCounter').innerText(), '0 de 18 séries');
  assert.match(await page.locator('#demoBox').innerText(), /^$/); // contém imagem
  await page.waitForFunction(() => { const img = document.querySelector('#demoGif'); return img && img.complete && img.naturalWidth === 180; });
  assert.match(await page.locator('#demoGif').getAttribute('src'), /^data:image\/gif;base64,/);
  assert.equal((await page.locator('#demoNote').innerText()).trim(), '', 'nota de demonstração removida');
  assert.deepEqual(await page.locator('#setIndicators .set-chip').allInnerTexts(), ['Série 1\nPróxima', 'Série 2\nAguardando', 'Série 3\nAguardando']);
  await page.locator('#execSound').uncheck();
  // primeira série com carga decimal e vírgula
  await submitSet(page, '40,5', '8');
  assert.equal(await isRestOpen(page), true, 'descanso inicia automaticamente');
  assert.match(await page.locator('#restNext').innerText(), /Série 2/);
  const initialClock = await page.locator('#restOutput').innerText();
  assert.match(initialClock, /^0[12]:\d{2}$/);
  let st = await stateOf(page); let sess = st.sessions[0]; let ex1 = sess.exercises[0];
  assert.equal(st.xp, 10); assert.equal(st.programStart, '2026-12-09'); assert.equal(sess.status, 'in_progress');
  assert.equal(ex1.setRecords[0].done, true); assert.equal(ex1.setRecords[0].loadKg, 40.5); assert.equal(ex1.setRecords[0].reps, 8);
  assert.equal(st.lastLoads.Leg_Press, 40.5);
  // clique acidental / submit extra enquanto descanso aberto não registra nem pontua
  await page.evaluate(() => { const f = document.querySelector('#setForm'); f.requestSubmit(); f.requestSubmit(); });
  await page.waitForTimeout(60);
  st = await stateOf(page); ex1 = st.sessions[0].exercises[0];
  assert.equal(st.xp, 10); assert.equal(ex1.setRecords.filter(r => r.done).length, 1, 'sem registro duplicado');
  // +15 s e fechar descanso
  await jsClick(page.locator('#restPlus')); assert.notEqual(await page.locator('#restOutput').innerText(), initialClock);
  await jsClick(page.locator('#restSkip')); await page.waitForTimeout(80);
  assert.equal(await isRestOpen(page), false); assert.equal(await page.locator('#load').inputValue(), '40,5', 'última carga já fica indicada');
  assert.match(await page.locator('#loadHint').innerText(), /Última carga: 40,5 kg/);
  assert.equal(await page.locator('#setIndicators .set-chip').nth(0).innerText(), 'Série 1\n✓ 40,5 kg · 8 rep.');
  // corrigir série registrada
  await page.locator('#setIndicators .set-chip').nth(0).click(); await page.waitForTimeout(60);
  assert.equal(await page.locator('#completeSetBtn').innerText(), 'Salvar correção');
  assert.equal(await page.locator('#load').inputValue(), '40,5'); assert.equal(await page.locator('#reps').inputValue(), '8');
  await submitSet(page, '42,5', '9');
  assert.equal(await isRestOpen(page), false, 'correção não abre novo descanso');
  st = await stateOf(page); ex1 = st.sessions[0].exercises[0];
  assert.equal(st.xp, 10, 'corrigir não duplica XP'); assert.equal(ex1.setRecords[0].loadKg, 42.5); assert.equal(ex1.setRecords[0].reps, 9);
  assert.equal(await page.locator('#completeSetBtn').innerText(), 'Concluir série');
  // mais duas séries -> próximo exercício
  await submitSet(page, '42,5', '9'); assert.equal(await isRestOpen(page), true); await jsClick(page.locator('#restSkip')); await page.waitForTimeout(60);
  await submitSet(page, '42,5', '9'); await page.waitForTimeout(60);
  assert.equal(await page.locator('#exCounter').innerText(), 'Exercício 2 de 6', 'próximo exercício disponível após a última série');
  await jsClick(page.locator('#restSkip')); await page.waitForTimeout(60);
  assert.equal(await page.locator('#nameEx').innerText(), 'Agachamento com barra');
  assert.equal(await page.locator('#setCounter').innerText(), '3 de 18 séries');
  assert.equal(await page.locator('#nextExercise').isDisabled(), true, 'próximo bloqueado enquanto exercício atual incompleto');
  // cabeçalho sem seletor de anatomia: modelo vem do cadastro/perfil e não muda durante o treino
  const before = await stateOf(page); const beforePlan = JSON.stringify(before.cycles[0].days); const beforeSession = JSON.stringify(before.sessions[0]);
  assert.equal(await page.locator('#anatMale, #anatFemale, .anatomy-seg').count(), 0, 'sem Anatomia Masculino/Feminino no cabeçalho');
  assert.equal(await page.locator('#logoutBtn').isVisible(), true, 'cabeçalho tem Sair');
  st = await stateOf(page);
  assert.equal(st.anatomyModel, 'male'); assert.equal(st.trainingTemplate, 'male');
  assert.equal(JSON.stringify(st.cycles[0].days), beforePlan); assert.equal(JSON.stringify(st.sessions[0]), beforeSession);
  assert.equal(await page.locator('dialog[open]').count(), 0);
  // volta ao calendário e recarrega: retomada
  await page.locator('#execBack').click(); await page.waitForTimeout(200);
  assert.equal(await page.locator('#activeBanner').isVisible(), true);
  assert.match(await page.locator('#activeBanner').innerText(), /3 de 18 séries/);
  assert.equal(await page.locator('#activeBanner [data-action="continue-session"]').count(), 1, 'aviso superior mantém o botão Continuar treino');
  assert.equal(await page.locator('#dayDetails [data-action="continue-session"]').count(), 0, 'card do dia não duplica o botão Continuar treino');
  assert.match(await page.locator('#dayDetails').innerText(), /Use “Continuar treino” no aviso acima/);
  let days = await calendarMap(page); assert.match(days['2026-12-09'], /\bst-running\b/);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 }); await page.waitForTimeout(450);
  assert.equal(await page.locator('#activeBanner').isVisible(), true, 'sessão interrompida persiste após recarregar');
  assert.match(await page.locator('#activeBanner').innerText(), /Continuar treino/);
  await page.locator('#activeBanner [data-action="continue-session"]').click(); await page.waitForTimeout(350);
  assert.equal(await page.locator('#nameEx').innerText(), 'Agachamento com barra');
  assert.equal(await page.locator('#setCounter').innerText(), '3 de 18 séries');
  // concluir os demais exercícios
  await completeSession(page, { load: '20', reps: '8' });
  assert.equal(await page.locator('#sessionDone').isVisible(), true);
  assert.match(await page.locator('#sessionDone').innerText(), /TREINO CONCLUÍDO/);
  st = await stateOf(page);
  sess = st.sessions.find(s => s.date === '2026-12-09');
  assert.equal(sess.status, 'completed'); assert.equal(st.activeSessionId, null); assert.equal(st.xp, 30 + 15 * 10 + 20);
  assert.equal(sess.exercises.reduce((n, e) => n + e.setRecords.filter(r => r.done).length, 0), 18);
  // voltar e ver calendário marcado + resumo
  await page.locator('#doneBack').click(); await page.waitForTimeout(200);
  days = await calendarMap(page); assert.match(days['2026-12-09'], /\bst-done\b/);
  assert.equal(await page.locator('#dayDetails [data-action="start-session"]').count(), 0);
  assert.match(await page.locator('#dayDetails .chip').first().innerText(), /Concluído/);
  await page.locator('#dayDetails [data-action="summary"]').click(); await page.waitForTimeout(100);
  assert.equal(await page.locator('#summaryDialog').evaluate(el => el.open), true);
  assert.match(await page.locator('#summaryContent').innerText(), /Prensa de pernas/);
  assert.match(await page.locator('#summaryContent').innerText(), /42,5 kg × 9/);
  await page.locator('#summaryClose').click();
  // persistência e ausência de faltas retroativas
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 }); await page.waitForTimeout(450);
  assert.equal(await page.locator('#xpText').innerText(), '200 XP');
  days = await calendarMap(page); assert.match(days['2026-12-09'], /\bst-done\b/);
  assert.equal(Object.values(days).filter(c => /\bst-missed\b/.test(c)).length, 0);
  assert.deepEqual(errors, []);
  await finish(ctx);
});

// 2b — Troca de exercício na sessão
await test('troca de exercício: alternativas atuais para o mesmo músculo, preserva prescrição, histórico e persiste', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9) });
  const { page, errors } = ctx;
  await page.locator('#dayDetails [data-action="start-session"]').click(); await page.waitForTimeout(450);
  assert.equal(await page.locator('#nameEx').innerText(), 'Prensa de pernas (leg press)');
  assert.equal(await page.locator('#swapExerciseBtn').isVisible(), true);
  const beforeCycles = JSON.stringify((await stateOf(page)).cycles);
  await jsClick(page.locator('#swapExerciseBtn')); await page.waitForTimeout(80);
  assert.equal(await page.locator('#swapDialog').evaluate(el => el.open), true);
  const options = page.locator('#swapList .swap-option');
  assert.equal(await options.count(), 2);
  const chosenName = (await options.first().locator('b').innerText()).trim();
  assert.ok(!/prensa|leg press/i.test(chosenName), 'alternativa não pode ser outra prensa');
  await jsClick(options.first()); await page.waitForTimeout(100);
  assert.equal(await page.locator('#swapDialog').evaluate(el => el.open), false);
  assert.equal(await page.locator('#nameEx').innerText(), chosenName);
  let st = await stateOf(page); let sess = st.sessions.find(s => s.status === 'in_progress'); let ex = sess.exercises[0];
  assert.notEqual(ex.exerciseId, 'Leg_Press'); assert.equal(ex.name, chosenName); assert.equal(ex.group, 'Quadríceps');
  assert.deepEqual(ex.swappedFrom, { exerciseId: 'Leg_Press', name: 'Prensa de pernas (leg press)' });
  assert.ok(ex.swappedAt);
  assert.deepEqual([ex.sets, ex.repsMin, ex.repsMax, ex.restSeconds, ex.rir], [3, 6, 10, 120, 2]);
  assert.equal(ex.setRecords.length, 3); assert.ok(ex.setRecords.every(r => !r.done));
  assert.equal(JSON.stringify(st.cycles), beforeCycles, 'troca não altera o plano');
  await submitSet(page, '20', '8'); await skipRestIfOpen(page);
  assert.equal(await page.locator('#swapExerciseBtn').isHidden(), true, 'sem troca após registrar série');
  await completeSession(page, { load: '20', reps: '8' });
  await page.locator('#doneBack').click(); await page.waitForTimeout(180);
  await page.locator('#dayDetails [data-action="summary"]').click(); await page.waitForTimeout(100);
  const summary = await page.locator('#summaryContent').innerText();
  assert.ok(summary.includes(chosenName));
  assert.match(summary, /Trocado: Prensa de pernas \(leg press\)/);
  await page.locator('#summaryClose').click();
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 }); await page.waitForTimeout(400);
  st = await stateOf(page);
  const done = st.sessions.find(s => s.status === 'completed');
  assert.equal(done.exercises[0].name, chosenName);
  assert.equal(done.exercises[0].swappedFrom.exerciseId, 'Leg_Press');
  assert.deepEqual(errors, []);
  await finish(ctx);
});

await test('troca de exercício: sem alternativa compatível avisa e não altera a sessão', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9) });
  const { page, errors } = ctx;
  await page.locator('#dayDetails [data-action="start-session"]').click(); await page.waitForTimeout(400);
  const before = JSON.stringify((await stateOf(page)).sessions);
  await page.evaluate(() => { window.KrateusApp.engine.alternativesFor = () => []; });
  await jsClick(page.locator('#swapExerciseBtn')); await page.waitForTimeout(80);
  assert.equal(await page.locator('#swapDialog').evaluate(el => el.open), true);
  assert.equal(await page.locator('#swapList .swap-option').count(), 0);
  assert.match(await page.locator('#swapMsg').innerText(), /Nenhuma alternativa compatível/);
  await jsClick(page.locator('#swapClose')); await page.waitForTimeout(60);
  assert.equal(JSON.stringify((await stateOf(page)).sessions), before);
  assert.equal(await page.locator('#nameEx').innerText(), 'Prensa de pernas (leg press)');
  assert.deepEqual(errors, []);
  await finish(ctx);
});

// 3 — Calendário: faltas, descanso e futuro
await test('calendário: faltas só em treino previsto passado após o início; descanso e futuro nunca são falta', async () => {
  const seed = buildSeedState({ engine, ...CFG_M, programStart: '2026-12-09', completedDates: ['2026-12-09'] });
  const ctx = await openApp({ time: T(2026, 12, 21), seed });
  const { page } = ctx;
  const days = await calendarMap(page);
  for (const d of ['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-07', '2026-12-08']) assert.ok(/\bst-outside\b/.test(days[d]), `${d} antes do início = neutro`);
  for (const d of ['2026-12-05', '2026-12-06', '2026-12-12', '2026-12-13', '2026-12-19', '2026-12-20', '2026-12-26', '2026-12-27']) assert.ok(/\bst-rest\b/.test(days[d]), `${d} descanso = branco`);
  assert.match(days['2026-12-09'], /\bst-done\b/);
  for (const d of ['2026-12-10', '2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']) assert.ok(/\bst-missed\b/.test(days[d]), `${d} falta prevista passada`);
  assert.equal(Object.values(days).filter(c => /\bst-missed\b/.test(c)).length, 7);
  assert.match(days['2026-12-21'], /\bst-planned\b/); assert.ok(/\bis-today\b/.test(days['2026-12-21']));
  for (const d of ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']) assert.ok(/\bst-planned\b/.test(days[d]), `${d} futuro previsto`);
  // sem faltas no futuro
  const today = '2026-12-21';
  assert.ok(Object.entries(days).filter(([d, c]) => d > today && /\bst-missed\b/.test(c)).length === 0);
  // dia de descanso passado: título opcional, sem sugestões nem início retroativo
  await page.locator('#calendarGrid [data-date="2026-12-12"]').click(); await page.waitForTimeout(80);
  assert.match(await page.locator('#dayDetails').innerText(), /Descanso opcional/);
  assert.equal(await page.locator('#dayDetails [data-action="start-session"]').count(), 0);
  assert.equal(await page.locator('#dayDetails [data-action="choose-rest-workout"]').count(), 0);
  // falta passada
  await page.locator('#calendarGrid [data-date="2026-12-10"]').click(); await page.waitForTimeout(80);
  assert.match(await page.locator('#dayDetails .chip').first().innerText(), /Falta/);
  assert.equal(await page.locator('#dayDetails [data-action="start-session"]').count(), 0);
  // futuro: consulta liberada e com botão Iniciar treino ao selecionar o dia
  await page.locator('#calendarGrid [data-date="2026-12-22"]').click(); await page.waitForTimeout(80);
  assert.match(await page.locator('#dayDetails').innerText(), /Treino previsto/);
  assert.match(await page.locator('#dayDetails').innerText(), /iniciar agora mesmo/);
  assert.equal(await page.locator('#dayDetails [data-action="start-session"]').isVisible(), true, 'dia futuro selecionado pode iniciar');
  // hoje: também pode iniciar
  await page.locator('#calendarGrid [data-date="2026-12-21"]').click(); await page.waitForTimeout(80);
  assert.match(await page.locator('#dayDetails .chip').first().innerText(), /Previsto/);
  assert.equal(await page.locator('#dayDetails [data-action="start-session"]').isVisible(), true);
  await finish(ctx);
});

// 3b — Descanso opcional aos sábados: sugestões, escolha antecipada e início
await test('descanso opcional: sábado com sugestões, escolha antecipada e início de treino extra', async () => {
  // 1) escolher antecipadamente um sábado futuro (2026-12-12)
  let ctx = await openApp({ time: T(2026, 12, 9) });
  let page = ctx.page;
  await page.locator('#calendarGrid [data-date="2026-12-12"]').click(); await page.waitForTimeout(80);
  assert.match(await page.locator('#dayDetails').innerText(), /Descanso opcional/);
  assert.match(await page.locator('#dayDetails').innerText(), /Sugestões de treino para sábado/i);
  const suggestions = page.locator('#dayDetails [data-action="choose-rest-workout"]');
  assert.equal(await suggestions.count(), 5, 'cinco treinos sugeridos para o sábado');
  await page.locator('#dayDetails [data-action="choose-rest-workout"][data-weekday="1"]').click(); await page.waitForTimeout(120);
  let st = await stateOf(page);
  assert.equal(st.restChoices['2026-12-12'], 1);
  assert.match(await page.locator('#dayDetails').innerText(), /Peito e tríceps/);
  assert.match(await page.locator('#dayDetails').innerText(), /treino opcional escolhido/);
  assert.equal(await page.locator('#dayDetails [data-action="start-session"]').isVisible(), true, 'dia futuro escolhido tem Iniciar treino');
  assert.equal(await page.locator('#dayDetails [data-action="clear-rest-choice"]').isVisible(), true);
  let days = await calendarMap(page); assert.match(days['2026-12-12'], /\bst-(open|planned)\b/);
  await page.locator('#dayDetails [data-action="clear-rest-choice"]').click(); await page.waitForTimeout(100);
  st = await stateOf(page); assert.equal(st.restChoices['2026-12-12'], undefined);
  days = await calendarMap(page); assert.match(days['2026-12-12'], /\bst-rest\b/);
  await finish(ctx);

  // 2) no sábado, escolher o treino sugerido e iniciar pelo botão Iniciar treino
  ctx = await openApp({ time: T(2026, 12, 12) });
  page = ctx.page;
  assert.match(await page.locator('#dayDetails').innerText(), /Descanso opcional/);
  assert.match(await page.locator('#dayDetails').innerText(), /Sugestões de treino para sábado/i);
  await page.locator('#dayDetails [data-action="choose-rest-workout"][data-weekday="1"]').click(); await page.waitForTimeout(120);
  assert.equal(await page.locator('#executionView').isVisible(), false, 'escolher o treino não inicia sozinho');
  assert.match(await page.locator('#dayDetails h2').innerText(), /Peito e tríceps/);
  assert.equal(await page.locator('#dayDetails [data-action="start-session"]').isVisible(), true, 'Iniciar treino aparece após escolher');
  await page.locator('#dayDetails [data-action="start-session"]').click(); await page.waitForTimeout(500);
  assert.equal(await page.locator('#executionView').isVisible(), true);
  assert.equal(await page.locator('#execTitle').innerText(), 'Peito e tríceps');
  st = await stateOf(page);
  assert.equal(st.restChoices['2026-12-12'], 1);
  assert.equal(st.sessions[0].date, '2026-12-12'); assert.equal(st.sessions[0].title, 'Peito e tríceps'); assert.equal(st.sessions[0].status, 'in_progress');
  assert.equal(st.programStart, '2026-12-12');
  await page.locator('#execBack').click(); await page.waitForTimeout(200);
  days = await calendarMap(page); assert.match(days['2026-12-12'], /\bst-running\b/);
  await finish(ctx);
});

// 4 — Renovação mensal + ajustes pendentes
await test('renovação: ciclo 2 após 30 dias, histórico preservado, nova ficha com âncoras e ajustes agendados aplicados', async () => {
  const pending = { template: 'female', level: 'beginner', equipment: 'academy', limitations: ['knee'], lowerEmphasis: false };
  const seed = buildSeedState({ engine, ...CFG_M, programStart: '2026-12-09', completedDates: ['2026-12-09'], nextCycleSettings: pending });
  const oldCycle0 = JSON.stringify(seed.cycles[0]); const oldSession = JSON.stringify(seed.sessions[0]); const oldXp = seed.xp;
  const ctx = await openApp({ time: T(2027, 1, 11), seed }); // 33 dias depois, segunda
  const { page } = ctx;
  const st = await stateOf(page);
  assert.equal(st.cycles.length, 2, 'segundo ciclo gerado automaticamente');
  assert.equal(st.cycles[0].template, 'male'); assert.equal(st.cycles[1].template, 'female');
  assert.equal(st.cycles[1].level, 'beginner'); assert.equal(st.cycles[1].equipment, 'academy');
  assert.deepEqual(st.cycles[1].limitations, ['knee']); assert.equal(st.cycles[1].lowerEmphasis, false);
  assert.equal(st.cycles[1].startDate, '2027-01-08'); assert.equal(st.cycles[1].endDate, '2027-02-06');
  assert.equal(st.nextCycleSettings, null); assert.equal(st.trainingTemplate, 'female'); assert.equal(st.level, 'beginner');
  assert.equal(JSON.stringify(st.cycles[0]), oldCycle0, 'ciclo anterior intacto');
  assert.equal(JSON.stringify(st.sessions[0]), oldSession, 'histórico de sessões intacto'); assert.equal(st.xp, oldXp);
  assert.equal(st.sessions.length, 1);
  // nova ficha não repete integralmente; âncoras dos dias de mesmo grupo (terça: costas/bíceps) preservadas
  const c0 = st.cycles[0], c1 = st.cycles[1];
  assert.notDeepEqual(c1.days[2].exercises.map(e => e.id), c0.days[2].exercises.map(e => e.id));
  for (const anchor of c0.days[2].exercises.filter(e => e.anchor)) assert.ok(c1.days[2].exercises.some(e => e.id === anchor.id), `âncora ${anchor.id} mantida`);
  // nova ficha respeita limitações/nível
  for (const day of Object.values(c1.days)) for (const ex of day.exercises) {
    const at = engine.getAttrs(ex.id);
    for (const lim of pending.limitations) assert.ok(!globalThis.KrateusEngine.LIMITATIONS[lim].blocked.test(at.norm), `limitação ${lim} em ${ex.id}`);
    assert.equal(at.level, 'Iniciante'); assert.equal(ex.sets, 3);
  }
  // UI no novo ciclo (segunda, dia 4 do ciclo 2): feminino iniciante em casa
  assert.equal(await page.locator('#dayDetails h2').innerText(), 'Glúteos e posteriores');
  assert.match(await page.locator('#planCycleInfo').innerText(), /Ciclo 2 · dia 4 de 30/);
  assert.match(await page.locator('#dayDetails').innerText(), /6 exercícios · 18 séries/);
  // voltar para dezembro e conferir histórico no calendário
  await page.locator('#calPrev').click(); await page.waitForTimeout(100);
  const days = await calendarMap(page);
  assert.match(days['2026-12-09'], /\bst-done\b/);
  await page.locator('#calendarGrid [data-date="2026-12-09"]').click(); await page.waitForTimeout(80);
  assert.match(await page.locator('#dayDetails .chip').first().innerText(), /Concluído/);
  await page.locator('#dayDetails [data-action="summary"]').click();
  assert.match(await page.locator('#summaryContent').innerText(), /Quadríceps e panturrilhas/);
  await page.locator('#summaryClose').click();
  await finish(ctx);
});

// 5 — Plano, anatomia do perfil e ajustes no ciclo ativo
await test('plano: divisão masculina/feminina, ênfase, nível/equipamento, anatomia do perfil e ajuste para próximo ciclo', async () => {
  const ctx = await openApp({ time: T(2026, 12, 7) }); // segunda
  const { page } = ctx;
  assert.equal(await page.locator('#dayDetails h2').innerText(), 'Peito e tríceps');
  let st = await stateOf(page);
  assert.equal(st.trainingTemplate, 'male'); assert.equal(st.anatomyModel, 'male'); assert.equal(st.profile.gender, 'male');
  // cabeçalho não tem seletor Anatomia Masculino/Feminino; modelo vem do cadastro
  assert.equal(await page.locator('#anatMale, #anatFemale, .anatomy-seg').count(), 0);
  assert.equal(await page.locator('dialog[open]').count(), 0);
  // plano inicial
  await page.locator('#openPlan').click(); await page.waitForTimeout(80);
  assert.equal(await page.locator('#planDialog').evaluate(el => el.open), true);
  assert.equal(await page.locator('#emphasisWrap').isHidden(), true);
  await page.locator('input[name="planTemplate"][value="female"]').check(); await page.waitForTimeout(60);
  assert.equal(await page.locator('#emphasisWrap').isVisible(), true);
  assert.equal(await page.locator('#planEmphasis').isChecked(), true);
  assert.match(await page.locator('#templateDays').innerText(), /Segunda Glúteos e posteriores/);
  await page.locator('#planLevel').selectOption('advanced'); await page.locator('#planEquipment').selectOption('home');
  await page.locator('#planForm button[type=submit]').click(); await page.waitForTimeout(120);
  assert.equal(await page.locator('#planDialog').evaluate(el => el.open), false);
  st = await stateOf(page);
  assert.equal(st.trainingTemplate, 'female'); assert.equal(st.lowerEmphasis, true); assert.equal(st.level, 'advanced'); assert.equal(st.equipment, 'home');
  assert.equal(st.anatomyModel, 'male', 'anatomia permanece a do perfil (homem), mesmo ao ajustar a divisão para feminina');
  assert.equal(st.profile.gender, 'male');
  assert.equal(await page.locator('#dayDetails h2').innerText(), 'Glúteos e posteriores');
  const det = await page.locator('#dayDetails').innerText();
  assert.match(det, /7 exercícios/); assert.match(det, /27 séries/);
  assert.match(await page.locator('#planCycleInfo').innerText(), /Divisão Feminina · Avançado · Em casa/);
  assert.equal(await page.locator('#anatMale, #anatFemale, .anatomy-seg').count(), 0, 'ajustar plano não cria seletor de anatomia');
  // começa o treino e agenda alteração para o próximo ciclo (ciclo atual consistente)
  await page.locator('#dayDetails [data-action="start-session"]').click(); await page.waitForTimeout(350);
  assert.equal(await page.locator('#executionView').isVisible(), true);
  await page.locator('#execBack').click(); await page.waitForTimeout(180);
  const cycle0Before = JSON.stringify((await stateOf(page)).cycles[0]);
  await page.locator('#openPlan').click(); await page.waitForTimeout(80);
  assert.match(await page.locator('#planScopeNote').innerText(), /renovação do próximo ciclo/);
  await page.locator('#planLevel').selectOption('beginner');
  await page.locator('#planForm button[type=submit]').click(); await page.waitForTimeout(120);
  st = await stateOf(page);
  assert.equal(st.level, 'advanced', 'ciclo atual permanece avançado');
  assert.equal(st.nextCycleSettings.level, 'beginner'); assert.equal(st.nextCycleSettings.equipment, 'home');
  assert.equal(JSON.stringify(st.cycles[0]), cycle0Before);
  assert.equal(await page.locator('#planPendingNote').isVisible(), true);
  assert.match(await page.locator('#planPendingNote').innerText(), /Ajustes agendados/);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(250);
  st = await stateOf(page);
  assert.equal(st.trainingTemplate, 'female'); assert.equal(st.anatomyModel, 'male'); assert.equal(st.profile.gender, 'male'); assert.equal(st.nextCycleSettings.level, 'beginner');
  assert.equal(await page.locator('#dayDetails h2').innerText(), 'Glúteos e posteriores');
  await finish(ctx);
});

// 6 — Sugestão de progressão (sem aplicar automaticamente)
await test('progressão: sugestão baseada no último treino, não altera carga sem confirmação', async () => {
  const baseCycle = engine.buildCycle({ ...CFG_M, cycleIndex: 0 });
  const repsByExercise = Object.fromEntries(Object.values(baseCycle.days).flatMap(d => d.exercises).map(ex => [ex.id, ex.repsMax]));
  const seed = buildSeedState({ engine, ...CFG_M, programStart: '2026-12-02', completedDates: ['2026-12-02'], repsByExercise, loadKg: 40 });
  const ctx = await openApp({ time: T(2026, 12, 30), seed }); // quarta, ainda no ciclo 0 (28 dias)
  const { page } = ctx;
  await page.locator('#dayDetails [data-action="start-session"]').click(); await page.waitForTimeout(350);
  assert.equal(await page.locator('#nameEx').innerText(), 'Prensa de pernas (leg press)');
  assert.match(await page.locator('#loadHint').innerText(), /Última carga: 40 kg/);
  assert.equal(await page.locator('#load').inputValue(), '40', 'sugestão não é aplicada automaticamente; última carga indicada');
  assert.equal(await page.locator('#suggestion').isVisible(), true);
  assert.match(await page.locator('#suggestion').innerText(), /42 kg/);
  assert.match(await page.locator('#suggestion').innerText(), /40 → 42 kg/);
  await page.locator('#applySuggestion').click();
  assert.equal(await page.locator('#load').inputValue(), '42');
  let st = await stateOf(page);
  assert.equal(st.sessions.find(s => s.status === 'in_progress').exercises[0].setRecords[0].done, false, 'aplicar sugestão não registra série');
  assert.equal(st.lastLoads.Leg_Press, 40, 'última carga só muda quando a série é registrada');
  await submitSet(page, '42', '8'); await skipRestIfOpen(page);
  st = await stateOf(page);
  assert.equal(st.lastLoads.Leg_Press, 42);
  await finish(ctx);
});

// 6b — Entrada prática de carga/repetições e histórico
await test('carga e repetições: chips de carga, grade 1–30, histórico pré-indicado e persistência', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9) });
  const { page, errors } = ctx;
  await page.locator('#dayDetails [data-action="start-session"]').click(); await page.waitForTimeout(400);
  assert.equal(await page.locator('#load').inputValue(), '', 'sem histórico começa vazio');
  assert.equal(await page.locator('#repsGrid .rep-btn.rep-quick').count(), 4, 'quatro atalhos de repetição mais usados (8/10/12/15 por padrão)');
  assert.deepEqual(await page.locator('#repsGrid .rep-btn.rep-quick').allInnerTexts(), ['8', '10', '12', '15']);
  assert.equal(await page.locator('#repFullGrid').isHidden(), true, 'grade 1–30 começa recolhida');
  assert.equal(await page.locator('#reps').inputValue(), '', 'repetição sem seleção inicial');
  await jsClick(page.locator('#toggleRepGrid'));
  assert.equal(await page.locator('#repFullGrid').isVisible(), true);
  assert.equal(await page.locator('#repFullGrid .rep-btn').count(), 30, 'grade completa tem 30 opções quando aberta');
  await jsClick(page.locator('#toggleRepGrid'));
  await jsClick(page.locator('#repsGrid .rep-quick[data-reps="10"]'));
  assert.equal(await page.locator('#reps').inputValue(), '10');
  await jsClick(page.locator('[data-rep-step="1"]'));
  assert.equal(await page.locator('#reps').inputValue(), '11', 'botão + aumenta a repetição personalizada');
  await jsClick(page.locator('[data-rep-step="-1"]'));
  assert.equal(await page.locator('#reps').inputValue(), '10', 'botão − diminui a repetição personalizada');
  assert.equal(await page.locator('#repCustomValue').innerText(), '10');
  const chipsText = await page.locator('#loadChips').innerText();
  for (const n of ['1 kg', '10 kg', '15 kg']) assert.ok(chipsText.includes(n), `chip de carga ${n}`);
  await jsClick(page.locator('#loadChips .load-more summary'));
  assert.ok((await page.locator('#loadChips').innerText()).includes('100 kg'), 'cargas maiores ficam em Mais cargas');
  await jsClick(page.locator('#loadChips .load-more summary'));
  await jsClick(page.locator('#loadChips [data-load-value="15"]'));
  assert.equal(await page.locator('#load').inputValue(), '15');
  assert.ok(await page.locator('#loadChips [data-load-value="15"]').evaluate(el => el.classList.contains('active')));
  await jsClick(page.locator('#repsGrid [data-reps="10"]'));
  assert.equal(await page.locator('#reps').inputValue(), '10');
  assert.equal(await page.locator('#repsGrid [data-reps="10"]').getAttribute('aria-pressed'), 'true');
  await jsClick(page.locator('#completeSetBtn')); await page.waitForTimeout(60);
  let st = await stateOf(page);
  assert.equal(st.lastLoads.Leg_Press, 15); assert.equal(st.lastReps.Leg_Press, 10);
  await skipRestIfOpen(page);
  assert.equal(await page.locator('#load').inputValue(), '15', 'carga da série anterior pré-indicada');
  assert.equal(await page.locator('#reps').inputValue(), '10', 'repetição da série anterior pré-selecionada');
  assert.equal(await page.locator('#repsGrid [data-reps="10"]').getAttribute('aria-pressed'), 'true');
  // digitar carga quebrada continua funcionando; próxima repetição atualiza o histórico
  await page.locator('#load').fill('20,5');
  await jsClick(page.locator('#repsGrid [data-reps="12"]'));
  await jsClick(page.locator('#completeSetBtn')); await page.waitForTimeout(60);
  st = await stateOf(page);
  assert.equal(st.lastLoads.Leg_Press, 20.5); assert.equal(st.lastReps.Leg_Press, 12);
  await skipRestIfOpen(page);
  assert.deepEqual(await page.locator('#repsGrid .rep-btn.rep-quick').allInnerTexts(), ['12', '10', '8', '15'], 'mais usados se reordenam pelo uso do aluno');
  // recarregar no meio da sessão mantém histórico e pré-seleção
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 }); await page.waitForTimeout(400);
  await page.locator('#activeBanner [data-action="continue-session"]').click(); await page.waitForTimeout(350);
  st = await stateOf(page);
  assert.equal(st.lastReps.Leg_Press, 12);
  assert.equal(await page.locator('#load').inputValue(), '20,5');
  assert.equal(await page.locator('#reps').inputValue(), '12');
  assert.equal(await page.locator('#repsGrid [data-reps="12"]').getAttribute('aria-pressed'), 'true');
  // corrigir série concluída mostra os valores salvos daquela série
  await page.locator('#setIndicators .set-chip').nth(1).click(); await page.waitForTimeout(60);
  assert.equal(await page.locator('#load').inputValue(), '20,5');
  assert.equal(await page.locator('#reps').inputValue(), '12');
  assert.equal(await page.locator('#repsGrid [data-reps="12"]').getAttribute('aria-pressed'), 'true');
  await jsClick(page.locator('#repsGrid [data-reps="15"]'));
  await jsClick(page.locator('#completeSetBtn')); await page.waitForTimeout(60);
  st = await stateOf(page);
  assert.equal(st.lastReps.Leg_Press, 15, 'correção também atualiza histórico');
  assert.equal(st.sessions.find(s => s.status === 'in_progress').exercises[0].setRecords[1].reps, 15);
  assert.match(await page.locator('#loadHint').innerText(), /Última carga: 20,5 kg × 15 rep/);
  // limpar somente o histórico deste exercício também impede o fallback de sessões antigas
  assert.equal(await page.locator('#clearExerciseHistoryBtn').isVisible(), true);
  await jsClick(page.locator('#clearExerciseHistoryBtn')); await page.waitForTimeout(100);
  st = await stateOf(page);
  assert.equal(st.lastLoads.Leg_Press, undefined); assert.equal(st.lastReps.Leg_Press, undefined);
  assert.equal(st.clearedHistory.Leg_Press, true);
  assert.equal(await page.locator('#load').inputValue(), '');
  assert.equal(await page.locator('#reps').inputValue(), '');
  assert.equal(await page.locator('#clearExerciseHistoryBtn').isHidden(), true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 }); await page.waitForTimeout(400);
  await page.locator('#activeBanner [data-action="continue-session"]').click(); await page.waitForTimeout(350);
  assert.equal(await page.locator('#load').inputValue(), '');
  assert.equal(await page.locator('#reps').inputValue(), '');
  assert.deepEqual(errors, []);
  await finish(ctx);
});

// 6c — Apagar histórico de treinos/cargas/repetições
await test('progresso: apagar histórico pede confirmação, remove treinos/cargas/repetições/XP e persiste', async () => {
  const seed = buildSeedState({ engine, ...CFG_M, programStart: '2026-12-02', completedDates: ['2026-12-02'], loadKg: 20, chests: { w1: '2026-12-02T12:00:00.000Z' }, equippedTitle: 't001' });
  const ctx = await openApp({ time: T(2026, 12, 9), seed });
  const { page, errors } = ctx;
  await page.locator('#xpChip').click(); await page.waitForTimeout(100);
  assert.equal(await page.locator('#progressDialog').evaluate(el => el.open), true);
  assert.match(await page.locator('#progressContent').innerText(), /Histórico de treinos/);
  await jsClick(page.locator('#clearHistoryBtn'));
  assert.equal(await page.locator('#clearHistoryConfirm').isVisible(), true);
  await jsClick(page.locator('#clearHistoryCancelBtn'));
  assert.equal(await page.locator('#clearHistoryConfirm').isHidden(), true);
  let st = await stateOf(page);
  assert.equal(st.sessions.length, 1, 'cancelar mantém histórico');
  await jsClick(page.locator('#clearHistoryBtn'));
  await jsClick(page.locator('#clearHistoryConfirmBtn')); await page.waitForTimeout(150);
  st = await stateOf(page);
  assert.equal(st.sessions.length, 0); assert.equal(st.cycles.length, 0); assert.equal(st.programStart, null);
  assert.equal(st.xp, 0); assert.deepEqual(st.lastLoads, {}); assert.deepEqual(st.lastReps, {}); assert.deepEqual(st.clearedHistory, {});
  assert.deepEqual(st.chests, {}, 'apagar histórico zera os baús resgatados'); assert.equal(st.equippedTitle, null, 'apagar histórico desequipa o título');
  assert.deepEqual(st.legacyLog, []); assert.deepEqual(st.legacyMarks, {});
  assert.equal(st.auth?.signedIn, true, 'conta local preservada');
  assert.equal(await page.locator('#progressDialog').evaluate(el => el.open), false);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 }); await page.waitForTimeout(400);
  st = await stateOf(page);
  assert.equal(st.sessions.length, 0); assert.equal(st.xp, 0);
  assert.deepEqual(errors, []);
  await finish(ctx);
});

// 6d — Estrada de Conquistas, ofensiva e baús
await test('gamificação: Estrada de Conquistas com ofensiva, baú resgatável, XP e persistência', async () => {
  const seed = buildSeedState({ engine, ...CFG_M, programStart: '2026-12-02', completedDates: ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08'], loadKg: 20 });
  const ctx = await openApp({ time: T(2026, 12, 9), seed });
  const { page, errors } = ctx;
  // cabeçalho: XP + ofensiva visível
  assert.equal(await page.locator('#xpText').innerText(), '1.000 XP');
  assert.equal(await page.locator('#streakText').isVisible(), true);
  assert.equal(await page.locator('#streakText').innerText(), '🔥 5');
  assert.equal(await page.locator('#xpChip').getAttribute('aria-label'), 'Progresso e gamificação: 1.000 XP · ofensiva de 5 treinos seguidos');
  await page.locator('#xpChip').click(); await page.waitForTimeout(100);
  let text = await page.locator('#progressContent').innerText();
  assert.match(text, /Nível 11 · 1\.000 XP/);
  assert.match(await page.locator('#progressContent .streak-line').innerText(), /Ofensiva: 5 treinos seguidos · dias de descanso não quebram/);
  assert.equal(await page.locator('#trailTitle').innerText(), 'Semana 2 de 4 · Pegando o ritmo');
  assert.equal(await page.locator('#trailProgressChip').innerText(), '5 de 20 treinos');
  assert.match(await page.locator('#trailNext').innerText(), /Baú da Semana 1 liberado: resgate \+50 XP!/);
  assert.equal(await page.locator('#trail .trail-week.is-done').count(), 1);
  assert.equal(await page.locator('#trail .trail-week.is-current').getAttribute('data-week'), 'w2');
  assert.equal(await page.locator('#trail .trail-node.is-done').count(), 2);
  assert.equal(await page.locator('#trail .trail-node.is-claimable').count(), 1);
  assert.equal(await page.locator('#trail .trail-node.is-current').getAttribute('data-node'), 'w2n1');
  const claim = page.locator('#trail [data-claim-chest="w1"]');
  assert.equal(await claim.innerText(), 'Resgatar +50 XP');
  assert.equal(await page.locator('#trail .trail-node[data-node="w1c"]').innerText(), '🎁\nBaú da Semana 1\n+50 XP liberado\nResgatar +50 XP');
  // o baú não entra sozinho no XP
  let st = await stateOf(page); assert.equal(st.xp, 1000); assert.deepEqual(st.chests, {});
  await jsClick(claim); await page.waitForTimeout(150);
  st = await stateOf(page);
  assert.equal(st.xp, 1050, 'baú resgatado soma +50 XP'); assert.match(st.chests.w1, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(await page.locator('#xpText').innerText(), '1.050 XP');
  assert.equal(await page.locator('#trail [data-claim-chest]').count(), 0, 'baú some depois de resgatado');
  assert.equal(await page.locator('#trail .trail-node[data-node="w1c"]').getAttribute('class'), 'trail-node is-claimed is-chest');
  text = await page.locator('#progressContent').innerText();
  assert.match(text, /Nível 11 · 1\.050 XP/); assert.match(text, /Resgatado · \+50 XP/);
  assert.match(await page.locator('#trailNext').innerText(), /Faltam 5 treinos para o Baú da Semana 2/);
  assert.match(await page.locator('#cheer').innerText(), /Baú da Semana 1 resgatado: \+50 XP!/);
  // persistência após recarregar
  await page.locator('#progressClose').click();
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(300);
  assert.equal(await page.locator('#xpText').innerText(), '1.050 XP'); assert.equal(await page.locator('#streakText').innerText(), '🔥 5');
  await page.locator('#xpChip').click(); await page.waitForTimeout(100);
  assert.equal(await page.locator('#trail .trail-node[data-node="w1c"]').getAttribute('class'), 'trail-node is-claimed is-chest');
  assert.equal(await page.locator('#trail [data-claim-chest]').count(), 0);
  assert.match(await page.locator('#progressContent').innerText(), /Nível 11 · 1\.050 XP/);
  assert.deepEqual(errors, []);
  await finish(ctx);
});

await test('treino concluído: quinto treino libera o Baú da Semana 1 e o resgate fica no progresso', async () => {
  const seed = buildSeedState({ engine, ...CFG_M, programStart: '2026-12-02', completedDates: ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07'], loadKg: 20 });
  const ctx = await openApp({ time: T(2026, 12, 9), seed });
  const { page, errors } = ctx;
  await page.locator('#dayDetails [data-action="start-session"]').click(); await page.waitForTimeout(350);
  await completeSession(page, { load: '20', reps: '8' });
  assert.equal(await page.locator('#sessionDone').isVisible(), true);
  const doneText = await page.locator('#sessionDone').innerText();
  assert.match(doneText, /Baú da Semana 1 liberado: resgate \+50 XP em “Ver progresso”/);
  let st = await stateOf(page);
  assert.equal(st.xp, 1000); assert.deepEqual(st.chests, {}, 'baú ainda não foi resgatado');
  await jsClick(page.locator('#doneProgress')); await page.waitForTimeout(100);
  assert.equal(await page.locator('#progressDialog').evaluate(el => el.open), true);
  assert.match(await page.locator('#trailNext').innerText(), /Baú da Semana 1 liberado: resgate \+50 XP!/);
  await jsClick(page.locator('#trail [data-claim-chest="w1"]')); await page.waitForTimeout(150);
  st = await stateOf(page); assert.equal(st.xp, 1050); assert.ok(st.chests.w1);
  assert.match(await page.locator('#progressContent').innerText(), /Nível 11 · 1\.050 XP/);
  assert.deepEqual(errors, []);
  await finish(ctx);
});

// 7 — IMC, biblioteca e gamificação
await test('IMC, biblioteca 743 sem 3D e gamificação com mascote apenas no modal', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9) });
  const { page } = ctx;
  // IMC
  await page.locator('#openIMC').click(); await page.waitForTimeout(80);
  await page.locator('#imcKg').fill('75,5'); await page.locator('#imcHeight').fill('175'); await page.locator('#imcForm button[type=submit]').click(); await page.waitForTimeout(80);
  assert.equal(await page.locator('#imcValue').innerText(), '24,65'); assert.equal(await page.locator('#imcCategory').innerText(), 'Faixa adequada');
  assert.match(await page.locator('#imcHistory').innerText(), /75,5 kg/); assert.equal(await page.locator('a[href="https://abeso.org.br/calculadora-imc/"]').count(), 1);
  await page.locator('#imcKg').fill('abc'); await page.locator('#imcHeight').fill('1,75'); await page.locator('#imcForm button[type=submit]').click();
  assert.match(await page.locator('#imcError').innerText(), /Informe peso e altura válidos/);
  assert.equal((await stateOf(page)).imc.length, 1);
  await page.locator('#imcClose').click();
  // Biblioteca
  await page.locator('#openlib').click(); await page.waitForTimeout(150);
  assert.equal(await page.locator('#lib').evaluate(el => el.open), true);
  assert.equal(await page.locator('#libMeta').innerText(), '743 exercícios · 743 com GIF');
  assert.equal(await page.locator('#total').innerText(), '743 de 743');
  assert.equal(await page.locator('#pageLib').innerText(), '1 / 38');
  assert.equal(await page.locator('#lib canvas').count(), 0, 'biblioteca não pode ter visualizador 3D');
  assert.equal(await page.locator('#filters > select').count(), 2, 'só dois filtros primários ficam visíveis');
  assert.equal(await page.locator('#advancedFilters').evaluate(el => el.open), false, 'filtros avançados começam recolhidos');
  await page.locator('#advancedFilters summary').click();
  assert.equal(await page.locator('#advancedFilters').evaluate(el => el.open), true, 'Mais filtros abre os filtros avançados');
  await page.locator('#advancedFilters summary').click();
  await page.locator('#query').fill('Rosca com halteres');
  const idx = await page.evaluate(() => [...document.querySelectorAll('#listLib details')].findIndex(d => d.querySelector('summary')?.firstChild?.textContent === 'Rosca com halteres'));
  assert.ok(idx >= 0); const card = page.locator('#listLib details').nth(idx);
  await card.locator('summary').click(); await card.locator('.gifpic').waitFor();
  await page.waitForFunction(() => { const img = document.querySelector('#listLib .gifpic'); return img && img.complete && img.naturalWidth === 352; });
  const approvedCardText = await card.textContent();
  assert.doesNotMatch(approvedCardText, /EXECUÇÃO 2D|Demonstração 2D|Animação 2D|revisão técnica pendente|Tradução automática|revisão profissional pendente/i);
  // GIF da internet (180x180) sem legendas de demonstração/revisão
  await page.locator('#query').fill('Abdominal parcial');
  await page.locator('#listLib details summary').first().click();
  await page.waitForFunction(() => { const img = document.querySelector('#listLib .gifpic'); return img && img.complete && img.naturalWidth === 180 && img.naturalHeight === 180; });
  const internetCardText = await page.locator('#listLib details').first().textContent();
  assert.doesNotMatch(internetCardText, /Demonstração 2D|Animação 2D|revisão técnica pendente|Tradução automática|revisão profissional pendente|Imagem repetida|Conferir medidas e instruções/i);
  assert.doesNotMatch(await page.locator('#filters').innerText(), /Imagem repetida|Conferir medidas e instruções/i);
  // Kettlebells: os 3 GIFs 2D (ExerciseGIF animado 480×480 e PasteLift em 2 quadros 352×352); nenhum vídeo 3D do brickgym
  for (const [kbName, kbSize] of [['Giro ao redor da cabeça com peso russo', 480], ['Giro e extensão com peso russo', 352], ['Tríceps acima da cabeça com peso russo', 352]]) {
    await page.locator('#query').fill(kbName);
    const kbIdx = await page.evaluate(n => [...document.querySelectorAll('#listLib details')].findIndex(d => d.querySelector('summary')?.firstChild?.textContent === n), kbName);
    assert.ok(kbIdx >= 0, `biblioteca contém ${kbName}`);
    const kbCard = page.locator('#listLib details').nth(kbIdx);
    await kbCard.locator('summary').click(); await kbCard.locator('.gifpic').waitFor();
    await page.waitForFunction(({ idx, size }) => { const img = document.querySelectorAll('#listLib details')[idx]?.querySelector('.gifpic'); return img && img.complete && img.naturalWidth === size && img.naturalHeight === size && /^data:image\/gif;base64,/.test(img.src); }, { idx: kbIdx, size: kbSize }, { timeout: 5000 });
    assert.equal(await kbCard.locator('.gifpic').getAttribute('alt'), kbName);
    assert.doesNotMatch(await kbCard.innerText(), /brickgym|vídeo 3D|3D/i, `${kbName} não pode exibir mídia 3D`);
  }
  await page.locator('#resetLib').click(); assert.equal(await page.locator('#total').innerText(), '743 de 743');
  await page.locator('#filters select[aria-label="Músculo"]').selectOption('Bíceps');
  const nBiceps = Number((await page.locator('#total').innerText()).split(' ')[0]); assert.ok(nBiceps > 0 && nBiceps < 743);
  await page.locator('#resetLib').click(); await page.locator('#nextLib').click(); assert.equal(await page.locator('#pageLib').innerText(), '2 / 38');
  await page.locator('#query').fill('zzzznaoexiste'); assert.equal(await page.locator('#total').innerText(), '0 de 743'); assert.equal(await page.locator('#pageLib').innerText(), '0 / 0');
  await page.locator('#exitlib').click();
  // Gamificação
  assert.equal(await page.locator('#homeView img').count(), 0);
  await page.locator('#xpChip').click(); await page.waitForTimeout(100);
  assert.equal(await page.locator('#progressDialog').evaluate(el => el.open), true);
  assert.equal(await page.locator('#progressMascot').isVisible(), true);
  assert.match(await page.locator('#progressContent').innerText(), /Mascotes aparecem somente nesta área de gamificação/);
  assert.match(await page.locator('#progressContent').innerText(), /Nível 1 · 0 XP/);
  assert.match(await page.locator('#progressContent').innerText(), /ESTRADA DE CONQUISTAS/);
  assert.equal(await page.locator('#trailTitle').innerText(), 'Semana 1 de 4 · Primeiro passo');
  assert.equal(await page.locator('#trailProgressChip').innerText(), '0 de 20 treinos');
  assert.match(await page.locator('#trailNext').innerText(), /Faltam 5 treinos para o Baú da Semana 1/);
  assert.equal(await page.locator('#trail .trail-week').count(), 4, 'quatro semanas na estrada');
  assert.equal(await page.locator('#trail .trail-week.is-current').getAttribute('data-week'), 'w1');
  assert.equal(await page.locator('#trail .trail-node').count(), 12, '12 nós (2 marcos + 1 baú por semana)');
  assert.equal(await page.locator('#trail .trail-node.is-current').count(), 1);
  assert.equal(await page.locator('#trail .trail-node.is-current').getAttribute('data-node'), 'w1n1');
  assert.equal(await page.locator('#trail [data-claim-chest]').count(), 0, 'nenhum baú liberado com 0 treinos');
  assert.equal(await page.locator('#progressContent .badge-grid, #progressContent .achievement').count(), 0, 'grade estática antiga substituída pela estrada');
  assert.match(await page.locator('#progressContent .streak-line').innerText(), /Ofensiva: 0/);
  assert.equal(await page.locator('#streakText').isHidden(), true, 'sem ofensiva o chip do cabeçalho não mostra chama');
  await page.locator('#progressClose').click();
  // fecha e recarrega para conferir persistência do IMC
  await page.locator('#imc').evaluate(el => el.close());
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(250);
  await page.locator('#openIMC').click(); await page.waitForTimeout(80);
  assert.match(await page.locator('#imcHistory').innerText(), /75,5 kg/); assert.equal(await page.locator('#imcValue').innerText(), '24,65');
  await finish(ctx);
});

// 8 — Anatomia: câmera, gestos, seleção e todas as regiões
await test('anatomia 3D: zoom amplo, roda, botões, pan, pinça, rotação, reset, seleção/isolamento e regiões musculares', async () => {
  const ctx = await openApp({}); const { page } = ctx;
  assert.equal(await page.locator('#homeView img').count(), 0);
  await page.locator('#openAnatomy').click(); await page.waitForTimeout(900);
  assert.equal(await page.locator('#muscle3Ddialog').evaluate(el => el.open), true);
  const st = () => page.evaluate(() => window.KrateusAnatomy.bigState());
  let s = await st();
  assert.equal(s.zoom, 1); assert.equal(await page.locator('#zoomLevel').innerText(), '1,0×');
  const canvas = page.locator('#muscle3Dlarge');
  const centerNow = async () => { await canvas.scrollIntoViewIfNeeded(); const b = await canvas.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  let [cx, cy] = await centerNow();
  // roda (zoom amplo)
  await page.mouse.move(cx, cy); await page.mouse.wheel(0, -700); await page.waitForTimeout(120);
  s = await st(); assert.ok(s.zoom > 1.8 && s.zoom < 3.5, `roda: zoom=${s.zoom}`);
  assert.notEqual(await page.locator('#zoomLevel').innerText(), '1,0×');
  // botões +/−
  const zAfterWheel = s.zoom;
  await page.locator('#zoomIn').click(); await page.waitForTimeout(80); const zIn = (await st()).zoom; assert.ok(zIn > zAfterWheel);
  await page.locator('#zoomOut').click(); await page.waitForTimeout(80); const zOut = (await st()).zoom; assert.ok(zOut < zIn);
  // limites máx/mín (mouse precisa estar sobre o canvas após clicar nos botões)
  [cx, cy] = await centerNow(); await page.mouse.move(cx, cy);
  for (let i = 0; i < 18; i++) { await page.mouse.wheel(0, -800); }
  await page.waitForTimeout(120); assert.equal((await st()).zoom, 5);
  for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, 800); }
  await page.waitForTimeout(120); assert.equal((await st()).zoom, 0.8);
  // reset real
  await page.locator('#zoomReset').click(); await page.waitForTimeout(80);
  s = await st(); assert.deepEqual([s.zoom, s.panX, s.panY, s.angle, s.pitch], [1, 0, 0, 0, 0]);
  assert.equal(await page.locator('#zoomLevel').innerText(), '1,0×');
  // rotação por arraste (não seleciona durante o arraste)
  [cx, cy] = await centerNow();
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 180, cy + 40, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(100);
  s = await st(); assert.ok(s.angle > 1.5); assert.ok(Math.abs(s.pitch) > 0.05 && Math.abs(s.pitch) <= 1.15 + 1e-6); assert.equal(s.selected, -1);
  await page.locator('#zoomReset').click(); await page.waitForTimeout(80); s = await st(); assert.ok(Math.abs(s.angle) < 1e-9 && Math.abs(s.pitch) < 1e-9);
  // zoom + pan (Shift + arraste) e limites
  [cx, cy] = await centerNow(); await page.mouse.move(cx, cy); await page.mouse.wheel(0, -700); await page.waitForTimeout(100);
  await page.keyboard.down('Shift'); await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 90, cy + 60, { steps: 5 }); await page.mouse.up(); await page.keyboard.up('Shift');
  await page.waitForTimeout(100); s = await st(); assert.ok(s.panX > 0.3 && s.panY < -0.2, `pan X=${s.panX} Y=${s.panY}`);
  // limites de pan com zoom ~1.8
  await page.keyboard.down('Shift'); await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx - 3000, cy - 3000, { steps: 6 }); await page.mouse.up(); await page.keyboard.up('Shift'); await page.waitForTimeout(80);
  s = await st(); const maxX = (s.zoom - 1) * 1.85 + 0.25, maxY = (s.zoom - 1) * 3.5 + 0.25;
  assert.ok(s.panX >= -maxX - 1e-6 && s.panX <= maxX + 1e-6); assert.ok(s.panY >= -maxY - 1e-6 && s.panY <= maxY + 1e-6);
  // reset + pinça (dois dedos) com afastamento e arraste do ponto médio
  await page.locator('#zoomReset').click(); await page.waitForTimeout(80);
  await page.evaluate(() => {
    const c = document.getElementById('muscle3Dlarge'), r = c.getBoundingClientRect();
    const ev = (type, id, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: r.left + x, clientY: r.top + y, bubbles: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
    ev('pointerdown', 31, 170, 260); ev('pointerdown', 32, 340, 260);
    ev('pointermove', 31, 135, 260); ev('pointermove', 32, 375, 260); // pinch out 170 -> 240 px (~1.41x)
    ev('pointermove', 31, 170, 290); ev('pointermove', 32, 410, 290); // midpoint desloca (25,30)
    ev('pointerup', 31, 170, 290); ev('pointerup', 32, 410, 290);
  });
  await page.waitForTimeout(120); s = await st();
  assert.ok(s.zoom > 1.25, `pinça deve aumentar zoom (obtido ${s.zoom})`); assert.ok(s.panX !== 0 && s.panY !== 0, 'pinça com dois dedos também desloca');
  // reset; vistas laterais/traseira
  await page.locator('#zoomReset').click(); await page.waitForTimeout(80);
  await page.locator('#muscle3Dright').click(); assert.ok(Math.abs((await st()).angle - Math.PI / 2) < 1e-6);
  await page.locator('#muscle3Dback').click(); assert.ok(Math.abs((await st()).angle - Math.PI) < 1e-6);
  await page.locator('#muscle3Dleft').click(); assert.ok(Math.abs((await st()).angle + Math.PI / 2) < 1e-6);
  await page.locator('#muscle3Dfront').click(); assert.equal((await st()).angle, 0);
  // toque simples em um músculo deve selecionar e permitir isolar/limpar
  let pickedName = null;
  await canvas.scrollIntoViewIfNeeded(); const tbox = await canvas.boundingBox();
  outerPick: for (const dxf of [-0.05, 0.05, -0.08, 0.08]) {
    for (const fy of [0.35, 0.38, 0.58, 0.60, 0.33]) {
      await page.mouse.click(tbox.x + tbox.width * (0.5 + dxf), tbox.y + tbox.height * fy); await page.waitForTimeout(100);
      if (await page.locator('#isolateMuscle').isVisible()) { pickedName = await page.locator('#musclePickedName').innerText(); break outerPick; }
    }
  }
  assert.ok(pickedName && pickedName.length > 2, 'toque simples deve identificar um músculo e exibir Isolar');
  assert.equal(await page.locator('#isolateMuscle').isVisible(), true);
  await page.locator('#isolateMuscle').click(); await page.waitForTimeout(60);
  assert.equal(await page.locator('#isolateMuscle').getAttribute('aria-pressed'), 'true'); assert.equal(await page.locator('#isolateMuscle').innerText(), 'Mostrar todos');
  await page.locator('#clearMuscle').click(); await page.waitForTimeout(60);
  assert.equal(await page.locator('#isolateMuscle').isHidden(), true);
  // transparência
  await page.locator('#bodyOpacity').fill('25'); await page.waitForTimeout(80); assert.ok(Math.abs((await st()).bodyAlpha - 0.25) < 0.01);
  await page.locator('#focus3D').click(); await page.waitForTimeout(60); assert.equal(await page.locator('#focus3D').getAttribute('aria-pressed'), 'false');
  await page.locator('#focus3D').click();
  // Boneco 3D estático: principal vermelho, secundário laranja, sem pulso automático
  await page.locator('#muscle3Dclose').click(); await page.waitForTimeout(30);
  await page.evaluate(() => window.KrateusAnatomy.open({ name: 'Círculos com os braços', primary: ['Ombros'], secondary: ['Trapézio'] }, 'male'));
  await page.waitForFunction(() => document.querySelector('#muscle3Dlarge')?.dataset.status === 'ready');
  await page.waitForTimeout(150);
  const legendColors = await page.evaluate(() => [...document.querySelectorAll('#muscle3Dlegend span')].map(s => ({ text: s.textContent, color: getComputedStyle(s.querySelector('i')).backgroundColor })));
  assert.ok(legendColors.some(x => /Principal/.test(x.text) && x.color === 'rgb(255, 56, 77)'), 'principal deve ser vermelho: ' + JSON.stringify(legendColors));
  assert.ok(legendColors.some(x => /Secundário/.test(x.text) && x.color === 'rgb(255, 172, 69)'), 'secundário deve ser laranja: ' + JSON.stringify(legendColors));
  const staticShot1 = await canvas.screenshot(); await page.waitForTimeout(450); const staticShot2 = await canvas.screenshot();
  assert.ok(staticShot1.equals(staticShot2), 'canvas 3D deve permanecer estático (sem pulso/rotação automática)');
  // todas as regiões musculares: abre a anatomia com exercícios representativos de cada grupo e confere o estado/realidade
  const reps = await page.evaluate(() => {
    const eng = window.KrateusApp.engine; const groups = ['Peito','Costas','Ombros','Bíceps','Tríceps','Abdômen','Quadríceps','Posteriores','Glúteos','Panturrilhas'];
    return groups.map(g => { const a = eng.records.find(r => r.strength && r.groups.includes(g)); return { group: g, name: a.name, primary: a.primary, secondary: a.secondary }; });
  });
  for (const rep of reps) {
    await page.locator('#muscle3Dclose').click(); await page.waitForTimeout(30);
    await page.evaluate(r => window.KrateusAnatomy.open(r, 'female'), rep);
    await page.waitForTimeout(80);
    const cur = await st();
    assert.deepEqual(cur.primary, rep.primary, `região ${rep.group}`);
    assert.equal(cur.profile, 'female'); assert.equal(await page.locator('#muscle3Dunavailable').isHidden(), true);
    assert.ok((await page.locator('#muscle3Dcanvas'.replace('canvas','large')).getAttribute('data-status')) === 'ready' || (await page.locator('#muscle3Dlarge').getAttribute('data-status')) === null);
  }
  await page.locator('#muscle3Dclose').click();
  await finish(ctx);
});

// 9 — Migração legada
await test('migração v15/v20: backup integral, marks, IMC, XP, preferências e nenhuma falta retroativa', async () => {
  const rawSeed = { model: 'female', n: 0, log: [{ name: 'Rosca com halteres', unit: 'kg por halter', j: 0, s: 1, k: 10, r: 12, d: '09/12/2026' }], marks: { '2026-12-09': true }, imc: [{ kg: 70, height: 1.65, age: 'adult', bmi: 25.711, date: '2026-12-09T12:00:00.000Z' }], sound: false };
  const ctx = await openApp({ time: T(2026, 12, 25), rawSeed });
  const { page } = ctx;
  assert.equal(await page.locator('dialog[open]').count(), 0, 'sem boas-vindas');
  const st = await stateOf(page);
  assert.equal(st.anatomyModel, 'female'); assert.equal(st.trainingTemplate, 'female'); assert.equal(st.xp, 10); assert.equal(st.imc.length, 1);
  assert.equal(st.legacyMarks['2026-12-09'], true); assert.equal(st.sound, false);
  const backup = await page.evaluate(() => JSON.parse(localStorage.getItem('kfsetsV8:pre-v21')));
  assert.deepEqual(backup, rawSeed, 'estado legado preservado integralmente antes da migração');
  assert.equal(await page.locator('#xpText').innerText(), '10 XP');
  const days = await calendarMap(page);
  assert.match(days['2026-12-09'], /\bst-done\b/, 'registro legado aparece concluído');
  assert.equal(Object.values(days).filter(c => /\bst-missed\b/.test(c)).length, 0, 'sem faltas retroativas');
  assert.ok(!/\bst-missed\b/.test(days['2026-12-01'])); assert.ok(!/\bst-missed\b/.test(days['2026-12-24']));
  assert.equal(await page.locator('#dayDetails h2').innerText(), 'Glúteos e abdômen');
  assert.match(await page.locator('#dayDetails').innerText(), /Disponível para iniciar/);
  // migração preserva perfil/anatomia feminina e não cria seletor de anatomia
  assert.equal(await page.locator('#anatMale, #anatFemale, .anatomy-seg').count(), 0, 'seletor de anatomia removido');
  const st2 = await stateOf(page); assert.equal(st2.anatomyModel, 'female'); assert.equal(st2.trainingTemplate, 'female');
  assert.equal(st2.profile.gender, 'female'); assert.equal(st2.auth.signedIn, true); assert.equal(st2.auth.legacy, true);
  // IMC legado continua no histórico
  await page.locator('#openIMC').click(); await page.waitForTimeout(80);
  assert.match(await page.locator('#imcHistory').innerText(), /70 kg/); assert.match(await page.locator('#imcHistory').innerText(), /IMC 25,71/);
  await page.locator('#imcClose').click();
  // gamificação preserva registro legado
  await page.locator('#xpChip').click(); await page.waitForTimeout(80);
  assert.match(await page.locator('#progressContent').innerText(), /Registros anteriores preservados: 1 série/);
  await page.locator('#progressClose').click();
  await finish(ctx);
});

// 10 — Mobile
await test('mobile 390x844: home, execução, plano, biblioteca e IMC sem overflow e utilizáveis', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9), viewport: { width: 390, height: 844 } });
  const { page, errors } = ctx;
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(await overflow() <= 1, 'overflow no home');
  // compactação mobile e revelação progressiva
  assert.equal(await page.locator('#dayDetails [data-action="start-session"]').evaluate(el => getComputedStyle(el).color), 'rgb(255, 255, 255)', 'botão laranja com texto branco');
  assert.equal(await page.locator('#nextCard').evaluate(el => el.open), false, 'próximos treinos recolhidos no mobile');
  assert.equal(await page.locator('#calHelp').evaluate(el => el.open), false, 'regras do calendário recolhidas');
  assert.equal(await page.locator('#dayHelp').evaluate(el => el.open), false, 'ajuda semanal recolhida');
  const calCellH = await page.locator('#calendarGrid .cal-day').first().evaluate(el => el.getBoundingClientRect().height);
  assert.ok(calCellH <= 42, `célula do calendário compacta (${calCellH}px)`);
  const nav = await page.evaluate(() => {
    const dock = document.querySelector('#dock'); const dr = dock.getBoundingClientRect();
    const wrong = [];
    for (const btn of [...dock.querySelectorAll('button')].filter(b => b.offsetParent !== null)) {
      const br = btn.getBoundingClientRect(); const mid = br.left + br.width / 2;
      const ico = btn.querySelector('.dock-ico').getBoundingClientRect();
      const label = btn.querySelector('span').getBoundingClientRect();
      if (Math.abs(ico.left + ico.width / 2 - mid) > 1.5) wrong.push(`${btn.id}:ícone`);
      if (Math.abs(label.left + label.width / 2 - mid) > 1.5) wrong.push(`${btn.id}:rótulo`);
    }
    return { center: Math.abs(dr.left + dr.width / 2 - window.innerWidth / 2), wrong };
  });
  assert.ok(nav.center <= 1, 'barra de navegação centralizada no mobile');
  assert.deepEqual(nav.wrong, [], 'ícones e rótulos das abas centralizados');
  await page.locator('#nextCard > summary').click(); await page.waitForTimeout(60);
  assert.equal(await page.locator('#nextCard').evaluate(el => el.open), true, 'próximos treinos abrem ao tocar');
  assert.equal(await page.locator('#nextWorkouts .next-item').count(), 3);
  await page.locator('#nextCard > summary').click();
  // perfil e estrada no mobile
  await page.locator('#openProfile').click(); await page.waitForTimeout(120);
  assert.equal(await page.locator('#profileDialog').evaluate(el => el.open), true);
  assert.ok(await overflow() <= 1, 'overflow no perfil'); assert.ok(await page.locator('#profileDialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'perfil cabe na largura');
  assert.equal(await page.locator('#titleList .title-card').count(), 100);
  await page.locator('#profileClose').click();
  await page.locator('#xpChip').click(); await page.waitForTimeout(100);
  assert.ok(await overflow() <= 1, 'overflow na estrada de conquistas'); assert.ok(await page.locator('#progressDialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'estrada cabe na largura');
  await page.locator('#progressClose').click();
  await page.locator('#openPlan').click(); await page.waitForTimeout(80);
  assert.ok(await page.locator('#planDialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await page.locator('#planClose').click();
  await page.locator('#openlib').click(); await page.waitForTimeout(150);
  assert.ok(await overflow() <= 1, 'overflow na biblioteca'); await page.locator('#exitlib').click();
  await page.locator('#openIMC').click(); await page.waitForTimeout(80);
  assert.ok(await page.locator('#imc').evaluate(el => el.scrollWidth <= el.clientWidth + 1)); await page.locator('#imcClose').click();
  await page.locator('#dayDetails [data-action="start-session"]').click(); await page.waitForTimeout(500);
  assert.ok(await overflow() <= 1, 'overflow na execução');
  assert.equal(await page.locator('#dock').isHidden(), true, 'dock oculto durante execução');
  assert.ok(await page.locator('#nameEx').isVisible());
  await page.locator('#execSound').uncheck(); await submitSet(page, '20', '8'); assert.equal(await isRestOpen(page), true);
  await jsClick(page.locator('#restSkip')); await page.waitForTimeout(80);
  await page.locator('#execBack').click(); await page.waitForTimeout(200);
  assert.ok(await overflow() <= 1, 'overflow no retorno');
  assert.equal(await page.locator('#activeBanner').isVisible(), true);
  assert.deepEqual(errors, []);
  await finish(ctx);
});

// 10 — Hover de 1s mostra GIF na lista do dia
await test('calendário: hover de 1 segundo mostra preview com o GIF do exercício', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9) });
  const { page, errors } = ctx;
  const item = page.locator('#dayDetails .session-preview li[data-ex-id]').first();
  await item.waitFor();
  assert.equal(await page.locator('#exerciseHoverPreview').isHidden(), true);
  await item.hover();
  await page.clock.fastForward(700); await page.waitForTimeout(30);
  assert.equal(await page.locator('#exerciseHoverPreview').isHidden(), true, 'não pode aparecer antes de 1 s');
  await page.clock.fastForward(350); await page.waitForTimeout(30);
  assert.equal(await page.locator('#exerciseHoverPreview').isVisible(), true, 'deve aparecer após 1 s');
  assert.match(await page.locator('#exerciseHoverImg').getAttribute('src'), /^data:image\/gif;base64,/);
  assert.ok((await page.locator('#exerciseHoverName').innerText()).length > 0);
  await page.mouse.move(5, 5); await page.waitForTimeout(80);
  assert.equal(await page.locator('#exerciseHoverPreview').isHidden(), true);
  assert.deepEqual(errors, []);
  await finish(ctx);
});

// 11 — Cancelar treino em andamento
await test('treino: cancelar treino pede confirmação, marca como cancelado/falta e persiste', async () => {
  const ctx = await openApp({ time: T(2026, 12, 9) });
  const { page, errors } = ctx;
  await page.locator('#dayDetails [data-action="start-session"]').click(); await page.waitForTimeout(450);
  await submitSet(page, '20', '8'); await skipRestIfOpen(page);
  await page.locator('#execBack').click(); await page.waitForTimeout(200);
  assert.equal(await page.locator('#activeBanner').isVisible(), true);
  const cancelBtn = page.locator('#activeBanner [data-action="cancel-session"]');
  assert.equal(await cancelBtn.isVisible(), true, 'botão pequeno Cancelar treino ao lado de Continuar');
  await jsClick(cancelBtn); await page.waitForTimeout(80);
  assert.equal(await page.locator('#cancelSessionDialog').evaluate(el => el.open), true);
  await jsClick(page.locator('#cancelSessionKeep')); await page.waitForTimeout(60);
  assert.equal(await page.locator('#cancelSessionDialog').evaluate(el => el.open), false);
  let st = await stateOf(page);
  assert.equal(st.sessions[0].status, 'in_progress', 'manter treino não altera a sessão');
  assert.ok(st.activeSessionId);
  await jsClick(cancelBtn);
  await jsClick(page.locator('#cancelSessionConfirm')); await page.waitForTimeout(150);
  st = await stateOf(page);
  assert.equal(st.sessions[0].status, 'cancelled');
  assert.equal(st.activeSessionId, null);
  assert.equal(await page.locator('#activeBanner').isVisible(), false);
  const days = await calendarMap(page);
  assert.match(days['2026-12-09'], /\bst-missed\b/, 'cancelado conta como falta');
  assert.equal(await page.locator('#dayDetails .chip').first().innerText(), 'Falta');
  assert.match(await page.locator('#dayDetails').innerText(), /cancelado/i);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 }); await page.waitForTimeout(400);
  st = await stateOf(page);
  assert.equal(st.sessions[0].status, 'cancelled');
  assert.equal(st.activeSessionId, null);
  assert.deepEqual(errors, []);
  await finish(ctx);
});

// 12 — Ala do professor (papel atribuído pelo administrador)
await test('professor: painel do professor com papel definido pelo admin, alunos, treino com nome do professor, XP/emblemas, perfil público e login', async () => {
  const seed = buildSeedState({ engine, ...CFG_M, name: 'Carlos', surname: 'Mendes', role: 'teacher', login: 'professor.carlos', loginType: 'username', password: 'segredo1' });
  const ctx = await openApp({ time: T(2026, 12, 9), seed });
  const { page, errors } = ctx;
  let st = await stateOf(page);
  assert.equal(st.auth.account.role, 'teacher'); assert.equal(st.auth.onboarded, true);
  assert.equal(await page.locator('#navTeacher').isVisible(), true, 'professor tem aba Professor');
  assert.equal(await page.locator('#navAdmin').isHidden(), true, 'professor não tem aba Admin');
  await page.locator('#navTeacher').click(); await page.locator('#teacherView').waitFor({ state: 'visible' });
  assert.match(await page.locator('#teacherName').innerText(), /Carlos Mendes/);
  assert.match(await page.locator('#teacherStats').innerText(), /Professor Iniciante/);
  assert.equal(await page.locator('#navTeacher').isVisible(), true);
  for (const id of ['teacherOpenLib', 'teacherOpenAnatomy', 'teacherOpenIMC', 'teacherOpenHome']) assert.equal(await page.locator('#' + id).isVisible(), true, id);
  // adicionar aluno
  await page.locator('#studentName').fill('Ana Costa'); await page.locator('#studentLogin').fill('ana@email.com');
  await page.locator('#studentGender').selectOption('female'); await page.locator('#studentGoal').selectOption('glutes');
  await page.locator('#studentLevel').selectOption('intermediate'); await page.locator('#studentEquipment').selectOption('academy');
  await jsClick(page.locator('#teacherAddStudentForm button[type=submit]')); await page.waitForTimeout(100);
  st = await stateOf(page); assert.equal(st.teacherData.students.length, 1); assert.equal(st.teacherData.students[0].name, 'Ana Costa');
  assert.match(await page.locator('#teacherStudentsList').innerText(), /Ana Costa/);
  // montar treino do aluno
  await jsClick(page.locator('[data-action="build-student"]')); await page.waitForTimeout(80);
  assert.equal(await page.locator('#teacherStudentDialog').evaluate(el => el.open), true);
  await jsClick(page.locator('#teacherPlanForm button[type=submit]')); await page.waitForTimeout(150);
  st = await stateOf(page);
  const stu = st.teacherData.students[0];
  assert.equal(st.teacherData.classes, 1); assert.equal(st.teacherData.xp, 20);
  assert.equal(stu.plan.teacherName, 'Carlos Mendes');
  assert.match(stu.plan.title, /Treino do professor Carlos Mendes/);
  assert.match(await page.locator('#teacherStudentsList').innerText(), /Treino do professor Carlos Mendes/);
  assert.match(await page.locator('#teacherBadges').innerText(), /Primeira aula montada/);
  assert.match(await page.locator('#teacherStats').innerText(), /20 XP de professor/);
  // visão do aluno mostra a opção do treino do professor com o nome dele
  await jsClick(page.locator('[data-action="preview-student"]')); await page.waitForTimeout(80);
  const preview = await page.locator('#teacherStudentContent').innerText();
  assert.match(preview, /Treino do professor Carlos Mendes/);
  assert.match(preview, /Ana Costa/);
  assert.equal(await page.locator('input[name="studentPlanChoice"][value="teacher"]').isChecked(), true);
  await jsClick(page.locator('#teacherStudentClose')); await page.waitForTimeout(60);
  // progresso/rank aparece como professor
  await page.locator('#xpChip').click(); await page.waitForTimeout(100);
  assert.match(await page.locator('#progressContent').innerText(), /PROFESSOR/);
  assert.match(await page.locator('#progressContent').innerText(), /20 XP de professor/);
  assert.match(await page.locator('#xpText').innerText(), /PROFESSOR · 20 XP/);
  await page.locator('#progressClose').click();
  // logout: professor cadastrado aparece na tela inicial com nome e perfil clicável
  await page.locator('#logoutBtn').click(); await page.waitForTimeout(150);
  assert.equal(await page.locator('#authView').isVisible(), true);
  const teachersText = await page.locator('#authTeachers').innerText();
  assert.match(teachersText, /Carlos Mendes/); assert.match(teachersText, /Professor Iniciante/);
  await jsClick(page.locator('#authTeachers [data-teacher-id]')); await page.waitForTimeout(80);
  assert.equal(await page.locator('#teacherProfileDialog').evaluate(el => el.open), true);
  const profileText = await page.locator('#teacherProfileContent').innerText();
  assert.match(profileText, /Carlos Mendes/); assert.match(profileText, /PROFESSOR/); assert.match(profileText, /Primeira aula montada/);
  await jsClick(page.locator('#teacherProfileClose'));
  // login volta para o painel do professor
  await page.locator('#loginId').fill('professor.carlos'); await page.locator('#loginPass').fill('segredo1');
  await jsClick(page.locator('#loginForm button[type=submit]')); await page.waitForTimeout(350);
  await page.locator('#teacherView').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#teacherName').innerText(), 'Carlos Mendes');
  assert.deepEqual(errors, []);
  await finish(ctx);
});

await test('entrada: tela de carregamento, marca KRATEUS FIT sem Crateús Academia, hero forte e CTA de cadastro', async () => {
  const ctx = await openApp({ fresh: true });
  const { page, errors } = ctx;
  const html = await page.content();
  assert.ok(!/Crate[uú]s Academia|KRATEUS ACADEMIA/i.test(html), 'nenhuma menção a Crateús Academia/KRATEUS ACADEMIA no HTML');
  const metaText = await page.evaluate(() => [...document.querySelectorAll('meta')].map(m => m.content || '').join(' '));
  assert.ok(!/grátis|gratis|personal/i.test(metaText), 'metatags sem "grátis" ou "personal"');
  assert.equal(await page.locator('#splash').count(), 1, 'tela de carregamento presente');
  assert.match(await page.locator('#splash').getAttribute('aria-label'), /Carregando KRATEUS FIT/);
  assert.ok(!/grátis|gratis|personal/i.test(await page.locator('#splash').textContent()), 'splash sem "grátis" ou "personal"');
  await page.locator('#splash').waitFor({ state: 'hidden', timeout: 6000 });
  assert.equal(await page.locator('#authView').isVisible(), true, 'entrada visível após carregamento');
  assert.equal(await page.locator('#heroStartBtn').isVisible(), true, 'CTA principal visível');
  const authText = await page.locator('#authView').innerText();
  assert.match(authText, /KRATEUS\s+FIT/i);
  assert.ok(!/grátis|gratis|personal/i.test(authText), 'entrada sem "personal" ou "grátis"');
  const heroText = await page.locator('.gate-hero').innerText();
  assert.match(heroText, /KRATEUS\s+FIT/i);
  assert.match(heroText, /COMEÇAR AGORA/);
  assert.ok(!/PERSONAL TRAINING|grátis|gratis|SEU TREINO|EVOLUÇÃO|743 exercícios|Professor\(a\)|Anatomia 3D|treinos por semana|desculpas/i.test(heroText), 'hero sem textos, números ou badges removidos');
  // logo KRATEUS FIT: palavras separadas, gradiente metálico e reflexo de luz animado
  const logoInfo = await page.evaluate(() => {
    const wrap = document.querySelector('.gate-logo');
    const k = wrap.querySelector('.logo-krateus'), f = wrap.querySelector('.logo-fit');
    const ck = getComputedStyle(k), cf = getComputedStyle(f), cw = getComputedStyle(wrap);
    return { kAnim: ck.animationName, fAnim: cf.animationName, kBg: ck.backgroundImage, fBg: cf.backgroundImage, gap: cw.columnGap, font: cw.fontFamily, clip: ck.backgroundClip || ck.webkitBackgroundClip, fill: ck.webkitTextFillColor, padTop: ck.paddingTop, padBottom: ck.paddingBottom, padSide: ck.paddingLeft, lineH: cw.lineHeight, fontSize: cw.fontSize };
  });
  assert.equal(logoInfo.kAnim, 'logo-sheen', 'reflexo animado no KRATEUS');
  assert.equal(logoInfo.fAnim, 'logo-sheen', 'reflexo animado no FIT');
  assert.match(logoInfo.kBg, /linear-gradient/, 'KRATEUS metálico');
  assert.match(logoInfo.fBg, /linear-gradient/, 'FIT laranja/dourado');
  const logoGap = parseFloat(logoInfo.gap);
  assert.ok(logoGap >= 6 && logoGap <= 9, `KRATEUS e FIT separados sem exagero (gap ${logoGap}px)`);
  assert.match(logoInfo.font, /Impact/i);
  assert.equal(logoInfo.clip, 'text');
  // padding no span com background-clip:text evita corte das letras itálicas (base/topo/laterais)
  assert.ok(parseFloat(logoInfo.padTop) > 0 && parseFloat(logoInfo.padBottom) > 0 && parseFloat(logoInfo.padSide) > 0, 'padding protege o glifo do corte');
  assert.ok(parseFloat(logoInfo.lineH) >= parseFloat(logoInfo.fontSize) * 0.99, 'line-height 1 ou maior no logo');
  assert.equal(await page.locator('#splash .logo-krateus').count(), 1, 'logo do splash no mesmo estilo');
  assert.equal(await page.locator('#splash .logo-fit').count(), 1);
  assert.ok(!/Crate[uú]s Academia|KRATEUS ACADEMIA/i.test(authText), 'entrada sem marca antiga');
  // artes da atleta foram movidas para o Crateús Academia; entrada usa luz/energia em CSS
  assert.ok(!/hero-entry|gate-woman/i.test(html), 'nenhuma arte da atleta no KRATEUS FIT');
  assert.equal(await page.locator('.gate-woman').count(), 0);
  assert.equal(await page.locator('#authView img').count(), 0, 'entrada sem imagens de atleta');
  const fx = await page.evaluate(() => {
    const el = document.querySelector('.gate-fx');
    if (!el) return null;
    const beams = [...el.querySelectorAll('i')].map(i => getComputedStyle(i).animationName);
    return { grid: getComputedStyle(el, '::before').animationName, beams, bg: getComputedStyle(el).backgroundImage };
  });
  assert.ok(fx, 'camada de luz/energia presente');
  assert.equal(fx.grid, 'gate-grid-move', 'grade em perspectiva animada');
  assert.deepEqual(fx.beams, ['gate-beam-a', 'gate-beam-b', 'gate-orb'], 'feixes de luz animados');
  assert.match(fx.bg, /radial-gradient/, 'fundo com brilho radial');
  // CTA leva para criar conta quando ainda não há conta local
  await page.locator('#heroStartBtn').click(); await page.waitForTimeout(180);
  assert.equal(await page.locator('#signupForm').isVisible(), true, 'CTA abre o cadastro');
  assert.equal(await page.locator('#loginForm').isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'signupName', 'CTA foca o primeiro campo do cadastro');
  assert.deepEqual(errors, []);
  await finish(ctx);

  const mctx = await openApp({ fresh: true, viewport: { width: 390, height: 844 } });
  const mp = mctx.page;
  await mp.locator('#splash').waitFor({ state: 'hidden', timeout: 6000 });
  assert.equal(await mp.locator('.gate-hero').isVisible(), true, 'hero visível no mobile');
  assert.equal(await mp.locator('#heroStartBtn').isVisible(), true, 'CTA visível no mobile');
  assert.ok(await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 1, 'entrada mobile sem overflow horizontal');
  assert.deepEqual(mctx.errors, []);
  await finish(mctx);
});

await browser.close();
const report = { ranAt: new Date().toISOString(), appUrl: APP_URL, results, passed: results.filter(r => r.ok).length, failed: results.filter(r => !r.ok).length };
fs.writeFileSync(path.join(root, 'reports/e2e-v21.json'), JSON.stringify(report, null, 2));
console.log(`\nE2E v21: ${report.passed} passaram, ${report.failed} falharam`);
process.exit(report.failed ? 1 : 0);
