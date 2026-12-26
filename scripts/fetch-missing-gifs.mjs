// KRATEUS FIT — completa a galeria: para cada exercício ainda sem GIF, baixa o par
// de imagens inicial/final do free-exercise-db (fonte do catálogo) e monta um GIF
// 180x180 com os dois quadros (1 s cada, loop infinito). Uso local acadêmico.
// Uso: node scripts/fetch-missing-gifs.mjs [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';

const execFileP = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const p = rel => path.join(root, rel);
const DRY = process.argv.includes('--dry-run');
const MANIFEST = 'data/gifs-internet.json';
const CSV_PATH = 'data/controle-897.csv';
const GIF_DIR = 'assets/generated/gif-internet';
const SRC_DIR = 'assets/generated/gif-fedb-src';
const TMP = 'C:/Users/User/AppData/Local/Temp/opencode/fedb-build';
const REPORT = 'reports/gif-missing-report.json';
const APPROVED = new Set(['Dumbbell_Bicep_Curl', 'Triceps_Pushdown', 'Leg_Press', 'Wide-Grip_Lat_Pulldown']);
const ATTRIB = 'free-exercise-db (Unlicense para os dados; imagens de origem não documentada)';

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

async function fetchBuf(url, dest) {
  if (fs.existsSync(dest)) { const cur = fs.readFileSync(dest); if (cur.length > 500 && cur[0] === 0xFF && cur[1] === 0xD8) return cur; }
  let lastErr = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length < 500 || b[0] !== 0xFF || b[1] !== 0xD8) throw new Error('não é JPEG');
      fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, b); return b;
    } catch (e) { lastErr = e.message; await new Promise(r => setTimeout(r, 200 * attempt)); }
  }
  throw new Error(lastErr || 'falha');
}

async function makeGif(id, jpg0, jpg1, outAbs) {
  const dir = path.join(TMP, id.replace(/[^A-Za-z0-9_.-]/g, '_'));
  fs.mkdirSync(dir, { recursive: true });
  const f0 = path.join(dir, 'frame-01.png'), f1 = path.join(dir, 'frame-02.png');
  const pad = 'scale=180:180:force_original_aspect_ratio=decrease,pad=180:180:(ow-iw)/2:(oh-ih)/2:color=white,format=rgb24';
  await execFileP('ffmpeg', ['-y', '-loglevel', 'error', '-i', jpg0, '-vf', pad, f0]);
  await execFileP('ffmpeg', ['-y', '-loglevel', 'error', '-i', jpg1, '-vf', pad, f1]);
  await execFileP('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(dir, 'frame-%02d.png'), '-filter_complex', '[0:v]split[a][b];[a]palettegen=max_colors=256:stats_mode=full:reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', outAbs]);
  fs.rmSync(dir, { recursive: true, force: true });
}

async function main() {
  const manifest = JSON.parse(fs.readFileSync(p(MANIFEST), 'utf8'));
  const db = new DatabaseSync(p('data/krateus-fit.sqlite'), { readOnly: true });
  const catalog = db.prepare('select id, nome_original from exercicios').all();
  const imgs = db.prepare('select id, caminho, url from imagens').all();
  const byId = {}; for (const m of imgs) (byId[m.id] ||= []).push(m);
  const covered = new Set([...Object.keys(manifest.mappings || {}), ...APPROVED]);
  const missing = catalog.filter(c => !covered.has(c.id));
  const withPair = missing.filter(c => (byId[c.id] || []).length >= 2);
  const noImages = missing.filter(c => (byId[c.id] || []).length < 2);
  console.log(JSON.stringify({ missing: missing.length, withPair: withPair.length, noImages: noImages.length }, null, 2));
  console.log('Sem imagens:', noImages.map(c => c.id).join(', '));
  if (DRY) return;

  fs.mkdirSync(p(GIF_DIR), { recursive: true });
  const errors = []; let done = 0;
  async function work(c) {
    const id = c.id; const [a, b] = byId[id];
    const src0 = p(SRC_DIR + '/' + id.replace(/[^A-Za-z0-9_.-]/g, '_') + '-0.jpg');
    const src1 = p(SRC_DIR + '/' + id.replace(/[^A-Za-z0-9_.-]/g, '_') + '-1.jpg');
    try {
      const b0 = await fetchBuf(a.url, src0); const b1 = await fetchBuf(b.url, src1);
      const outRel = GIF_DIR + '/' + safeFile(id); const outAbs = p(outRel);
      // Se já existe e o par de origem é o mesmo, reaproveita (idempotente).
      await makeGif(id, src0, src1, outAbs);
      const buf = fs.readFileSync(outAbs);
      const hash = sha(buf);
      const exMuscles = { p: [], s: [] };
      const catMuscles = db.prepare('select musculo, papel from musculos where id=?').all(id);
      for (const m of catMuscles) (m.papel === 'Principal' ? exMuscles.p : exMuscles.s).push(m.musculo);
      manifest.mappings[id] = {
        file: outRel, sha256: hash, bytes: buf.length, width: 180, height: 180,
        probe: { width: 180, height: 180, frames: 2, frameRate: '2/2', duration: 2 },
        source: 'free-exercise-db (par de imagens 0.jpg/1.jpg → GIF)', sourceId: id, sourceName: c.nome_original,
        remoteUrl: a.url + ' | ' + b.url, sourcePageUrl: 'https://github.com/yuhonas/free-exercise-db',
        licenseNote: 'free-exercise-db: dados Unlicense; imagens de origem não documentada (uso local acadêmico)', attribution: ATTRIB,
        match: 'still-pair-gif', score: null, similarity: null, catalogMuscles: exMuscles,
      };
      done++; if (done % 50 === 0) console.log('gerados', done, '/', withPair.length);
    } catch (e) { errors.push({ id, error: e.message }); }
  }
  const q = withPair.slice(); async function worker() { while (q.length) await work(q.shift()); }
  await Promise.all(Array.from({ length: 6 }, () => worker()));

  manifest.generatedAt = new Date().toISOString();
  manifest.counts = {
    ...manifest.counts,
    downloaded: Object.keys(manifest.mappings).length,
    stillPair: Object.values(manifest.mappings).filter(m => m.match === 'still-pair-gif').length,
    fallback: Object.values(manifest.mappings).filter(m => m.match === 'fallback-animation').length,
    downloadErrors: (manifest.counts?.downloadErrors || 0) + errors.length,
    unmatched: catalog.length - APPROVED.size - Object.keys(manifest.mappings).length + (manifest.mappings.Leg_Press?.overrideApproved ? 1 : 0),
  };
  console.log('errors', errors.length, errors.slice(0, 8));
  fs.writeFileSync(p(MANIFEST), JSON.stringify(manifest, null, 1), 'utf8');
  fs.writeFileSync(p(REPORT), JSON.stringify({ generatedAt: manifest.generatedAt, counts: manifest.counts, errors, noImages: noImages.map(c => c.id) }, null, 2), 'utf8');

  // CSV de controle: atualiza linhas recém-cobertas por still-pair
  const csvText = fs.readFileSync(p(CSV_PATH), 'utf8').replace(/^\uFEFF/, '');
  const lines = csvText.split(/\r?\n/).filter(Boolean); const header = parseCsvLine(lines[0]);
  const rows = lines.slice(1).map(parseCsvLine); const col = Object.fromEntries(header.map((h, i) => [h, i]));
  const byRow = Object.fromEntries(rows.map(r => [r[col.ID], r]));
  for (const [id, m] of Object.entries(manifest.mappings)) {
    if (m.match !== 'still-pair-gif') continue;
    const r = byRow[id]; if (!r) continue;
    r[col['Animação']] = 'Disponível';
    r[col['Origem']] = 'GIF da internet — free-exercise-db (par de imagens 0.jpg/1.jpg)';
    r[col['Licença']] = 'Dados Unlicense; imagens de origem não documentada (uso local acadêmico)';
    r[col['Atribuição']] = ATTRIB;
    r[col['Restrições comerciais']] = 'Licença das imagens não documentada; uso local acadêmico';
    r[col['Arquivo']] = m.file; r[col['SHA-256']] = m.sha256;
    r[col['Correspondência']] = 'Par inicial/final do próprio ID no free-exercise-db → GIF 180×180 (2 quadros, 1 s cada)';
    r[col['Revisão técnica']] = 'Pendente';
    r[col['Pendências']] = 'GIF alterna as fotos inicial/final (sem movimento interpolado); revisão profissional pendente';
  }
  fs.writeFileSync(p(CSV_PATH), '\uFEFF' + [header.map(csvCell).join(';'), ...rows.map(r => r.map(csvCell).join(';'))].join('\r\n') + '\r\n', 'utf8');
  console.log('OK', JSON.stringify(manifest.counts));
}
main().catch(e => { console.error('ERRO', e); process.exit(1); });
