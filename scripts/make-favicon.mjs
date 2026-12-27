// Gera o favicon do KRATEUS FIT (SVG, PNGs e ICO) na identidade navy/laranja.
// Uso: node scripts/make-favicon.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'assets/brand');
fs.mkdirSync(outDir, { recursive: true });

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#102a52"/>
      <stop offset="1" stop-color="#02091a"/>
    </linearGradient>
  </defs>
  <rect width="256" height="256" rx="56" fill="url(#bg)"/>
  <g fill="none" stroke="#ff931e" stroke-width="34" stroke-linecap="round" stroke-linejoin="round">
    <path d="M84 64v128"/>
    <path d="M100 130 184 64"/>
    <path d="M100 130 190 192"/>
  </g>
</svg>
`;
fs.writeFileSync(path.join(outDir, 'favicon.svg'), SVG);

const BG_TOP = [16, 42, 82], BG_BOTTOM = [2, 9, 26], ACCENT = [255, 147, 30];
const STROKES = [[84, 64, 84, 192], [100, 130, 184, 64], [100, 130, 190, 192]];
const clamp = v => Math.max(0, Math.min(1, v));

function roundRectDistance(x, y, r) {
  const qx = Math.abs(x - 128) - (128 - r), qy = Math.abs(y - 128) - (128 - r);
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
}
function segmentDistance(px, py, [ax, ay, bx, by]) {
  const vx = bx - ax, vy = by - ay;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}
function renderPng(size, solid = false) {
  const png = new PNG({ width: size, height: size });
  const scale = size / 256, px = 1 / scale;
  const kHalf = 17;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const ix = (x + 0.5) / scale, iy = (y + 0.5) / scale;
    const bgAlpha = solid ? 1 : clamp(0.5 - roundRectDistance(ix, iy, 56) / px);
    const g = clamp((ix + iy) / 512);
    let r = BG_TOP[0] * (1 - g) + BG_BOTTOM[0] * g;
    let gr = BG_TOP[1] * (1 - g) + BG_BOTTOM[1] * g;
    let b = BG_TOP[2] * (1 - g) + BG_BOTTOM[2] * g;
    let kAlpha = 0;
    for (const s of STROKES) kAlpha = Math.max(kAlpha, clamp(0.5 - (segmentDistance(ix, iy, s) - kHalf) / px));
    if (kAlpha > 0) {
      r = Math.round(r * (1 - kAlpha) + ACCENT[0] * kAlpha);
      gr = Math.round(gr * (1 - kAlpha) + ACCENT[1] * kAlpha);
      b = Math.round(b * (1 - kAlpha) + ACCENT[2] * kAlpha);
    }
    const i = (y * size + x) * 4;
    png.data[i] = Math.round(r); png.data[i + 1] = Math.round(gr); png.data[i + 2] = Math.round(b);
    png.data[i + 3] = Math.round(bgAlpha * 255);
  }
  return PNG.sync.write(png);
}
function makeIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(entries.length, 4);
  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + dir.length;
  entries.forEach((e, i) => {
    const b = i * 16;
    dir[b] = e.size >= 256 ? 0 : e.size; dir[b + 1] = e.size >= 256 ? 0 : e.size;
    dir[b + 2] = 0; dir[b + 3] = 0;
    dir.writeUInt16LE(1, b + 4); dir.writeUInt16LE(32, b + 6);
    dir.writeUInt32LE(e.png.length, b + 8); dir.writeUInt32LE(offset, b + 12);
    offset += e.png.length;
  });
  return Buffer.concat([header, dir, ...entries.map(e => e.png)]);
}

const outputs = {
  'favicon-32.png': renderPng(32),
  'favicon-192.png': renderPng(192),
  'apple-touch-icon.png': renderPng(180, true),
  'favicon.ico': makeIco([16, 32, 48].map(size => ({ size, png: renderPng(size) }))),
  'favicon.svg': Buffer.from(SVG, 'utf8'),
};
for (const [name, buf] of Object.entries(outputs)) fs.writeFileSync(path.join(outDir, name), buf);
console.log('Favicon gerado em assets/brand/: ' + Object.keys(outputs).join(', '));
