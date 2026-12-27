// E2E online: cadastro por CPF com perfil no servidor, ranking, 100 títulos por XP, equipar título e persistência.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startRankServer } from '../scripts/rank-server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'reports'); fs.mkdirSync(outDir, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'krateus-profile-'));
const srv = await startRankServer({ port: 0, dbPath: path.join(tmp, 'rank.sqlite'), secret: 'profile-e2e-secret-0123456789abcdef', dateProvider: () => '2026-12-09' });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'pt-BR' });
const page = await context.newPage(); page.setDefaultTimeout(10000);
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
const stateOf = () => page.evaluate(() => window.KrateusApp.getState());
let ok = false;
try {
  await page.clock.install({ time: new Date(2026, 11, 9, 12, 0, 0) });
  await page.goto(srv.url, { waitUntil: 'load' }); await page.waitForTimeout(350);
  assert.equal(await page.locator('#loginForm').isVisible(), true);
  await page.locator('#showSignupBtn').click(); await page.waitForTimeout(60);
  assert.equal(await page.locator('#signupForm').isVisible(), true);
  await page.locator('#signupName').fill('Maria'); await page.locator('#signupSurname').fill('Silva');
  await page.locator('#signupId').fill('529.982.247-25'); await page.locator('#signupPass').fill('segredo1'); await page.locator('#signupPass2').fill('segredo1');
  await page.locator('#signupForm button[type=submit]').click();
  await page.locator('#onboardingView').waitFor({ state: 'visible' });
  let st = await stateOf();
  assert.equal(st.auth.account.loginType, 'cpf'); assert.equal(st.auth.account.login, null); assert.equal(st.auth.account.loginMasked, undefined); assert.match(st.auth.account.loginHash, /^sha256:/); assert.equal('loginMasked' in st.auth.account, false);
  assert.equal(st.auth.account.name, 'Maria'); assert.equal(st.auth.account.surname, 'Silva');
  assert.match(st.online.token, /^[a-f0-9]{64}$/, 'cadastro por CPF registra no servidor automaticamente');
  assert.equal(st.online.rank, 1); assert.equal(st.online.score, 0);
  const rawLocal = await page.evaluate(() => localStorage.getItem('kfsetsV8'));
  assert.ok(!/52998224725|529\.982\.247-25|\*\*\*\.\*\*\*/.test(rawLocal), 'CPF e máscara não ficam no localStorage');
  assert.ok(!rawLocal.includes('segredo1'), 'senha não fica em texto puro no localStorage');
  // onboarding e calendário
  await page.locator('input[name="onboardGender"][value="female"]').check();
  await page.locator('#onboardingForm button[type=submit]').click();
  await page.locator('#homeView').waitFor({ state: 'visible' }); await page.waitForTimeout(200);
  // perfil: nome, ranking e 100 títulos
  await page.locator('#openProfile').click(); await page.waitForTimeout(450);
  assert.equal(await page.locator('#profileDialog').evaluate(el => el.open), true);
  assert.equal(await page.locator('#profileName').innerText(), 'Maria Silva');
  assert.equal(await page.locator('#titleList .title-card').count(), 100, 'catálogo com 100 títulos');
  assert.equal(await page.locator('#titleCount').innerText(), '0 de 100');
  await page.waitForFunction(() => document.querySelector('#rankList li')?.innerText.includes('Maria Silva'), null, { timeout: 5000 });
  const rankText = await page.locator('#profileContent').innerText();
  assert.match(rankText, /#1 no ranking/); assert.match(rankText, /0 pts/);
  assert.ok(!/529\.982\.247-25|52998224725|\*\*\*\.\*\*\*/.test(rankText), 'perfil/ranking não mostram CPF nem máscara');
  assert.match(await page.locator('.profile-hero').innerText(), /Conta local protegida/);
  // sobe XP em lotes de eventos validados (sets de 10 XP; 200 por sincronização) e atualiza no servidor
  const expectedUnlocked = await page.evaluate(() => window.KrateusTitles.unlockedTitles(26000).length);
  for (let batch = 0; batch < 13; batch++) {
    await page.evaluate(({ batch }) => {
      const st = window.KrateusApp.getState();
      st.pendingXpEvents = Array.from({ length: 200 }, (_, k) => ({ id: `set:sMaria:${batch * 200 + k}:0`, xp: 10 }));
      st.xp = (Number(st.xp) || 0) + 2000;
    }, { batch });
    await page.locator('#refreshRankBtn').click();
    await page.waitForFunction(target => window.KrateusApp.getState().online.score === target, Math.min((batch + 1) * 2000, 26000), { timeout: 5000 });
  }
  await page.waitForTimeout(150);
  st = await stateOf();
  assert.equal(st.xp, 26000); assert.equal(st.online.score, 26000); assert.equal(st.online.rank, 1);
  assert.equal(await page.locator('#titleCount').innerText(), `${expectedUnlocked} de 100`);
  assert.equal(await page.locator('#titleList .title-card').count(), 100);
  await page.locator('[data-title-filter="unlocked"]').click();
  assert.equal(await page.locator('#titleList .title-card').count(), expectedUnlocked, 'filtro de desbloqueados mostra só títulos liberados');
  assert.match(await page.locator('#titleShown').innerText(), new RegExp(`Mostrando ${expectedUnlocked} de 100`));
  await page.locator('[data-title-filter="locked"]').click();
  assert.equal(await page.locator('#titleList .title-card').count(), 100 - expectedUnlocked, 'filtro de bloqueados');
  await page.locator('[data-title-filter="all"]').click();
  await page.locator('#titleSearch').fill('flexão');
  const foundTitles = await page.locator('#titleList .title-card').allInnerTexts();
  assert.ok(foundTitles.length > 0 && foundTitles.every(t => /flexão/i.test(t)), 'busca de títulos filtra pelo nome');
  await page.locator('#titleSearch').fill('naoexiste');
  assert.equal(await page.locator('#titleList .title-card').count(), 0);
  assert.match(await page.locator('#titleList').innerText(), /Nenhum título encontrado/);
  await page.locator('#titleSearch').fill(''); await page.locator('[data-title-filter="all"]').click();
  assert.equal(await page.locator('#titleList .title-card').count(), 100);
  assert.match(await page.locator('#profileNextTitle').innerText(), /Próximo título: Rainha da Flexão/);
  assert.match(await page.locator('#profileNextTitle').innerText(), /faltam 500 XP/);
  assert.equal(await page.locator('.title-card[data-title="t001"]').getAttribute('class'), 'title-card tier-bronze unlocked');
  assert.equal(await page.locator('.title-card[data-title="t042"]').getAttribute('class'), 'title-card tier-ouro unlocked');
  assert.equal(await page.locator('.title-card[data-title="t043"]').getAttribute('class'), 'title-card tier-ouro locked');
  assert.equal(await page.locator('.title-card .title-action').count(), expectedUnlocked, 'só títulos desbloqueados podem ser equipados');
  // equipa "Rei da Flexão" e confirma no perfil e no ranking online
  await page.locator('.title-card[data-title="t042"] [data-equip-title="t042"]').click();
  await page.waitForFunction(() => document.querySelector('#equippedTitleChip')?.innerText === 'Rei da Flexão', null, { timeout: 5000 });
  st = await stateOf(); assert.equal(st.equippedTitle, 't042');
  assert.equal(await page.locator('#equippedTitleChip').innerText(), 'Rei da Flexão');
  assert.equal(await page.locator('.title-card[data-title="t042"]').getAttribute('class'), 'title-card tier-ouro unlocked equipped');
  await page.waitForFunction(() => document.querySelector('#rankList li.is-me')?.innerText.includes('Rei da Flexão'), null, { timeout: 5000 });
  const myRow = await page.locator('#rankList li.is-me').innerText();
  assert.match(myRow, /Maria Silva/); assert.match(myRow, /Rei da Flexão/); assert.match(myRow, /26\.000 pts/);
  await page.screenshot({ path: path.join(outDir, 'profile-online.png'), fullPage: true });
  // recarrega: título e token seguem no perfil
  await page.locator('#profileClose').click();
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(350);
  await page.locator('#openProfile').click(); await page.waitForTimeout(400);
  assert.equal(await page.locator('#equippedTitleChip').innerText(), 'Rei da Flexão');
  st = await stateOf(); assert.equal(st.equippedTitle, 't042'); assert.equal(st.xp, 26000); assert.equal(st.online.score, 26000);
  // sair e entrar de novo com CPF + senha: login local e login no servidor restauram a sessão
  await page.locator('#profileClose').click();
  await page.locator('#logoutBtn').click(); await page.waitForTimeout(100);
  assert.match(await page.locator('#loginAccountHint').innerText(), /Conta neste dispositivo: Maria Silva/);
  assert.ok(!/529\.982\.247-25|52998224725|\*\*\*\.\*\*\*/.test(await page.locator('#authView').innerText()), 'login não exibe CPF nem máscara');
  await page.locator('#loginId').fill('529.982.247-25'); await page.locator('#loginPass').fill('segredo1');
  await page.locator('#loginForm button[type=submit]').click();
  await page.locator('#homeView').waitFor({ state: 'visible' }); await page.waitForTimeout(300);
  st = await stateOf(); assert.equal(st.auth.signedIn, true); assert.match(st.online.token, /^[a-f0-9]{64}$/); assert.equal(st.online.score, 26000);
  // navegador novo com CPF: XP e título do servidor hidratam o estado local (perfil não começa zerado)
  const context2 = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'pt-BR' });
  const page2 = await context2.newPage(); page2.setDefaultTimeout(10000);
  page2.on('console', m => { if (m.type() === 'error') errors.push('console2: ' + m.text()); });
  page2.on('pageerror', e => errors.push('pageerror2: ' + e.message));
  await page2.clock.install({ time: new Date(2026, 11, 9, 12, 0, 0) });
  await page2.goto(srv.url, { waitUntil: 'load' }); await page2.waitForTimeout(350);
  await page2.locator('#loginId').fill('529.982.247-25'); await page2.locator('#loginPass').fill('segredo1');
  await page2.locator('#loginForm button[type=submit]').click();
  await page2.locator('#onboardingView').waitFor({ state: 'visible' });
  const st2 = await page2.evaluate(() => window.KrateusApp.getState());
  assert.equal(st2.xp, 26000, 'XP do servidor é hidratado em navegador novo');
  assert.equal(st2.online.score, 26000); assert.equal(st2.equippedTitle, 't042', 'título equipado vem do servidor');
  assert.match(st2.auth.account.loginHash, /^sha256:/, 'CPF continua só como hash local'); assert.ok(!('login' in st2.auth.account) || st2.auth.account.login == null);
  await context2.close();
  // falha de rede ao apagar histórico: reset fica pendente e não ressuscita XP quando a rede volta
  await page.locator('#logoutBtn').click(); await page.waitForTimeout(150);
  await page.locator('#loginId').fill('529.982.247-25'); await page.locator('#loginPass').fill('segredo1');
  await page.locator('#loginForm button[type=submit]').click(); await page.locator('#homeView').waitFor({ state: 'visible' }); await page.waitForTimeout(400);
  await page.route('**/api/sync', route => route.abort());
  await page.locator('#xpChip').click(); await page.waitForTimeout(120);
  await page.locator('#clearHistoryBtn').evaluate(el => el.click());
  await page.locator('#clearHistoryConfirmBtn').evaluate(el => el.click());
  await page.waitForTimeout(600);
  st = await stateOf();
  assert.equal(st.xp, 0, 'reset local zera XP mesmo com falha de rede'); assert.equal(st.pendingServerReset, true, 'reset pendente fica marcado para sincronizar depois');
  await page.unroute('**/api/sync');
  await page.locator('#openProfile').click(); await page.waitForTimeout(900);
  st = await stateOf();
  assert.equal(st.xp, 0, 'XP não ressuscita quando a rede volta depois de reset pendente'); assert.equal(st.online.score, 0, 'reset pendente zera o ranking ao sincronizar');
  const rankZero = await fetch(`${srv.url}api/ranking`).then(r => r.json());
  assert.equal(rankZero.ranking.find(x => x.name === 'Maria')?.score, 0, 'servidor também fica zerado após o reset pendente');
  await page.locator('#profileClose').click();
  // API pública do ranking não expõe CPF
  const rankingRes = await fetch(`${srv.url}api/ranking`); const rankJson = await rankingRes.text();
  assert.ok(!/52998224725|529\.982\.247-25/.test(rankJson));
  const unexpectedErrors = errors.filter(e => !/net::ERR_FAILED/.test(e));
  assert.deepEqual(unexpectedErrors, [], 'console/página sem erros: ' + unexpectedErrors.join(' | '));
  ok = true;
  console.log(`Profile/ranking E2E: 1/1 OK (${expectedUnlocked} de 100 títulos com 26.000 XP; rank 26.000 pts; título equipado no ranking)`);
} finally {
  await context.close().catch(() => {});
  await browser.close().catch(() => {});
  await srv.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  if (!ok) process.exitCode = 1;
}
