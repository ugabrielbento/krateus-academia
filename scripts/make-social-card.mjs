// Gera o card social (Open Graph / Twitter) 1200x630 do link do KRATEUS FIT.
// Card tipográfico (sem arte de atleta), com o logo metálico KRATEUS FIT e fundo de luz/energia em CSS.
// Uso: node scripts/make-social-card.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = rel => path.join(root, rel);
const outPath = p('assets/brand/social-card.jpg');

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const chrome = CHROME_CANDIDATES.find(f => fs.existsSync(f));
if (!chrome) { console.error('Chrome/Edge não encontrado. Defina CHROME_PATH.'); process.exit(1); }

const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#02091a;color:#fff;font-family:Arial,Helvetica,sans-serif}
.card{position:relative;width:1200px;height:630px;overflow:hidden;isolation:isolate;background:#02091a}
.card::before{content:"";position:absolute;inset:0;z-index:-3;background:radial-gradient(560px 360px at 12% 8%,#ff8a1642 0,transparent 66%),radial-gradient(680px 420px at 90% 88%,#1f6fe546 0,transparent 68%),linear-gradient(180deg,#02091a 0,#081832 52%,#02091a 100%)}
.grid{position:absolute;left:-12%;right:-12%;bottom:-16%;height:360px;z-index:-2;background-image:linear-gradient(#7cc4ff1a 1px,transparent 1px),linear-gradient(90deg,#7cc4ff1a 1px,transparent 1px);background-size:56px 56px;transform:perspective(540px) rotateX(58deg);-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 42%,#000 100%)}
.beam{position:absolute;display:block;border-radius:999px;filter:blur(46px);z-index:-2;pointer-events:none}
.beam.a{left:-16%;top:10%;width:84%;height:140px;background:linear-gradient(90deg,transparent 0,#ff8a1670 34%,#ffd6a096 52%,#ff8a1640 68%,transparent 100%);transform:rotate(-16deg)}
.beam.b{right:-18%;bottom:4%;width:78%;height:160px;background:linear-gradient(90deg,transparent 0,#2f7dff66 34%,#8ed2ff8c 52%,#2f7dff40 70%,transparent 100%);transform:rotate(-16deg)}
.card::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#02091a44 0,#02091a00 46%,#02091a4d 100%),linear-gradient(0deg,#02091a66 0,transparent 32%)}
.content{position:absolute;left:72px;top:56px;width:1020px}
.eyebrow{display:inline-flex;align-items:center;gap:10px;padding:9px 16px;border:1px solid #ffffff38;border-radius:999px;background:#031024c9;font:800 14px Arial;letter-spacing:2.2px;color:#e8f3ff}
.eyebrow i{width:9px;height:9px;border-radius:50%;background:#ff931e;box-shadow:0 0 0 5px #ff931e33}
.logo{margin-top:22px;display:flex;align-items:baseline;gap:9px;font:italic 1000 54px/1.06 Impact,"Arial Black",Arial;letter-spacing:-.4px;filter:drop-shadow(0 10px 26px #000a)}
.logo .k{display:inline-block;padding:.08em .14em;margin:-.08em -.14em;background:linear-gradient(105deg,#9db8db 0%,#dfeaf9 28%,#ffffff 39%,#ffffff 45%,#c2d6ef 51%,#91add4 64%,#f3f8ff 82%,#b2cae6 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 0 16px #79b9ff42)}
.logo .f{display:inline-block;padding:.08em .14em;margin:-.08em -.14em;background:linear-gradient(105deg,#ff8a16 0%,#ffa62e 24%,#fff2d2 40%,#ffbe52 48%,#ff8a16 60%,#ff7a00 82%,#ffa62e 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 0 16px #ff8a1666);letter-spacing:.4px}
h1{margin:22px 0 18px;font:italic 1000 106px/.88 Impact,"Arial Black",Arial;letter-spacing:-2px;text-shadow:0 16px 44px #000c}
h1 em{font-style:italic;background:linear-gradient(105deg,#ffbe52 0%,#ff9d2e 45%,#ffd18a 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
p{margin:0 0 22px;max-width:780px;font:600 23px/1.4 Arial;color:#dce9fa;text-shadow:0 2px 12px #000b}
.chips{display:flex;gap:10px;flex-wrap:wrap}
.chips span{padding:8px 14px;border:1px solid #ffffff2e;border-radius:999px;background:#061a36c9;font:800 15px Arial;letter-spacing:.5px;color:#eff7ff}
.footer{position:absolute;left:72px;bottom:50px;display:flex;align-items:center;gap:14px;font:800 14px Arial;letter-spacing:1.8px;color:#a9c3e2}
.footer b{display:inline-block;width:44px;height:4px;border-radius:99px;background:linear-gradient(90deg,#ff7a00,#ffc76a)}
</style></head><body>
<div class="card">
  <div class="grid"></div>
  <i class="beam a"></i><i class="beam b"></i>
  <div class="content">
    <div class="eyebrow"><i></i>MUSCULAÇÃO · FORÇA · SAÚDE</div>
    <div class="logo"><span class="k">KRATEUS</span><span class="f">FIT</span></div>
    <h1>TREINO<br><em>INTELIGENTE.</em></h1>
    <p>743 exercícios em GIF, professor(a), anatomia 3D, IMC e evolução por XP — direto no seu navegador.</p>
    <div class="chips"><span>743 EXERCÍCIOS</span><span>ANATOMIA 3D</span><span>IMC + XP</span><span>100% OFFLINE</span></div>
  </div>
  <div class="footer"><b></b><span>DIRETO NO NAVEGADOR · NO CELULAR</span></div>
</div>
</body></html>`;

const browser = await chromium.launch({ executablePath: chrome, headless: true });
try {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: outPath, type: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log(JSON.stringify({ output: path.relative(root, outPath).replace(/\\/g, '/'), bytes: fs.statSync(outPath).size, width: 1200, height: 630 }));
} finally {
  await browser.close();
}
