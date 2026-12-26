// Teste de fumaça no Microsoft Edge (Chromium), desktop e viewport móvel, offline.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appUrl = pathToFileURL(path.join(root, 'dist/KRATEUS-FIT-v15.1.html')).href;
const edgePath = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const shotsDir = path.join(root, 'reports/shots');
fs.mkdirSync(shotsDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: edgePath,
  headless: true,
  args: ['--no-first-run', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});
const results = [];
for (const profile of [
  { name: 'edge-desktop', viewport: { width: 1440, height: 1000 }, shot: 'edge-home.png' },
  { name: 'edge-mobile', viewport: { width: 390, height: 844 }, shot: 'edge-mobile-home.png' },
]) {
  const started = Date.now();
  const context = await browser.newContext({ viewport: profile.viewport, locale: 'pt-BR' });
  const page = await context.newPage();
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', err => errors.push(err.message));
  try {
    await context.setOffline(true);
    await page.goto(appUrl, { waitUntil: 'load', timeout: 45000 });
    assert.match(await page.title(), /Versão 15\.1/);
    await page.getByRole('button', { name: 'Masculino', exact: true }).click();
    await page.waitForTimeout(1800);
    assert.equal(await page.locator('#choose').evaluate(el => el.open), false);
    if (profile.name === 'edge-desktop') {
      const gl = await page.evaluate(() => {
        const g = document.getElementById('muscle3Dmini').getContext('webgl');
        return { ok: !!g && !g.isContextLost(), errorHidden: document.getElementById('muscle3DminiError').hidden };
      });
      assert.equal(gl.ok, true, 'WebGL deve funcionar no Edge');
      assert.equal(gl.errorHidden, true);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 1, `overflow horizontal ${overflow}px em ${profile.name}`);
    await page.locator('#openlib').click();
    assert.equal(await page.locator('#total').innerText(), '897 de 897');
    await page.locator('#exitlib').click();
    await page.locator('#openCal').click();
    assert.equal(await page.locator('#calendar').evaluate(el => el.open), true);
    await page.locator('#leave').click();
    const external = await page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name).filter(n => /^https?:/i.test(n)));
    assert.deepEqual(external, []);
    await page.screenshot({ path: path.join(shotsDir, profile.shot), fullPage: profile.name === 'edge-desktop' });
    assert.deepEqual(errors, [], `Erros no Edge: ${errors.join(' | ')}`);
    results.push({ name: profile.name, ok: true, durationMs: Date.now() - started });
    console.log(`PASS ${profile.name} (${Date.now() - started} ms)`);
  } catch (error) {
    results.push({ name: profile.name, ok: false, error: error.stack || String(error) });
    console.log(`FAIL ${profile.name}: ${error.message}`);
  } finally {
    await context.close();
  }
}
await browser.close();
const report = { browser: 'Microsoft Edge', executable: edgePath, ranAt: new Date().toISOString(), results };
fs.writeFileSync(path.join(root, 'reports/cross-browser.json'), JSON.stringify(report, null, 2));
process.exit(results.every(r => r.ok) ? 0 : 1);
