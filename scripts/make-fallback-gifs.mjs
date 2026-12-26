// KRATEUS FIT — GIFs de fallback (animação 2D própria) para os 23 exercícios
// que não possuem mídia no free-exercise-db nem GIF correspondente na internet.
// Ilustrações vetoriais simples em Canvas (fundo claro, figura cinza, músculos
// ativos em vermelho/laranja), 180x180, 20 quadros a 10 fps (2 s), loop infinito.
// Uso: node scripts/make-fallback-gifs.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';
import { DatabaseSync } from 'node:sqlite';

const execFileP = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const p = rel => path.join(root, rel);
const MANIFEST = 'data/gifs-internet.json';
const CSV_PATH = 'data/controle-897.csv';
const GIF_DIR = 'assets/generated/gif-internet';
const TMP = 'C:/Users/User/AppData/Local/Temp/opencode/fallback-build';
const REPORT = 'reports/gif-fallback-report.json';
const W = 180, H = 180, FRAMES = 20, FPS = 10;
const ATTRIB = 'KRATEUS FIT — ilustração própria (fallback sem mídia na internet)';
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const safeFile = id => id.replace(/[^A-Za-z0-9_.-]/g, '_') + '.gif';

function parseCsvLine(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ';') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur); return out;
}
const csvCell = v => /[;"\r\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);

const PAGE = `<!doctype html><html><body style="margin:0;background:#fff"><canvas id="c" width="${W}" height="${H}"></canvas><script>
const ctx = document.getElementById('c').getContext('2d');
const PI = Math.PI, GRAY = '#8fa0b4', GRAY2 = '#a9b6c6', DARK = '#5d6d80', RED = '#e5484d', ORANGE = '#f59e0b', SKIN = '#c8d2dd';
function clear(bg='#f7f9fc'){ ctx.fillStyle=bg; ctx.fillRect(0,0,${W},${H}); }
function ln(pts, color=GRAY, w=7){ ctx.beginPath(); ctx.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++) ctx.lineTo(pts[i][0],pts[i][1]); ctx.strokeStyle=color; ctx.lineWidth=w; ctx.lineCap='round'; ctx.lineJoin='round'; ctx.stroke(); }
function circ(x,y,r,color=GRAY){ ctx.beginPath(); ctx.arc(x,y,r,0,PI*2); ctx.fillStyle=color; ctx.fill(); }
function rr(x,y,w,h,r,color){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fillStyle=color; ctx.fill(); }
function pt(x,y,a,len){ return [x+Math.sin(a)*len, y+Math.cos(a)*len]; }
function arrow(pts,color='#64748b'){ ln(pts,color,2); }
function ground(y=156,color='#cbd5e1'){ ctx.fillStyle=color; ctx.fillRect(0,y,${W},${H}-y); }
function waves(y,t){ ctx.strokeStyle='#7cc4e8'; ctx.lineWidth=2; for(let k=0;k<3;k++){ ctx.beginPath(); for(let x=0;x<=${W};x+=6){ const yy=y+k*12+Math.sin((x/16)+t*PI*2+k)*2; x===0?ctx.moveTo(x,yy):ctx.lineTo(x,yy); } ctx.stroke(); } }
function sun(){ circ(150,28,10,'#f7d774'); }
function cloud(x,y){ circ(x,y,8,'#e2e8f0'); circ(x+9,y+2,6,'#e2e8f0'); circ(x-8,y+2,6,'#e2e8f0'); }
function tree(x,y){ ln([[x,y],[x,y-22]],'#8a6b4a',4); ctx.beginPath(); ctx.moveTo(x,y-34); ctx.lineTo(x-12,y-14); ctx.lineTo(x+12,y-14); ctx.closePath(); ctx.fillStyle='#7fb08a'; ctx.fill(); }
function backpack(sx,sy){ rr(sx-21,sy-2,12,22,4,'#8a6b4a'); ln([[sx-10,sy],[sx+2,sy+12]],'#6b5338',2.5); }
function cone(x){ ctx.beginPath(); ctx.moveTo(x,154); ctx.lineTo(x-6,154); ctx.lineTo(x+6,154); ctx.closePath(); ctx.fillStyle='#f97316'; ctx.fill(); ln([[x,154],[x,140]],'#fb923c',3); }

function runner(t, o={}){
  const p = t*PI*2, x0 = 82 + (o.moveX ? Math.sin(p)*o.moveX : 0);
  const bounce = (o.bounce ?? 3)*Math.abs(Math.sin(p));
  const hx = x0, hy = 110 - bounce;
  const sx = hx + (o.lean ?? 4), sy = hy - 30;
  for (let s=0;s<2;s++){
    const ph = p + (s ? PI : 0);
    const a = Math.sin(ph)*(o.legAmp ?? 0.65);
    let bend = (o.baseBend ?? 0.15) + Math.max(0, Math.sin(ph + 0.5))*(o.kneeAmp ?? 0.9);
    if (o.heelKick) bend = 0.6 + 1.15*Math.max(0, Math.sin(ph + 0.9));
    const k = pt(hx, hy, a, 25);
    const f = pt(k[0], k[1], a - bend, 25);
    ln([[hx,hy],k,f], s ? GRAY2 : GRAY, 7);
    ln([f,[f[0]+6, f[1]+1]], DARK, 4);
  }
  ln([[hx,hy],[sx,sy]], GRAY, 11);
  if (o.backpack) backpack(sx, sy);
  circ(sx + (o.headDx ?? 4), sy - 11, 8.5, GRAY2);
  for (let s=0;s<2;s++){
    const ph = p + (s ? 0 : PI);
    const a = Math.sin(ph)*(o.armAmp ?? 0.8) + (o.armBase ?? 0);
    const sh = [sx + (s ? -2 : 2), sy + 2];
    const e = pt(sh[0], sh[1], a, 14);
    const hnd = pt(e[0], e[1], a + (o.elbow ?? 0.85), 12);
    ln([sh,e,hnd], s ? GRAY2 : GRAY, 6);
  }
  circ(sx + 1, sy + 2, 3.6, RED);
  if (o.water){ ctx.fillStyle='rgba(186,224,244,0.72)'; ctx.fillRect(0,112,${W},${H}-112); waves(112, t); }
}
function drawRunning(t, variant){
  const p = t*PI*2;
  if (variant==='Hiking'){ clear('#eef7ee'); sun(); ground(156,'#cfe3c8'); tree(28,156); tree(154,156); runner(t,{legAmp:.42,kneeAmp:.55,armAmp:.42,elbow:.35,lean:2,bounce:1.6,backpack:true}); }
  else if (variant==='Running_Outdoor'){ clear('#eaf4fb'); sun(); cloud(42,30); ground(156,'#d5e2ea'); runner(t,{legAmp:.72,kneeAmp:.95,armAmp:.85,elbow:.9,lean:5,bounce:3.5}); circ(80,80,3.4,RED); }
  else if (variant==='Walking_Outdoor'){ clear('#eaf4fb'); sun(); cloud(42,30); ground(156,'#d5e2ea'); runner(t,{legAmp:.4,kneeAmp:.5,armAmp:.4,elbow:.3,lean:2,bounce:1.4}); }
  else if (variant==='Rucking'){ clear('#eef4ea'); ground(156,'#d5dfd0'); runner(t,{legAmp:.45,kneeAmp:.6,armAmp:.4,elbow:.35,lean:3,bounce:1.8,backpack:true}); circ(88,89,4,RED); }
  else if (variant==='Sprints'){ clear('#f7f9fc'); ground(156); for(let k=0;k<3;k++){ ln([[24,80+k*16],[50,80+k*16]],'#cbd5e1',2); } runner(t,{legAmp:.95,kneeAmp:1.25,armAmp:1.05,elbow:1.0,lean:10,bounce:5}); }
  else if (variant==='Hill_Sprints'){ clear('#f4f8fb'); ctx.beginPath(); ctx.moveTo(0,158); ctx.lineTo(180,128); ctx.lineTo(180,180); ctx.lineTo(0,180); ctx.closePath(); ctx.fillStyle='#d3dee7'; ctx.fill(); ln([[0,158],[180,128]],'#94a3b8',2); runner(t,{legAmp:.9,kneeAmp:1.2,armAmp:1.0,elbow:1.0,lean:12,bounce:4}); }
  else if (variant==='Shuttle_Runs'){ clear('#f7f9fc'); ground(156); cone(26); cone(154); runner(t,{legAmp:.8,kneeAmp:1.05,armAmp:.95,elbow:.95,lean:7,bounce:4,moveX:44}); arrow([[70,166],[110,166]],'#64748b'); }
  else if (variant==='High_Knees'){ clear('#f7f9fc'); ground(156); runner(t,{legAmp:1.0,kneeAmp:1.55,baseBend:.35,armAmp:.85,elbow:.9,lean:5,bounce:3}); circ(80,80,3.4,ORANGE); }
  else if (variant==='Butt_Kicks'){ clear('#f7f9fc'); ground(156); runner(t,{legAmp:.38,kneeAmp:2.0,heelKick:true,armAmp:.6,elbow:.8,lean:4,bounce:2.5}); circ(80,80,3.4,RED); }
  else if (variant==='Aqua_Jogging'){ clear('#e8f4fb'); ground(180,'#cfe6f3'); runner(t,{legAmp:.9,kneeAmp:1.4,baseBend:.3,armAmp:.75,elbow:.8,lean:5,bounce:2.5,water:true}); waves(108,t); }
  else if (variant==='Assault_Runner'){ clear('#f7f9fc'); ctx.beginPath(); ctx.moveTo(18,146); ctx.quadraticCurveTo(92,162,164,146); ctx.lineTo(164,152); ctx.quadraticCurveTo(92,168,18,152); ctx.closePath(); ctx.fillStyle='#94a3b8'; ctx.fill(); ln([[152,146],[152,116],[136,108],[136,96]],'#64748b',4); circ(82,132,12,'#cbd5e1'); runner(t,{legAmp:.85,kneeAmp:1.1,armAmp:.35,armBase:1.2,elbow:.3,lean:6,bounce:3}); }
  else if (variant==='Jumping_Jacks'){ clear('#f7f9fc'); ground(160); const s=(1-Math.cos(p))/1*0.5; const b=-Math.abs(Math.sin(p))*5; const hip=[90,122+b], sh=[90,88+b], hd=[90,70+b]; for(let k=0;k<2;k++){ const sg=k?1:-1; const foot=[90+sg*(8+20*s),158]; const knee=[90+sg*(5+10*s),140+b*0.5]; ln([[hip[0]+sg*5,hip[1]], knee, foot], k?GRAY2:GRAY, 7); circ(knee[0],knee[1],3,ORANGE); } ln([hip,sh],GRAY,12); circ(hd[0],hd[1],9,GRAY2); for(let k=0;k<2;k++){ const sg=k?1:-1; const shp=[sh[0]+sg*8,sh[1]+2]; const elbow=[sh[0]+sg*(14+8*s), sh[1]+ (1-s)*14 - s*20]; const hand=[sh[0]+sg*(8+32*s), sh[1] + (1-s)*26 - s*34]; ln([shp,elbow,hand], k?GRAY2:GRAY, 6); } circ(sh[0]-12,sh[1]+2,4,RED); circ(sh[0]+12,sh[1]+2,4,RED); }
}

function shadow(t){ clear('#f5f7fb'); ground(158); const p=t*PI*2; const sway=Math.sin(p)*3; const hip=[90+sway*0.3,122], sh=[90+sway,90], hd=[92+sway,72]; ln([[72,158],[80,136],[hip[0],hip[1]]], GRAY, 7); ln([[108,158],[100,136],[hip[0],hip[1]]], GRAY2, 7); ln([hip,sh],GRAY,13); circ(hd[0],hd[1],9,GRAY2); const leftPunch=Math.max(0, Math.sin(p)), rightPunch=Math.max(0, Math.sin(p+PI)); ln([[sh[0]-10,sh[1]+4],[76,86],[72-leftPunch*26,84+leftPunch*2]], RED, 7); ln([[sh[0]+10,sh[1]+4],[104,86],[108+rightPunch*26,84+rightPunch*2]], RED, 7); circ(72-leftPunch*26,84+leftPunch*2,4,DARK); circ(108+rightPunch*26,84+rightPunch*2,4,DARK); if(leftPunch>0.5) ln([[52,74],[36,74]],'#f59e0b',2); if(rightPunch>0.5) ln([[128,74],[144,74]],'#f59e0b',2); circ(sh[0],sh[1]+2,12,'rgba(229,72,77,0.20)'); }

function swim(t, variant){
  clear('#eaf6fd'); ctx.fillStyle='#cfeaf8'; ctx.fillRect(0,106,${W},74); const p=t*PI*2;
  if (variant==='Swimming_Backstroke'){
    ln([[110,104],[70,100]],GRAY,11); circ(58,98,9,GRAY2); // cabeça à esquerda, de costas
    for(const off of [0,PI]){ const a=Math.sin(p+off)*1.4; const sh=[76,98]; const el=pt(sh[0],sh[1],a-PI*0.3,15); const hd=pt(el[0],el[1],a,15); ln([sh,el,hd], off?GRAY2:GRAY,6); }
    for(let k=0;k<2;k++){ const fy=104+Math.sin(p*2+k*PI)*5; ln([[110,104],[128,fy],[146,fy+2]], k?GRAY2:GRAY,6); }
    waves(106,t);
  } else if (variant==='Swimming_Breaststroke'){
    ln([[112,100],[72,102]],GRAY,11); circ(58,100,9,GRAY2);
    const open=(1-Math.cos(p))/2;
    for(let k=0;k<2;k++){ const sg=k?1:-1; ln([[76,100],[64+open*6,100+sg*(18*open+3)],[54+open*4,100+sg*(10*open+2)]], k?GRAY2:GRAY, 6); }
    for(const sg of [-1,1]){ const foot=[44,102+sg*(6+16*open)]; const knee=[64,102+sg*(4+7*open)]; ln([[112,102],knee,foot], sg>0?GRAY2:GRAY, 6); }
    waves(106,t);
  } else if (variant==='Swimming_Butterfly'){
    ln([[118,100],[72,104]],GRAY,11); circ(128,98,9,GRAY2);
    const sweep=(1-Math.cos(p))/2;
    for(let k=0;k<2;k++){ const sg=k?1:-1; const sh=[116,102]; const el=[98+sweep*14, 82+sg*(6+16*sweep)]; const hd=[78+sweep*28, 100+sg*(8+22*sweep)]; ln([sh,el,hd], k?GRAY2:GRAY, 6); }
    for(let k=0;k<2;k++){ const sg=k?1:-1; const wave=Math.sin(p+k*0.5)*6; ln([[72,104],[52,104+sg*4+wave],[34,104+sg*5+wave*1.4]], k?GRAY2:GRAY, 6); }
    waves(106,t);
  } else if (variant==='Kickboard_Swimming'){
    rr(124,84,26,12,3,'#60a5fa'); ln([[118,104],[72,102]],GRAY,11); circ(132,78,9,GRAY2);
    ln([[118,98],[124,92],[134,92]],GRAY,6); ln([[118,98],[124,100],[134,96]],GRAY2,6);
    for(let k=0;k<2;k++){ const fy=102+Math.sin(p*3+k*PI)*6; ln([[72,102],[52,fy],[34,fy+2]], k?GRAY2:GRAY, 6); }
    waves(106,t);
  } else { // freestyle
    ln([[116,102],[72,104]],GRAY,11); circ(128,98,9,GRAY2); circ(118,96,3.5,RED);
    for(const off of [0,PI]){ const a=(p+off); const sh=[112,102]; const el=[sh[0]+Math.sin(a)*15, sh[1]+Math.cos(a)*12]; const hd=[el[0]+Math.sin(a+0.4)*14, el[1]+Math.cos(a+0.4)*12]; ln([sh,el,hd], off?GRAY2:GRAY,6); }
    for(let k=0;k<2;k++){ const fy=104+Math.sin(p*3+k*PI)*5; ln([[72,104],[52,fy],[34,fy+2]], k?GRAY2:GRAY, 6); }
    waves(106,t);
  }
}

function rowing(t){ clear('#e8f4fb'); const p=t*PI*2; ctx.fillStyle='#cfe6f3'; ctx.fillRect(0,112,${W},68); waves(112,t);
  const drive=(1-Math.cos(p))/2; const bx=86+drive*3; const hip=[bx-14,104], sh=[hip[0]+4+drive*8,84], hd=[sh[0]+5,68]; 
  ctx.beginPath(); ctx.moveTo(34,120); ctx.quadraticCurveTo(92,132,142,116); ctx.lineTo(138,124); ctx.quadraticCurveTo(92,138,42,128); ctx.closePath(); ctx.fillStyle='#64748b'; ctx.fill();
  ln([hip,[hip[0]+20,110],[hip[0]+30,122]],GRAY,7); ln([hip,sh],GRAY,11); circ(hd[0],hd[1],8,GRAY2);
  const hnd=[sh[0]+14+drive*10, 94-drive*4]; ln([[sh[0]+2,sh[1]+3],[sh[0]+12,92],hnd],GRAY,6);
  ln([hnd,[hnd[0]+14,108],[hnd[0]+34,136]],'#8a6b4a',3); ln([[hnd[0]+6,112],[hnd[0]+34,136]],'#60a5fa',2); circ(sh[0]+2,sh[1]+3,3.6,RED);
}

function fanBike(t){ clear('#f5f7fb'); ground(158); const p=t*PI*2;
  circ(116,134,17,'#cbd5e1'); for(let k=0;k<6;k++){ const a=p+k*PI/3; ln([[116,134],[116+Math.cos(a)*14,134+Math.sin(a)*14]],'#64748b',2); }
  ln([[72,158],[74,104]],'#64748b',4); ln([[112,132],[112,102],[118,86]],'#64748b',4); ln([[105,84],[132,84]],'#475569',4); rr(68,98,18,7,3,'#475569');
  const hip=[78,102], sh=[88,82], hd=[96,66]; ln([[78,102],[70,136],[70,156]],GRAY2,6); ln([hip,sh],GRAY,11); circ(hd[0],hd[1],8.5,GRAY2); ln([[sh[0]+2,sh[1]+2],[102,94],[122,86]],GRAY,6);
  const a=p; const foot=[96+13*Math.cos(a),134+13*Math.sin(a)]; const knee=[(hip[0]+foot[0])/2-7,(hip[1]+foot[1])/2-4]; ln([[hip[0],hip[1]],knee,foot],GRAY,7); circ(knee[0],knee[1],3.2,ORANGE);
  const foot2=[96+13*Math.cos(a+PI),134+13*Math.sin(a+PI)]; const knee2=[(hip[0]+foot2[0])/2-7,(hip[1]+foot2[1])/2-4]; ln([[hip[0],hip[1]],knee2,foot2],GRAY2,7);
  circ(sh[0]+1,sh[1]+2,3.6,RED);
}

function halo(t, ext){ clear('#f7f9fc'); ground(160); const p=t*PI*2;
  ln([[78,158],[82,118]],GRAY,7); ln([[102,158],[98,118]],GRAY2,7); ln([[90,120],[90,88]],GRAY,12); circ(90,64,10,GRAY2);
  let kb;
  if (!ext) { const a=p-PI/2; kb=[90+Math.cos(a)*22, 60+Math.sin(a)*22]; }
  else if (t<0.5) { const a=t*4*PI-PI/2; kb=[90+Math.cos(a)*21, 60+Math.sin(a)*21]; }
  else { const u=(t-0.5)*2; const yy=36-(Math.sin(u*PI)*10); kb=[90,yy]; }
  const shL=[78,88], shR=[102,88];
  ln([shL,[ (shL[0]+kb[0])/2-7, (shL[1]+kb[1])/2 ], [kb[0]-5,kb[1]]], GRAY, 6);
  ln([shR,[ (shR[0]+kb[0])/2+7, (shR[1]+kb[1])/2 ], [kb[0]+5,kb[1]]], GRAY2, 6);
  circ(kb[0],kb[1],6,'#475569'); ctx.beginPath(); ctx.arc(kb[0],kb[1]+2,8,PI*0.15,PI*0.85); ctx.strokeStyle='#475569'; ctx.lineWidth=3; ctx.stroke();
  circ(shL[0],shL[1],4,RED); circ(shR[0],shR[1],4,RED); circ(90,104,4,ORANGE);
}

function overheadTri(t){ clear('#f7f9fc'); ground(160); const p=t*PI*2; const e=(1-Math.cos(p))/2;
  ln([[76,158],[82,118]],GRAY,7); ln([[104,158],[98,118]],GRAY2,7); ln([[90,120],[90,88]],GRAY,12); circ(90,66,10,GRAY2);
  const kb=[90, 56 - e*28]; const elL=[74,58], elR=[106,58];
  ln([[78,88],elL,[kb[0]-5,kb[1]]],GRAY,6); ln([[102,88],elR,[kb[0]+5,kb[1]]],GRAY2,6);
  circ(kb[0],kb[1],6,'#475569'); ctx.beginPath(); ctx.arc(kb[0],kb[1]+2,8,PI*0.15,PI*0.85); ctx.strokeStyle='#475569'; ctx.lineWidth=3; ctx.stroke();
  circ(elL[0],elL[1],3.5,RED); circ(elR[0],elR[1],3.5,RED);
}

const MAP = { Running_Outdoor:()=>drawRunning, Walking_Outdoor:()=>drawRunning, Hiking:()=>drawRunning, Rucking:()=>drawRunning, Sprints:()=>drawRunning, Hill_Sprints:()=>drawRunning, Shuttle_Runs:()=>drawRunning, High_Knees:()=>drawRunning, Butt_Kicks:()=>drawRunning, Aqua_Jogging:()=>drawRunning, Assault_Runner:()=>drawRunning, Jumping_Jacks:()=>drawRunning,
  Shadow_Boxing:()=>shadow, Rowing_On_Water:()=>rowing, Fan_Bike:()=>fanBike,
  Swimming_Freestyle:()=>swim, Swimming_Backstroke:()=>swim, Swimming_Breaststroke:()=>swim, Swimming_Butterfly:()=>swim, Kickboard_Swimming:()=>swim,
  Kettlebell_Halo:()=>halo, Kettlebell_Halo_With_Overhead_Extension:()=>halo, Kettlebell_Overhead_Triceps_Extension:()=>overheadTri };
window.drawFrame = function(id, t){
  const fn = MAP[id]; if (!fn) return;
  const kind = fn();
  if (kind === drawRunning) drawRunning(t, id); else if (kind === swim) swim(t, id); else if (kind === halo) halo(id === 'Kettlebell_Halo_With_Overhead_Extension' ? t : t, id === 'Kettlebell_Halo_With_Overhead_Extension'); else kind(t);
};
</script></body></html>`;

async function main() {
  const manifest = JSON.parse(fs.readFileSync(p(MANIFEST), 'utf8'));
  const db = new DatabaseSync(p('data/krateus-fit.sqlite'), { readOnly: true });
  const catalog = db.prepare('select id, nome_original from exercicios').all();
  const APPROVED = new Set(['Dumbbell_Bicep_Curl', 'Triceps_Pushdown', 'Leg_Press', 'Wide-Grip_Lat_Pulldown']);
  const covered = new Set([...Object.keys(manifest.mappings || {}), ...APPROVED]);
  const fallbackIds = catalog.filter(c => !covered.has(c.id)).map(c => c.id);
  console.log('fallback pendentes:', fallbackIds.length, fallbackIds.join(', '));
  if (!fallbackIds.length) return;

  fs.mkdirSync(p(GIF_DIR), { recursive: true });
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const results = [];
  for (const id of fallbackIds) {
    const dir = path.join(TMP, id.replace(/[^A-Za-z0-9_.-]/g, '_')); fs.mkdirSync(dir, { recursive: true });
    const page = await ctx.newPage();
    await page.setContent(PAGE);
    for (let i = 0; i < FRAMES; i++) {
      const t = i / FRAMES;
      await page.evaluate(([id, t]) => window.drawFrame(id, t), [id, t]);
      await page.screenshot({ path: path.join(dir, 'frame-' + String(i + 1).padStart(2, '0') + '.png') });
    }
    await page.close();
    const outRel = GIF_DIR + '/' + safeFile(id); const outAbs = p(outRel);
    await execFileP('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'frame-%02d.png'), '-filter_complex', '[0:v]split[a][b];[a]palettegen=max_colors=256:stats_mode=full:reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', outAbs]);
    fs.rmSync(dir, { recursive: true, force: true });
    const buf = fs.readFileSync(outAbs); const c = catalog.find(x => x.id === id);
    manifest.mappings[id] = {
      file: outRel, sha256: sha(buf), bytes: buf.length, width: W, height: H,
      probe: { width: W, height: H, frames: FRAMES, frameRate: FPS + '/1', duration: FRAMES / FPS },
      source: 'KRATEUS FIT — animação 2D própria (fallback)', sourceId: id, sourceName: c.nome_original,
      remoteUrl: null, sourcePageUrl: null,
      licenseNote: 'Ilustração vetorial própria gerada localmente para os exercícios sem mídia na internet', attribution: ATTRIB,
      match: 'fallback-animation', score: null, similarity: null, catalogMuscles: { p: db.prepare('select musculo from musculos where id=? and papel=?').all(id, 'Principal').map(x => x.musculo), s: db.prepare('select musculo from musculos where id=? and papel=?').all(id, 'Secundário').map(x => x.musculo) },
    };
    results.push({ id, bytes: buf.length, sha256: sha(buf) });
    console.log('gerado fallback', id, buf.length);
  }
  await browser.close();

  manifest.generatedAt = new Date().toISOString();
  manifest.counts = {
    ...manifest.counts,
    downloaded: Object.keys(manifest.mappings).length,
    stillPair: Object.values(manifest.mappings).filter(m => m.match === 'still-pair-gif').length,
    fallback: Object.values(manifest.mappings).filter(m => m.match === 'fallback-animation').length,
    unmatched: catalog.length - APPROVED.size - Object.keys(manifest.mappings).length + (manifest.mappings.Leg_Press?.overrideApproved ? 1 : 0),
  };
  fs.writeFileSync(p(MANIFEST), JSON.stringify(manifest, null, 1), 'utf8');
  fs.writeFileSync(p(REPORT), JSON.stringify({ generatedAt: manifest.generatedAt, counts: manifest.counts, results }, null, 2), 'utf8');

  // CSV
  const csvText = fs.readFileSync(p(CSV_PATH), 'utf8').replace(/^\uFEFF/, '');
  const lines = csvText.split(/\r?\n/).filter(Boolean); const header = parseCsvLine(lines[0]);
  const rows = lines.slice(1).map(parseCsvLine); const col = Object.fromEntries(header.map((h, i) => [h, i]));
  const byRow = Object.fromEntries(rows.map(r => [r[col.ID], r]));
  for (const r of results) {
    const m = manifest.mappings[r.id]; const row = byRow[r.id]; if (!row) continue;
    row[col['Animação']] = 'Disponível';
    row[col['Origem']] = 'Animação 2D própria (fallback para exercício sem mídia na internet)';
    row[col['Licença']] = 'Ilustração própria do KRATEUS FIT (fallback local)';
    row[col['Atribuição']] = ATTRIB;
    row[col['Restrições comerciais']] = 'Sem restrição de terceiros (ilustração própria)';
    row[col['Arquivo']] = m.file; row[col['SHA-256']] = m.sha256;
    row[col['Correspondência']] = 'Sem mídia na internet; animação vetorial própria em 20 quadros/10 fps (2 s, loop)';
    row[col['Revisão técnica']] = 'Pendente';
    row[col['Pendências']] = 'Fallback de ilustração própria (não é GIF de terceiros); revisão profissional pendente';
  }
  fs.writeFileSync(p(CSV_PATH), '\uFEFF' + [header.map(csvCell).join(';'), ...rows.map(r => r.map(csvCell).join(';'))].join('\r\n') + '\r\n', 'utf8');
  console.log('OK', JSON.stringify(manifest.counts));
}
main().catch(e => { console.error('ERRO', e); process.exit(1); });
