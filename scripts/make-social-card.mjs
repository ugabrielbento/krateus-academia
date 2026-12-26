// Gera o card social (Open Graph / Twitter) 1200x630 do link do KRATEUS FIT.
// Usa a arte de entrada já gerada no ChatGPT (assets/brand/hero-entry.webp) e renderiza o card no Chrome.
// Uso: node scripts/make-social-card.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = rel => path.join(root, rel);
const heroPath = p('assets/brand/hero-entry.webp');
const outPath = p('assets/brand/social-card.jpg');
if (!fs.existsSync(heroPath)) { console.error('Arte de entrada ausente: assets/brand/hero-entry.webp'); process.exit(1); }

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const chrome = CHROME_CANDIDATES.find(f => fs.existsSync(f));
if (!chrome) { console.error('Chrome/Edge não encontrado. Defina CHROME_PATH.'); process.exit(1); }

const heroUri = 'data:image/webp;base64,' + fs.readFileSync(heroPath).toString('base64');
const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#02091a;color:#fff;font-family:Arial,Helvetica,sans-serif}
.card{position:relative;width:1200px;height:630px;overflow:hidden;isolation:isolate}
.card::before{content:"";position:absolute;inset:0;z-index:-2;background:#02091a url("${heroUri}") 64% 26%/cover no-repeat}
.card::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#02091a00 0 42%,#02091a70 55%,#02091ae8 68%,#02091afb 100%),linear-gradient(0deg,#02091a66 0,transparent 26%)}
.content{position:absolute;left:690px;top:46px;width:456px}
.eyebrow{display:inline-flex;align-items:center;gap:8px;padding:8px 13px;border:1px solid #ffffff38;border-radius:999px;background:#031024c9;font:800 12px Arial;letter-spacing:1.8px;color:#e8f3ff}
.eyebrow i{width:8px;height:8px;border-radius:50%;background:#ff931e;box-shadow:0 0 0 5px #ff931e33}
.eyebrow span{color:#ffb866}
.logo{margin-top:22px;font:italic 1000 30px/1 Impact,"Arial Black",Arial;letter-spacing:-.8px;text-shadow:0 8px 26px #000a}
.logo i{color:#ff931e}
h1{margin:12px 0 14px;font:italic 1000 68px/.9 Impact,"Arial Black",Arial;letter-spacing:-1.5px;text-shadow:0 16px 44px #000c}
h1 em{font-style:italic;background:linear-gradient(100deg,#ffc46b,#ff931e 50%,#ffd89a);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
p{margin:0 0 18px;font:600 18px/1.42 Arial;color:#dce9fa;text-shadow:0 2px 12px #000b}
.chips{display:flex;gap:8px;flex-wrap:wrap}
.chips span{padding:7px 12px;border:1px solid #ffffff2e;border-radius:999px;background:#061a36c9;font:800 12.5px Arial;letter-spacing:.5px;color:#eff7ff}
.footer{margin-top:22px;display:flex;align-items:center;gap:12px;font:800 12.5px Arial;letter-spacing:1.5px;color:#a9c3e2}
.footer b{display:inline-block;width:40px;height:4px;border-radius:99px;background:linear-gradient(90deg,#ff7a00,#ffc76a)}
</style></head><body>
<div class="card">
  <div class="content">
    <div class="eyebrow"><i></i>PERSONAL TRAINING GRÁTIS <span>· 100% OFFLINE</span></div>
    <div class="logo">KRATEUS <i>FIT</i></div>
    <h1>SEU PERSONAL<br><em>GRÁTIS.</em></h1>
    <p>743 exercícios com execução, professor(a), anatomia 3D, IMC e evolução por XP — sem mensalidade.</p>
    <div class="chips"><span>743 EXERCÍCIOS</span><span>ANATOMIA 3D</span><span>IMC + XP</span><span>OFFLINE</span></div>
    <div class="footer"><b></b><span>DIRETO NO NAVEGADOR · NO CELULAR</span></div>
  </div>
</div>
</body></html>`;

const browser = await chromium.launch({ executablePath: chrome, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: outPath, type: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log(JSON.stringify({ output: path.relative(root, outPath).replace(/\\/g, '/'), bytes: fs.statSync(outPath).size, width: 1200, height: 630 }));
} finally {
  await browser.close();
}
