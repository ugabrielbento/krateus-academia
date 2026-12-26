// Extrai os 6 GIFs originais (4 exercícios aprovados) da v15 sem recodificar.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { extractMotionAssets, readSourceHtml } from './lib/catalog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'assets/originals/gifs');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(path.join(root, 'reports'), { recursive: true });

const assets = extractMotionAssets(readSourceHtml());
const results = [];
for (const asset of assets) {
  const target = path.join(outDir, asset.file);
  fs.writeFileSync(target, asset.buffer);
  const probe = spawnSync('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0', '-count_frames',
    '-show_entries', 'stream=codec_name,width,height,nb_read_frames,avg_frame_rate',
    '-of', 'json', target,
  ], { encoding: 'utf8' });
  let meta = null;
  try { meta = JSON.parse(probe.stdout).streams?.[0] ?? null; } catch { /* relatado abaixo */ }
  const decode = spawnSync('ffmpeg', ['-v', 'error', '-i', target, '-f', 'null', '-'], { encoding: 'utf8' });
  results.push({
    id: asset.id,
    variant: asset.variant,
    file: `assets/originals/gifs/${asset.file}`,
    source: `v15 embutido (${asset.source}[${asset.index}])`,
    bytes: asset.bytes,
    sha256: asset.sha256,
    ffprobe: meta,
    decodeOk: decode.status === 0 && !decode.stderr.trim(),
    decodeError: decode.status === 0 ? '' : (decode.stderr.trim() || `ffmpeg exit ${decode.status}`),
    probeOk: probe.status === 0 && !!meta,
  });
}

const report = {
  extractedAt: new Date().toISOString(),
  note: 'Arquivos originais preservados byte a byte. Licença de redistribuição não documentada nas fontes recebidas.',
  exerciseCount: new Set(results.map(r => r.id)).size,
  fileCount: results.length,
  allDecodeOk: results.every(r => r.decodeOk),
  allProbeOk: results.every(r => r.probeOk),
  files: results,
};
fs.writeFileSync(path.join(root, 'reports/media-original.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ exerciseCount: report.exerciseCount, fileCount: report.fileCount, allDecodeOk: report.allDecodeOk, details: results.map(r => ({ file: path.basename(r.file), bytes: r.bytes, frames: r.ffprobe?.nb_read_frames, size: r.ffprobe ? `${r.ffprobe.width}x${r.ffprobe.height}` : null, decodeOk: r.decodeOk })) }, null, 2));
if (!report.allDecodeOk || !report.allProbeOk) process.exit(1);
