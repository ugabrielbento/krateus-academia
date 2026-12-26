// Auditoria real do catálogo de 897 exercícios: CSV x v15 x SQLite x mídia extraída.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import {
  ORIGINAL, extractCatalog, extractMotionAssets, parseCsv, readSourceHtml, sha256, toCsv,
} from './lib/catalog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = rel => path.join(root, rel);
const csvRows = parseCsv(fs.readFileSync(p(ORIGINAL.csv), 'utf8'));
const originalRows = csvRows;
const html = readSourceHtml();
const catalog = extractCatalog(html);
const assets = extractMotionAssets(html);
const db = new DatabaseSync(p(ORIGINAL.sqlite), { readOnly: true });

const splitNames = s => (s || '').split(',').map(x => x.trim()).filter(Boolean);
const sorted = a => [...a].sort((x, y) => x.localeCompare(y, 'pt-BR'));
const sameSet = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const byId = list => new Map(list.map(r => [r.id ?? r.ID, r]));

const cById = byId(csvRows);
const kById = byId(catalog);
const sqliteExercises = db.prepare('SELECT id,nome_pt,equipamento,revisao_tecnica FROM exercicios').all();
const eById = byId(sqliteExercises);
const sqliteMuscles = db.prepare('SELECT id,musculo,papel FROM musculos').all();
const musclesById = new Map();
for (const row of sqliteMuscles) {
  if (!musclesById.has(row.id)) musclesById.set(row.id, { Principal: [], Secundário: [] });
  if (row.papel === 'Principal' || row.papel === 'Secundário') musclesById.get(row.id)[row.papel].push(row.musculo);
}
const alertsById = new Map();
for (const a of db.prepare('SELECT id,motivo FROM alertas').all()) {
  if (!alertsById.has(a.id)) alertsById.set(a.id, []);
  alertsById.get(a.id).push(a.motivo);
}
const imagesById = new Map();
for (const img of db.prepare('SELECT id,caminho FROM imagens').all()) {
  if (!imagesById.has(img.id)) imagesById.set(img.id, []);
  imagesById.get(img.id).push(img.caminho);
}
const instEn = new Map(db.prepare('SELECT id,COUNT(*) n FROM instrucoes GROUP BY id').all().map(r => [r.id, r.n]));
const instPt = new Map(db.prepare('SELECT id,COUNT(*) n FROM instrucoes_pt GROUP BY id').all().map(r => [r.id, r.n]));

const problems = [];
const gaps = [];
const add = (kind, id, detail) => problems.push({ kind, id, detail });

const idsCsv = new Set(csvRows.map(r => r.ID));
const idsCat = new Set(catalog.map(r => r.id));
const idsSql = new Set(sqliteExercises.map(r => r.id));
if (csvRows.length !== 897) add('csv.count', '*', `esperado 897, obtido ${csvRows.length}`);
if (catalog.length !== 897) add('v15.catalog.count', '*', `esperado 897, obtido ${catalog.length}`);
if (sqliteExercises.length !== 897) add('sqlite.exercicios.count', '*', `esperado 897, obtido ${sqliteExercises.length}`);
if (idsCsv.size !== csvRows.length) add('csv.duplicate-ids', '*', `IDs únicos: ${idsCsv.size}`);
for (const id of idsCsv) {
  if (!idsCat.has(id)) add('v15.missing', id, 'ID do CSV ausente no catálogo da v15');
  if (!idsSql.has(id)) add('sqlite.missing', id, 'ID do CSV ausente no SQLite');
}

let metadataMismatches = 0;
for (const row of csvRows) {
  const id = row.ID;
  const cat = kById.get(id);
  const sql = eById.get(id);
  if (cat) {
    if (row['Exercício'].trim() !== cat.n) add('nome.csv-v15', id, `${row['Exercício']} != ${cat.n}`);
    if (row.Equipamento.trim() !== cat.t[0]) add('equipamento.csv-v15', id, `${row.Equipamento} != ${cat.t[0]}`);
    if (!sameSet(splitNames(row['Músculos principais']), cat.m || [])) add('musculos-principais.csv-v15', id, `${row['Músculos principais']} != ${(cat.m || []).join(', ')}`);
    if (!sameSet(splitNames(row['Músculos secundários']), cat.s || [])) add('musculos-secundarios.csv-v15', id, `${row['Músculos secundários']} != ${(cat.s || []).join(', ')}`);
  }
  if (sql) {
    if (row['Exercício'].trim() !== sql.nome_pt) add('nome.csv-sqlite', id, `${row['Exercício']} != ${sql.nome_pt}`);
    if (row.Equipamento.trim() !== sql.equipamento) add('equipamento.csv-sqlite', id, `${row.Equipamento} != ${sql.equipamento}`);
  }
  const m = musclesById.get(id) || { Principal: [], Secundário: [] };
  if (!sameSet(splitNames(row['Músculos principais']), m.Principal)) add('musculos-principais.csv-sqlite', id, `${row['Músculos principais']} != ${m.Principal.join(', ')}`);
  if (!sameSet(splitNames(row['Músculos secundários']), m.Secundário)) add('musculos-secundarios.csv-sqlite', id, `${row['Músculos secundários']} != ${m.Secundário.join(', ')}`);
  if ((instPt.get(id) || 0) === 0) gaps.push({ kind: 'instrucoes-pt.ausente', id, detail: 'Sem instruções em português no SQLite' });
  if ((instEn.get(id) || 0) === 0) gaps.push({ kind: 'instrucoes-en.ausente', id, detail: 'Sem instruções em inglês no SQLite; não há fonte para traduzir sem inventar' });
}

// Mapeia mídia aprovada para o controle individual.
const assetsById = new Map();
for (const a of assets) {
  if (!assetsById.has(a.id)) assetsById.set(a.id, []);
  assetsById.get(a.id).push(a);
}
const assetFiles = new Set(assets.map(a => a.file));
const originalCsvById = new Map(originalRows.map(r => [r.ID, r]));
const controlColumns = [
  'ID', 'Exercício', 'Equipamento', 'Músculos principais', 'Músculos secundários', 'Animação',
  'Origem', 'Licença', 'Atribuição', 'Restrições comerciais', 'Arquivo', 'SHA-256',
  'Correspondência', 'Revisão técnica', 'Pendências',
];
const controlRows = csvRows.map(row => {
  const id = row.ID;
  const files = assetsById.get(id) || [];
  const original = originalCsvById.get(id);
  const available = row['Animação'] === 'Disponível';
  const alertList = alertsById.get(id) || [];
  const pending = [];
  if (available) {
    if (files.length === 0) add('midia.aprovada-ausente', id, 'CSV diz Disponível, mas nenhum GIF foi encontrado na v15');
    pending.push('Revisão profissional pendente', 'Licença de redistribuição não documentada');
  } else {
    pending.push('Animação 2D não produzida', 'Revisão profissional pendente');
    if (alertList.length) pending.push(`Alerta do catálogo: ${alertList.join('; ')}`);
  }
  const instructionGaps = gaps.filter(g => g.id === id);
  if (instructionGaps.length) pending.push('Instruções ausentes no SQLite; não inventar conteúdo');
  return {
    ID: id,
    'Exercício': row['Exercício'],
    'Equipamento': row.Equipamento,
    'Músculos principais': row['Músculos principais'],
    'Músculos secundários': row['Músculos secundários'],
    'Animação': row['Animação'],
    'Origem': available ? row['Origem'] : (original?.['Origem'] || (row['Animação'] === 'A produzir em 2D' ? 'A produzir em 2D' : 'A produzir')),
    'Licença': available ? 'Não documentada (confirmar antes de redistribuir)' : '',
    'Atribuição': available ? 'Não informada nas fontes recebidas' : '',
    'Restrições comerciais': available ? 'Desconhecidas' : '',
    'Arquivo': files.map(a => `assets/originals/gifs/${a.file}`).join(' | '),
    'SHA-256': files.map(a => a.sha256).join(' | '),
    'Correspondência': available
      ? `${files.length} GIF(s) preservado(s) na v15; ${files.length === 2 ? 'variantes masculino/feminino' : 'arquivo compartilhado entre modelos'}`
      : 'Sem mídia animada; ID, nome, equipamento e músculos conferem',
    'Revisão técnica': row['Revisão técnica'] || 'Pendente',
    'Pendências': pending.join('; '),
  };
});

if (assets.length !== 6) add('midia.contagem', '*', `esperado 6 arquivos de animação originais, obtido ${assets.length}`);
for (const a of assets) {
  const exists = fs.existsSync(p(`assets/originals/gifs/${a.file}`));
  const hashOk = exists && sha256(fs.readFileSync(p(`assets/originals/gifs/${a.file}`))) === a.sha256;
  if (!exists) add('midia.arquivo-ausente', a.id, a.file);
  if (exists && !hashOk) add('midia.hash-divergente', a.id, a.file);
}
for (const id of assetsById.keys()) {
  if (!idsCsv.has(id)) add('midia.id-desconhecido', id, 'GIF encontrado na v15 sem ID no CSV');
}

const csvStatus = {};
for (const r of csvRows) csvStatus[r['Animação']] = (csvStatus[r['Animação']] || 0) + 1;
const originalMedia = fs.existsSync(p('reports/media-original.json'))
  ? JSON.parse(fs.readFileSync(p('reports/media-original.json'), 'utf8')) : null;

// Regrava o CSV de controle individual (897 linhas) com caminho, hash e licença.
fs.writeFileSync(p('data/controle-897.csv'), toCsv(controlRows, controlColumns), 'utf8');

const summary = {
  generatedAt: new Date().toISOString(),
  counts: {
    csv: csvRows.length,
    v15Catalog: catalog.length,
    sqliteExercises: sqliteExercises.length,
    sqliteImageRows: db.prepare('SELECT COUNT(*) n FROM imagens').get().n,
    sqliteExerciseIdsWithImageRows: imagesById.size,
    sqliteInstructionsEn: db.prepare('SELECT COUNT(*) n FROM instrucoes').get().n,
    sqliteInstructionsPt: db.prepare('SELECT COUNT(*) n FROM instrucoes_pt').get().n,
    approvedAnimationExercises: assetsById.size,
    approvedAnimationFiles: assets.length,
    withoutAnyApprovedAnimation: csvRows.length - assetsById.size,
  },
  csvAnimationStatus: csvStatus,
  mediaExtraction: originalMedia && {
    exerciseCount: originalMedia.exerciseCount,
    fileCount: originalMedia.fileCount,
    allDecodeOk: originalMedia.allDecodeOk,
    allProbeOk: originalMedia.allProbeOk,
    files: originalMedia.files.map(f => ({
      id: f.id, variant: f.variant, file: path.basename(f.file), bytes: f.bytes, sha256: f.sha256,
      width: f.ffprobe?.width, height: f.ffprobe?.height, frames: Number(f.ffprobe?.nb_read_frames || 0), decodeOk: f.decodeOk,
    })),
  },
  sqliteAlerts: db.prepare('SELECT motivo,COUNT(*) n FROM alertas GROUP BY motivo ORDER BY n DESC').all(),
  missingImageIds: sqliteExercises.filter(e => !(imagesById.get(e.id) || []).length).map(e => e.id),
  missingPtInstructionIds: sqliteExercises.filter(e => !(instPt.get(e.id) || 0)).map(e => e.id),
  licenseFindings: {
    sqliteSource: db.prepare('SELECT url,licenca FROM fonte').get(),
    imageLicenseStatus: 'NÃO CONFIRMADA: o README do upstream free-exercise-db declara que a licença Unlicense cobre os dados JSON, mas não presume que as imagens sejam de domínio público.',
    externalGifDatasetRejected: 'hasaneyldrm/exercises-dataset: mídia © Gym visual, com termos próprios; não incorporada.',
    approvedOriginals: 'Origem/licença não documentadas nas fontes recebidas; preservadas apenas localmente.',
  },
  integrity: {
    ok: problems.length === 0,
    problemCount: problems.length,
    problems: problems.slice(0, 200),
  },
  catalogGaps: gaps,
};
fs.writeFileSync(p('reports/auditoria-897.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({
  counts: summary.counts,
  csvAnimationStatus: summary.csvAnimationStatus,
  integrityOk: summary.integrity.ok,
  problemCount: summary.integrity.problemCount,
  firstProblems: summary.integrity.problems.slice(0, 12),
}, null, 2));
if (problems.length) process.exit(1);
