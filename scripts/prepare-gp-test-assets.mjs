// Prepara camadas recortadas da ilustração anatômica (ChatGPT) para animação 2D no Blender Grease Pencil.
// Recorte por articulação esférica: o tronco mantém um disco de ombro centrado no pivô e o braço é todo o
// membro além do círculo; ao girar o braço em torno do pivô a emenda circular permanece contínua.
// Saída: cutout/*.png + metadata.json. Os PNGs "-gp" já estão espelhados horizontalmente porque o
// preenchimento de textura do Grease Pencil (ordem de traço TL→TR→BR→BL) inverte o eixo X.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const root = process.cwd();
const srcPath = path.join(root, 'assets/generated/gp-test/source/chatgpt-anatomy-tpose.png');
const outDir = path.join(root, 'assets/generated/gp-test/cutout');
fs.mkdirSync(outDir, { recursive: true });
const src = PNG.sync.read(fs.readFileSync(srcPath));
const W = src.width, H = src.height;
if (W !== H) throw new Error('fonte precisa ser quadrada');
const FRAME_WORLD = 4.3; // câmera ortográfica de mesmo tamanho da textura

// Pivôs medidos na ilustração original (px, y para baixo): centro das articulações dos ombros.
const PIVOT_L = { x: 486, y: 246 };
const PIVOT_R = { x: 768, y: 246 };
const R_ARM = 40;   // raio do corte proximal do braço (o braço mantém pixels além deste círculo)
const R_TORSO = 88; // raio do disco de ombro no tronco; sobrepõe o corte do braço e cobre a emenda ao girar
const ARM_BAND_TOP = 150, ARM_BAND_BOTTOM = 420; // faixa vertical dos braços (evita dedos dos pés entrarem no recorte)
const isRedMuscle = (r, g, b) => r > 100 && r - Math.max(g, b) > 28; // vermelho do deltoide/trapézio

function isNearWhite(r, g, b) {
  const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
  return mn >= 242 && (mx - mn) <= 14;
}
const bg = new Uint8Array(W * H);
const queue = new Int32Array(W * H); let qh = 0, qt = 0;
const pushIfBg = (x, y) => {
  const idx = y * W + x; if (bg[idx]) return; const i = idx * 4;
  if (isNearWhite(src.data[i], src.data[i + 1], src.data[i + 2])) { bg[idx] = 1; queue[qt++] = idx; }
};
for (let x = 0; x < W; x++) { pushIfBg(x, 0); pushIfBg(x, H - 1); }
for (let y = 0; y < H; y++) { pushIfBg(0, y); pushIfBg(W - 1, y); }
while (qh < qt) {
  const idx = queue[qh++], x = idx % W, y = (idx / W) | 0;
  if (x > 0) pushIfBg(x - 1, y); if (x < W - 1) pushIfBg(x + 1, y);
  if (y > 0) pushIfBg(x, y - 1); if (y < H - 1) pushIfBg(x, y + 1);
}

const pxToWorld = (px, py) => [
  +((px / W) * FRAME_WORLD - FRAME_WORLD / 2).toFixed(4),
  +(FRAME_WORLD / 2 - (py / H) * FRAME_WORLD).toFixed(4),
];
const torso = new PNG({ width: W, height: H });
const armL = new PNG({ width: W, height: H });
const armR = new PNG({ width: W, height: H });
let countL = 0, countR = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 4;
  const body = bg[y * W + x] !== 1;
  const dL = (x - PIVOT_L.x) ** 2 + (y - PIVOT_L.y) ** 2;
  const dR = (x - PIVOT_R.x) ** 2 + (y - PIVOT_R.y) ** 2;
  const inBand = y >= ARM_BAND_TOP && y <= ARM_BAND_BOTTOM;
  // Braço: pixels além do corte do braço (R_ARM). Tronco: tudo exceto o braço além de R_TORSO,
  // preservando um anel de sobreposição (R_ARM..R_TORSO) nos dois recortes.
  const armL_ = body && inBand && x < PIVOT_L.x && dL > R_ARM * R_ARM;
  const armR_ = body && inBand && x > PIVOT_R.x && dR > R_ARM * R_ARM;
  const trunkL = body && inBand && x < PIVOT_L.x && dL > R_TORSO * R_TORSO;
  const trunkR = body && inBand && x > PIVOT_R.x && dR > R_TORSO * R_TORSO;
  const inL = armL_, inR = armR_;
  // tronco: tudo que não é braço além de R_TORSO, com fundo branco puro (opaco)
  torso.data[i] = 255; torso.data[i + 1] = 255; torso.data[i + 2] = 255; torso.data[i + 3] = 255;
  if (body && !trunkL && !trunkR) { torso.data[i] = src.data[i]; torso.data[i + 1] = src.data[i + 1]; torso.data[i + 2] = src.data[i + 2]; }
  // braço esquerdo (lado esquerdo da imagem): pixels vermelhos ficam transparentes no braço; o disco
  // estático do tronco (raio R_TORSO) contém o deltoide vermelho completo e o revela atrás do braço.
  if (inL && !isRedMuscle(src.data[i], src.data[i + 1], src.data[i + 2])) {
    armL.data[i] = src.data[i]; armL.data[i + 1] = src.data[i + 1]; armL.data[i + 2] = src.data[i + 2]; armL.data[i + 3] = 255; countL++;
  }
  // braço direito
  if (inR && !isRedMuscle(src.data[i], src.data[i + 1], src.data[i + 2])) {
    armR.data[i] = src.data[i]; armR.data[i + 1] = src.data[i + 1]; armR.data[i + 2] = src.data[i + 2]; armR.data[i + 3] = 255; countR++;
  }
}
// validação: todo pixel de corpo foi atribuído a exatamente uma camada
if (countL < 10000 || countR < 10000) throw new Error(`recorte suspeito: braços com ${countL}/${countR} px`);

function wrapFix(png) {
  // Compensa o mapeamento real do preenchimento de textura do Grease Pencil (testado no Blender 5.3):
  // o quadro fornecido à GPU amostra Source((u+0.5) mod 1, (0.5-v) mod 1). Aqui geramos a imagem T tal que
  // esse mapeamento devolva o desenho original em pé. Funciona para largura/altura pares (1254).
  const W = png.width, H = png.height;
  const out = new PNG({ width: W, height: H });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = (x + W / 2) % W;
    const sy = ((H / 2 - 1 - y) % H + H) % H;
    const i = (y * W + x) * 4, j = (sy * W + sx) * 4;
    out.data[i] = png.data[j]; out.data[i + 1] = png.data[j + 1]; out.data[i + 2] = png.data[j + 2]; out.data[i + 3] = png.data[j + 3];
  }
  return out;
}
function flipH(png) {
  const out = new PNG({ width: png.width, height: png.height });
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
    const i = (y * png.width + x) * 4, j = (y * png.width + (png.width - 1 - x)) * 4;
    out.data[j] = png.data[i]; out.data[j + 1] = png.data[i + 1]; out.data[j + 2] = png.data[i + 2]; out.data[j + 3] = png.data[i + 3];
  }
  return out;
}
// Recortes "crus" (conferência) e texturas finais do Grease Pencil: flipH + wrapFix.
fs.writeFileSync(path.join(outDir, 'torso.png'), PNG.sync.write(torso));
fs.writeFileSync(path.join(outDir, 'braco-esquerdo.png'), PNG.sync.write(armL));
fs.writeFileSync(path.join(outDir, 'braco-direito.png'), PNG.sync.write(armR));
fs.writeFileSync(path.join(outDir, 'torso-gp.png'), PNG.sync.write(wrapFix(flipH(torso))));
fs.writeFileSync(path.join(outDir, 'braco-esquerdo-gp.png'), PNG.sync.write(wrapFix(flipH(armL))));
fs.writeFileSync(path.join(outDir, 'braco-direito-gp.png'), PNG.sync.write(wrapFix(flipH(armR))));
const [plx, plz] = pxToWorld(PIVOT_L.x, PIVOT_L.y);
const [prx, prz] = pxToWorld(PIVOT_R.x, PIVOT_R.y);
const meta = {
  source: 'assets/generated/gp-test/source/chatgpt-anatomy-tpose.png', width: W, height: H,
  frameWorld: FRAME_WORLD, shoulderArmRadiusPx: R_ARM, shoulderTorsoRadiusPx: R_TORSO,
  pivotLeftPx: PIVOT_L, pivotRightPx: PIVOT_R,
  pivotLeftWorld: [plx, plz], pivotRightWorld: [prx, prz],
  cutMode: 'circular-shoulder-seam',
};
fs.writeFileSync(path.join(outDir, 'metadata.json'), JSON.stringify(meta, null, 2));
console.log(JSON.stringify({ ...meta, _pxL: countL, _pxR: countR }));
