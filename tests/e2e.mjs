// Testes E2E no Chrome real (Playwright Core) contra o HTML offline v15.1.
// Cobre abertura offline, WebGL, calendário, treino, IMC, biblioteca, descanso, persistência e mobile.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appUrl = pathToFileURL(path.join(root, 'dist/KRATEUS-FIT-v15.1.html')).href;
const shotsDir = path.join(root, 'reports/shots');
fs.mkdirSync(shotsDir, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const T = (h, m = 0) => new Date(2026, 11, 25, h, m, 0);

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});

const results = [];
const activeContexts = new Set();
async function test(name, fn) {
  const started = Date.now();
  const problems = [];
  try {
    await fn(problems);
    results.push({ name, ok: true, durationMs: Date.now() - started });
    console.log(`PASS ${name} (${Date.now() - started} ms)`);
  } catch (error) {
    results.push({ name, ok: false, error: error.stack || String(error), durationMs: Date.now() - started });
    console.log(`FAIL ${name}: ${error.message}`);
  } finally {
    for (const context of [...activeContexts]) {
      activeContexts.delete(context);
      await context.close().catch(() => {});
    }
  }
}

async function openPage({ time, seed, viewport = { width: 1280, height: 900 }, offline = false, profile = 'Masculino' } = {}) {
  const context = await browser.newContext({ viewport, locale: 'pt-BR' });
  activeContexts.add(context);
  const page = await context.newPage();
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
  page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
  if (time) await page.clock.install({ time });
  if (offline) await context.setOffline(true);
  if (seed) {
    await page.addInitScript(state => localStorage.setItem('kfsetsV8', JSON.stringify(state)), seed);
  }
  await page.goto(appUrl, { waitUntil: 'load' });
  if (seed) await page.waitForTimeout(350);
  const chooseOpen = await page.evaluate(() => document.getElementById('choose')?.open === true).catch(() => false);
  if (chooseOpen) {
    await page.getByRole('button', { name: profile, exact: true }).click();
    await page.waitForTimeout(200);
  }
  return { context, page, errors };
}

async function finish({ context, page, errors, problems }) {
  if (errors.length) problems.push(...errors);
  activeContexts.delete(context);
  await context.close();
  assert.deepEqual(errors, [], `Erros de console/página: ${errors.join(' | ')}`);
}

async function readState(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('kfsetsV8') || 'null'));
}

async function calendarDays(page) {
  return page.evaluate(() => [...document.querySelectorAll('#grid button')].map(b => ({
    day: Number(b.firstChild.textContent),
    cls: b.className,
    title: b.title,
  })));
}

const findDay = (days, n) => days.find(d => d.day === n);
async function waitUntil(check, timeoutMs = 3000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > deadline) throw new Error('waitUntil: condição não satisfeita no prazo');
    await new Promise(resolve => setTimeout(resolve, 40));
  }
}

// 1. Abertura offline + desktop + WebGL + 3D
await test('smoke: offline desktop, console limpo, recursos locais, WebGL/3D', async (problems) => {
  const ctx = await openPage({ offline: true });
  const { page, context, errors } = ctx;
  assert.match(await page.title(), /Versão 15\.1/);
  const text = await page.locator('body').innerText();
  assert.match(text, /KRATEUS FIT/);
  assert.match(text, /0 XP/);
  assert.equal(await page.locator('#choose').evaluate(el => el.open), false);
  const resources = await page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name).filter(n => /^https?:/i.test(n)));
  assert.deepEqual(resources, [], 'HTML deve ser offline, sem recursos HTTP');
  await page.waitForTimeout(2300);
  const gl = await page.evaluate(() => {
    const c = document.getElementById('muscle3Dmini');
    const g = c.getContext('webgl');
    return {
      hasGl: !!g,
      lost: g ? g.isContextLost() : true,
      version: g ? g.getParameter(g.VERSION) : null,
      miniErrorHidden: document.getElementById('muscle3DminiError').hidden,
      unavailableHidden: document.getElementById('muscle3Dunavailable').hidden,
    };
  });
  assert.equal(gl.hasGl, true, 'WebGL deve estar disponível no Chrome de teste');
  assert.equal(gl.lost, false);
  assert.ok(gl.version);
  assert.equal(gl.miniErrorHidden, true);
  assert.equal(gl.unavailableHidden, true);
  await page.screenshot({ path: path.join(shotsDir, 'desktop-home.png'), fullPage: true });
  await page.locator('#muscle3Dopen').click();
  await page.waitForTimeout(1200);
  assert.equal(await page.locator('#muscle3Ddialog').evaluate(el => el.open), true);
  assert.equal(await page.locator('#muscle3Dunavailable').evaluate(el => el.hidden), true);
  await page.locator('#zoomIn').click();
  await page.locator('#muscle3Dback').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(shotsDir, 'desktop-3d-dialog.png') });
  await page.locator('#muscle3Dclose').click();
  if (errors.length) problems.push(...errors);
  await finish(ctx);
});

// 2. Calendário: estado novo não pode marcar faltas antes do início
await test('calendário: sem faltas antes do início; marcar hoje inicia o plano', async () => {
  const ctx = await openPage({ time: T(12) });
  const { page } = ctx;
  await page.locator('#openCal').click();
  assert.equal(await page.locator('#calendar').evaluate(el => el.open), true);
  assert.match(await page.locator('#month').innerText(), /^Dezembro de 2026$/i);
  let days = await calendarDays(page);
  assert.equal(days.filter(d => /\babsent\b/.test(d.cls)).length, 0, 'Estado novo não deve ter faltas');
  assert.match(findDay(days, 1).cls, /\boffday\b/, 'Dia 1 (terça) é descanso');
  assert.match(findDay(days, 2).cls, /\bscheduled\b/, 'Dia 2 previsto deve ser azul, não falta');
  assert.match(findDay(days, 25).cls, /\bscheduled\b/, 'Hoje ainda não iniciado deve ser previsto');
  await page.locator('#toggleDay').click();
  days = await calendarDays(page);
  assert.match(findDay(days, 25).cls, /\bmarked\b/, 'Hoje deve ficar concluído');
  assert.match(findDay(days, 11).cls, /\bscheduled\b/, 'Dia anterior ao início não pode ser falta');
  assert.equal(days.filter(d => /\babsent\b/.test(d.cls)).length, 0);
  const state = await readState(page);
  assert.equal(state.startedOn, '2026-12-25');
  assert.equal(state.marks['2026-12-25'], true);
  assert.equal(state.schema, 9);
  await finish(ctx);
});

// 3. Calendário: estado legado (sem startedOn) infere o início pelo primeiro dia concluído
await test('calendário: migração legada infere início e só marca faltas depois dele', async () => {
  const ctx = await openPage({
    time: T(12),
    seed: { model: 'male', day: '2026-12-25', n: 0, log: [], marks: { '2026-12-09': true }, pattern: {}, lock: {} },
  });
  const { page } = ctx;
  await page.locator('#openCal').click();
  const days = await calendarDays(page);
  assert.match(findDay(days, 9).cls, /\bmarked\b/);
  assert.match(findDay(days, 7).cls, /\bscheduled\b/, 'Antes do primeiro dia feito não é falta');
  assert.match(findDay(days, 11).cls, /\babsent\b/, 'Previsto passado depois do início é falta');
  assert.match(findDay(days, 23).cls, /\babsent\b/);
  assert.match(findDay(days, 25).cls, /\bscheduled\b/, 'Hoje não iniciado não é falta');
  const absent = days.filter(d => /\babsent\b/.test(d.cls)).map(d => d.day);
  assert.deepEqual(absent, [11, 14, 16, 18, 21, 23]);
  await finish(ctx);
});

// 4. Cronômetro de descanso + início do plano
await test('descanso: inicia, +15 s, persiste início e fecha', async () => {
  const ctx = await openPage({ time: T(12) });
  const { page } = ctx;
  await page.locator('#sound').uncheck();
  await page.locator('#openCal').click();
  let days = await calendarDays(page);
  assert.equal(days.filter(d => /\babsent\b/.test(d.cls)).length, 0);
  await page.locator('#leave').click();
  await page.locator('#start').click();
  assert.equal(await page.locator('dialog[open]').count(), 1, 'Diálogo do descanso deve abrir');
  const firstOutput = await page.locator('output').innerText();
  const m0 = /^(\d{2}):(\d{2})$/.exec(firstOutput);
  assert.ok(m0, `saída do cronômetro inválida: ${firstOutput}`);
  const total0 = Number(m0[1]) * 60 + Number(m0[2]);
  assert.ok(total0 >= 58 && total0 <= 60, `cronômetro deve começar perto de 01:00 (obtido ${firstOutput})`);
  let state = await readState(page);
  const endBefore = state.end;
  await page.locator('#more').click();
  const m1 = /^(\d{2}):(\d{2})$/.exec(await page.locator('output').innerText());
  assert.ok(m1, 'saída do cronômetro após +15 s inválida');
  const deltaShown = (Number(m1[1]) * 60 + Number(m1[2])) - (Number(m0[1]) * 60 + Number(m0[2]));
  assert.ok(deltaShown >= 10 && deltaShown <= 16, `+15 s deve refletir na saída (delta ${deltaShown}s)`);
  state = await readState(page);
  assert.equal(state.end - endBefore, 15000, '+15 s deve somar exatamente 15 s ao fim');
  assert.equal(state.startedOn, '2026-12-25');
  assert.equal(state.rests[0], 1);
  await page.locator('#skip').click();
  assert.equal(await page.locator('dialog[open]').count(), 0);
  await waitUntil(async () => /2\/3/.test(await page.locator('#start').innerText()));
  await page.locator('#openCal').click();
  days = await calendarDays(page);
  assert.equal(days.filter(d => /\babsent\b/.test(d.cls)).length, 0, 'Iniciar hoje não pode gerar faltas passadas');
  await finish(ctx);
});

// 5. Treino completo: GIF, troca de exercício, XP, histórico, conclusão e persistência
await test('treino: 6 séries, GIFs, XP 60, histórico, calendário marcado e recarga', async () => {
  const ctx = await openPage({ time: T(12) });
  const { page, errors } = ctx;
  await page.locator('#sound').uncheck();
  assert.match(await page.locator('h1').innerText(), /Pernas e costas/);
  assert.equal(await page.locator('#nameEx').innerText(), 'Prensa de pernas (leg press)');
  await page.waitForFunction(() => { const i = document.getElementById('demo'); return i && i.complete && i.naturalWidth === 352; });
  assert.match(await page.locator('#demo').getAttribute('src'), /^data:image\/gif;base64,/);
  const form = page.locator('form').filter({ has: page.locator('#kg') });
  const submit = form.locator('button.primary');
  for (let i = 0; i < 6; i++) {
    await page.locator('#kg').fill('40');
    await page.locator('#reps').fill('12');
    await submit.click();
    await page.waitForTimeout(80);
    if (i === 2) {
      assert.equal(await page.locator('#nameEx').innerText(), 'Puxada na polia com pegada aberta');
      await page.waitForFunction(() => { const img = document.getElementById('demo'); return img && img.complete && img.naturalWidth === 352; });
    }
  }
  assert.equal(await page.locator('#xp').innerText(), '60 XP');
  assert.equal(await page.locator('#saved').innerText(), '✓ Série salva · +10 XP');
  assert.equal(await page.locator('#done').isVisible(), true);
  assert.equal(await page.locator('#cheer').isVisible(), true);
  const hist = await page.locator('#hist').textContent();
  assert.match(hist, /Prensa de pernas \(leg press\)/);
  assert.match(hist, /Puxada na polia com pegada aberta/);
  assert.match(hist, /40 kg na prensa × 12 rep\./);
  const state = await readState(page);
  assert.equal(state.log.length, 6);
  assert.equal(state.n, 6);
  assert.equal(state.schema, 9);
  assert.equal(state.marks['2026-12-25'], true);
  assert.equal(state.startedOn, '2026-12-25');
  await page.locator('#openCal').click();
  const days = await calendarDays(page);
  assert.match(findDay(days, 25).cls, /\bmarked\b/);
  await page.locator('#leave').click();
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#choose').evaluate(el => el.open), false);
  assert.equal(await page.locator('#xp').innerText(), '60 XP');
  assert.equal(await page.locator('#done').isVisible(), true);
  assert.equal(await page.locator('#hist').textContent(), hist);
  assert.deepEqual(errors, []);
  await finish(ctx);
});

// 6. Modelos masculino/feminino usam GIFs diferentes no treino A (segunda, 14/12/2026)
await test('modelos: trocar masculino/feminino troca o GIF e persiste', async () => {
  const ctx = await openPage({ time: new Date(2026, 11, 14, 12, 0, 0) });
  const { page } = ctx;
  assert.match(await page.locator('h1').innerText(), /Bíceps e tríceps/);
  assert.equal(await page.locator('#nameEx').innerText(), 'Rosca com halteres');
  await page.waitForFunction(() => { const i = document.getElementById('demo'); return i && i.complete && i.naturalWidth === 352; });
  const maleSrc = await page.locator('#demo').getAttribute('src');
  assert.match(maleSrc, /^data:image\/gif;base64,/);
  await page.locator('#profile').click();
  assert.equal(await page.locator('#choose').evaluate(el => el.open), true);
  await page.locator('#f').click();
  await page.waitForFunction(() => { const i = document.getElementById('demo'); return i && i.complete && i.naturalWidth === 352; });
  const femaleSrc = await page.locator('#demo').getAttribute('src');
  assert.notEqual(femaleSrc, maleSrc, 'GIF feminino deve ser diferente do masculino');
  assert.match(femaleSrc, /^data:image\/gif;base64,/);
  assert.match(await page.locator('#profile').innerText(), /^Feminino/);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(350);
  assert.equal(await page.locator('#demo').getAttribute('src'), femaleSrc);
  assert.match(await page.locator('#profile').innerText(), /^Feminino/);
  await finish(ctx);
});

// 7. IMC: cálculo, classificação, histórico, validação e persistência
await test('IMC: cálculo 75,5 kg / 1,75 m, histórico, inválido e recarga', async () => {
  const ctx = await openPage({ time: T(12) });
  const { page } = ctx;
  await page.locator('#openIMC').click();
  assert.equal(await page.locator('#imc').evaluate(el => el.open), true);
  await page.locator('#imcKg').fill('75,5');
  await page.locator('#imcHeight').fill('175');
  await page.locator('#imcForm button[type=submit]').click();
  assert.equal(await page.locator('#imcValue').innerText(), '24,65');
  assert.equal(await page.locator('#imcCategory').innerText(), 'Faixa adequada');
  assert.match(await page.locator('#imcHistory').innerText(), /75,5 kg/);
  assert.match(await page.locator('#imcHistory').innerText(), /IMC 24,65/);
  assert.equal(await page.locator('a[href="https://abeso.org.br/calculadora-imc/"]').count(), 1);
  await page.locator('#imcKg').fill('abc');
  await page.locator('#imcHeight').fill('1,75');
  await page.locator('#imcForm button[type=submit]').click();
  assert.equal(await page.locator('#imcError').innerText(), 'Informe peso e altura válidos.');
  let state = await readState(page);
  assert.equal(state.imc.length, 1);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(350);
  await page.locator('#openIMC').click();
  assert.match(await page.locator('#imcHistory').innerText(), /75,5 kg/);
  assert.equal(await page.locator('#imcValue').innerText(), '24,65');
  await finish(ctx);
});

// 8. Biblioteca de 897: busca, filtro, paginação, animação inline
await test('biblioteca: 897 itens, busca, filtro, paginação e GIF inline', async () => {
  const ctx = await openPage({ time: T(12) });
  const { page, errors } = ctx;
  await page.locator('#openlib').click();
  assert.equal(await page.locator('#lib').evaluate(el => el.open), true);
  assert.equal(await page.locator('#total').innerText(), '897 de 897');
  assert.equal(await page.locator('#pageLib').innerText(), '1 / 45');
  assert.equal(await page.locator('#listLib details').count(), 20);
  assert.equal(await page.locator('#prevLib').isDisabled(), true);
  await page.locator('#query').fill('Rosca com halteres');
  const searchTotal = Number((await page.locator('#total').innerText()).split(' ')[0]);
  assert.ok(searchTotal >= 1 && searchTotal < 897, `busca deve reduzir a lista (obtido ${searchTotal})`);
  const cardIndex = await page.evaluate(() => [...document.querySelectorAll('#listLib details')]
    .findIndex(d => d.querySelector('summary')?.firstChild?.textContent === 'Rosca com halteres'));
  assert.ok(cardIndex >= 0, 'Rosca com halteres deve aparecer na busca');
  const card = page.locator('#listLib details').nth(cardIndex);
  assert.match(await card.locator('summary').innerText(), /Rosca com halteres/);
  await card.locator('summary').click();
  await card.locator('.gifpic').waitFor();
  await page.waitForFunction(() => { const img = document.querySelector('#listLib .gifpic'); return img && img.complete && img.naturalWidth === 352; });
  assert.match(await card.textContent(), /EXECUÇÃO/);
  await page.locator('#resetLib').click();
  assert.equal(await page.locator('#total').innerText(), '897 de 897');
  await page.locator('#filters select[aria-label="Músculo"]').selectOption('Bíceps');
  const countBiceps = Number((await page.locator('#total').innerText()).split(' ')[0]);
  assert.ok(countBiceps > 0 && countBiceps < 897, `filtro de Bíceps deve reduzir a lista (obtido ${countBiceps})`);
  await page.locator('#resetLib').click();
  await page.locator('#nextLib').click();
  assert.equal(await page.locator('#pageLib').innerText(), '2 / 45');
  await page.locator('#query').fill('zzzznaoexiste');
  assert.equal(await page.locator('#total').innerText(), '0 de 897');
  assert.equal(await page.locator('#pageLib').innerText(), '0 / 0');
  assert.match(await page.locator('#listLib').innerText(), /Nenhum resultado/);
  await page.locator('#resetLib').click();
  assert.deepEqual(errors, []);
  await finish(ctx);
});

// 9. Mobile: sem overflow horizontal e navegação/calendário/biblioteca utilizáveis
await test('mobile 390x844: sem overflow, calendário e biblioteca abrem', async () => {
  const ctx = await openPage({ time: T(12), viewport: { width: 390, height: 844 } });
  const { page, errors } = ctx;
  const overflowHome = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
  assert.ok(overflowHome.scrollWidth <= overflowHome.innerWidth + 1, `overflow horizontal no treino: ${JSON.stringify(overflowHome)}`);
  assert.equal(await page.locator('#kg').isVisible(), true);
  await page.locator('#openCal').click();
  assert.equal(await page.locator('#calendar').evaluate(el => el.open), true);
  assert.ok((await page.locator('#grid').evaluate(el => el.getBoundingClientRect().right)) <= 390);
  await page.locator('#leave').click();
  await page.locator('#openlib').click();
  assert.equal(await page.locator('#lib').evaluate(el => el.open), true);
  assert.equal(await page.locator('#total').innerText(), '897 de 897');
  const overflowLib = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
  assert.ok(overflowLib.scrollWidth <= overflowLib.innerWidth + 1, `overflow horizontal na biblioteca: ${JSON.stringify(overflowLib)}`);
  await page.locator('#query').fill('agachamento');
  assert.deepEqual(errors, []);
  await finish(ctx);
});

await browser.close();
const report = { ranAt: new Date().toISOString(), appUrl, results, passed: results.filter(r => r.ok).length, failed: results.filter(r => !r.ok).length };
fs.writeFileSync(path.join(root, 'reports/e2e.json'), JSON.stringify(report, null, 2));
console.log(`\nE2E: ${report.passed} passaram, ${report.failed} falharam`);
process.exit(report.failed ? 1 : 0);
