// Testes unitários/integração de dados, sem navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseCsv } from '../scripts/lib/catalog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');

test('build v15.1: patches aplicados e saída presente', () => {
  const build = readJson('reports/build.json');
  assert.equal(build.output, 'dist/KRATEUS-FIT-v15.1.html');
  assert.equal(build.sourceSha256, '4bdc5764e6567ac2ee4be03728234204d7b81d87de14f915c3240c78dd8cf031');
  assert.ok(build.patches.includes('falta-so-apos-inicio-do-plano'));
  assert.ok(build.patches.includes('migracao-aditiva-kfsetsV8'));
  assert.equal(sha256(build.output), build.outputSha256);
  const html = fs.readFileSync(path.join(root, build.output), 'utf8');
  assert.match(html, /Versão 15\.1/);
  assert.match(html, /state\.startedOn&&k>=state\.startedOn\?'absent'/);
  assert.doesNotMatch(html, /k<today\?'absent'/);
});

test('auditoria: 897 IDs conferem entre CSV, catálogo v15 e SQLite', () => {
  const audit = readJson('reports/auditoria-897.json');
  assert.equal(audit.integrity.ok, true, JSON.stringify(audit.integrity.problems));
  assert.equal(audit.counts.csv, 897);
  assert.equal(audit.counts.v15Catalog, 897);
  assert.equal(audit.counts.sqliteExercises, 897);
  assert.equal(audit.counts.approvedAnimationExercises, 4);
  assert.equal(audit.counts.approvedAnimationFiles, 6);
  assert.equal(audit.counts.withoutAnyApprovedAnimation, 893);
  assert.deepEqual(audit.csvAnimationStatus, { 'A produzir': 883, 'A produzir em 2D': 10, 'Disponível': 4 });
  assert.equal(audit.gaps ? audit.gaps.length : audit.catalogGaps.length, 2);
  assert.deepEqual(audit.missingImageIds.length, 24);
  assert.equal(audit.counts.sqliteImageRows, 1746);
});

test('controle individual: 897 linhas, 4 com arquivo/hash reais e 6 arquivos válidos', () => {
  const rows = parseCsv(fs.readFileSync(path.join(root, 'data/controle-897.csv'), 'utf8'));
  assert.equal(rows.length, 897);
  assert.equal(new Set(rows.map(r => r.ID)).size, 897);
  assert.equal(rows[0]['Exercício'], 'Abdominal parcial a ¾');
  const available = rows.filter(r => r.Arquivo);
  assert.equal(available.length, 4);
  assert.deepEqual(available.map(r => r.ID).sort(), ['Dumbbell_Bicep_Curl', 'Leg_Press', 'Triceps_Pushdown', 'Wide-Grip_Lat_Pulldown']);
  for (const row of available) {
    assert.match(row.Animação, /Disponível/);
    assert.equal(row['Revisão técnica'], 'Pendente');
    assert.match(row['Licença'], /Não documentada/);
    const files = row.Arquivo.split(' | ');
    const hashes = row['SHA-256'].split(' | ');
    assert.equal(files.length, hashes.length);
    for (let i = 0; i < files.length; i++) {
      assert.ok(fs.existsSync(path.join(root, files[i])), `arquivo ausente: ${files[i]}`);
      assert.equal(sha256(files[i]), hashes[i], `hash divergente: ${files[i]}`);
    }
  }
  assert.equal(rows.filter(r => !r.Arquivo).length, 893);
  assert.ok(rows.filter(r => !r.Arquivo).every(r => r['Pendências'].includes('Animação 2D não produzida')));
});

test('mídia original: 6 GIFs 352x352, 12 quadros, decodificação ok', () => {
  const media = readJson('reports/media-original.json');
  assert.equal(media.exerciseCount, 4);
  assert.equal(media.fileCount, 6);
  assert.equal(media.allDecodeOk, true);
  assert.equal(media.allProbeOk, true);
  for (const f of media.files) {
    assert.equal(f.ffprobe.width, 352);
    assert.equal(f.ffprobe.height, 352);
    assert.equal(Number(f.ffprobe.nb_read_frames), 12);
    assert.equal(f.sha256, sha256(f.file));
  }
});

test('rascunho Blender Grease Pencil: 12 quadros PNG e GIF válidos', () => {
  const draft = 'assets/generated/arm-circles/arm-circles-draft.gif';
  assert.ok(fs.existsSync(path.join(root, draft)), 'GIF de rascunho não encontrado');
  const frames = path.join(root, 'blender/arm-circles-draft/frames');
  const pngs = fs.readdirSync(frames).filter(n => /^frame_\d{4}\.png$/.test(n));
  assert.equal(pngs.length, 12);
  assert.ok(fs.existsSync(path.join(root, 'blender/arm-circles-draft/arm-circles-draft.blend')));
  const report = readJson('reports/blender-mcp-test.json');
  assert.equal(report.addonStatus.blenderVersion, '5.3.1');
  assert.equal(report.addonStatus.protocolVersion, 23);
  assert.equal(report.greasePencil.generatedFrames, 12);
  assert.equal(report.greasePencil.gifSha256, sha256(draft));
});
