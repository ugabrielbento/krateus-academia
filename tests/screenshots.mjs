// Capturas de revisão visual (sem relógio falso para não travar o screenshot).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appUrl = pathToFileURL(path.join(root, 'dist/KRATEUS-FIT-v15.1.html')).href;
const shotsDir = path.join(root, 'reports/shots');
fs.mkdirSync(shotsDir, { recursive: true });
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});
const outputs = [];
const errors = [];
async function shot(page, name, opts = {}) {
  const file = path.join(shotsDir, name);
  await page.screenshot({ path: file, ...opts });
  outputs.push(path.relative(root, file).replaceAll('\\', '/'));
}
async function session(viewport, prefix) {
  const context = await browser.newContext({ viewport, locale: 'pt-BR', offline: true });
  const page = await context.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push(`${prefix}: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`${prefix}: ${e.message}`));
  await page.goto(appUrl, { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Masculino', exact: true }).click();
  await page.waitForTimeout(1800);
  await shot(page, prefix === 'mobile' ? 'mobile-home.png' : 'desktop-home.png');
  await page.locator('#openCal').click();
  await page.waitForTimeout(150);
  await shot(page, prefix === 'mobile' ? 'mobile-calendar.png' : 'calendar.png');
  await page.locator('#leave').click();
  await page.locator('#openlib').click();
  await page.waitForTimeout(250);
  await shot(page, prefix === 'mobile' ? 'mobile-library.png' : 'library.png');
  await page.locator('#exitlib').click();
  if (prefix !== 'mobile') {
    await page.locator('#openIMC').click();
    await page.locator('#imcKg').fill('75,5');
    await page.locator('#imcHeight').fill('175');
    await page.locator('#imcForm button[type=submit]').click();
    await page.waitForTimeout(100);
    await shot(page, 'imc.png');
    await page.locator('#imcClose').click();
  }
  await context.close();
}
await session({ width: 1440, height: 1000 }, 'desktop');
await session({ width: 390, height: 844 }, 'mobile');
await browser.close();
if (errors.length) {
  console.error('Erros durante capturas:', errors);
  process.exit(1);
}
fs.writeFileSync(path.join(root, 'reports/screenshots.json'), JSON.stringify({ capturedAt: new Date().toISOString(), outputs, consoleErrors: errors }, null, 2));
console.log(JSON.stringify(outputs, null, 2));
