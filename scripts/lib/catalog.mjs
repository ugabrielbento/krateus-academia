// Leitura compartilhada das fontes KRATEUS FIT. Sem dependências externas.
import fs from 'node:fs';
import crypto from 'node:crypto';

export const PROJECT_ROOT = new URL('../../', import.meta.url);
export const ORIGINAL = {
  html: 'sources/original/KRATEUS-FIT-v15.html',
  sqlite: 'sources/original/KRATEUS-FIT-PT.sqlite',
  csv: 'sources/original/KRATEUS-FIT-v20-controle-897.csv',
};

export function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function parseCsv(text, delimiter = ';') {
  const clean = text.replace(/^\uFEFF/, '');
  const lines = [];
  let cell = '';
  let row = [];
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); lines.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); lines.push(row); }
  const nonEmpty = lines.filter(r => r.some(c => c !== ''));
  const header = nonEmpty.shift();
  return nonEmpty.map(r => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}

export function toCsv(rows, columns, delimiter = ';') {
  const esc = value => {
    const s = value == null ? '' : String(value);
    return /[";\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const lines = [columns.map(esc).join(delimiter)];
  for (const row of rows) lines.push(columns.map(c => esc(row[c])).join(delimiter));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

export function extractCatalog(html) {
  const script = html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if (!script) throw new Error('Primeiro <script> não encontrado');
  const start = script.indexOf('const catalog=[');
  const end = script.indexOf('];', start);
  if (start < 0 || end < 0) throw new Error('catalog não encontrado');
  return JSON.parse(script.slice(start + 'const catalog='.length, end + 1));
}

// Mapeamento conferido contra motion(i) da v15.
const MOTION_MAP = [
  { source: 'gifs', index: 0, id: 'Dumbbell_Bicep_Curl', variant: 'male', file: 'Dumbbell_Bicep_Curl.male.gif' },
  { source: 'gifs', index: 1, id: 'Triceps_Pushdown', variant: 'male', file: 'Triceps_Pushdown.male.gif' },
  { source: 'gifs', index: 2, id: 'Dumbbell_Bicep_Curl', variant: 'female', file: 'Dumbbell_Bicep_Curl.female.gif' },
  { source: 'gifs', index: 3, id: 'Triceps_Pushdown', variant: 'female', file: 'Triceps_Pushdown.female.gif' },
  { source: 'moreGifs', index: 0, id: 'Leg_Press', variant: 'shared', file: 'Leg_Press.gif' },
  { source: 'moreGifs', index: 1, id: 'Wide-Grip_Lat_Pulldown', variant: 'shared', file: 'Wide-Grip_Lat_Pulldown.gif' },
];

export function extractMotionAssets(html) {
  const script = html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i)?.[1];
  const app = script.slice(script.indexOf('];', script.indexOf('const catalog=[')) + 2);
  const gifsMatch = app.match(/const gifs=\["([^"]+)"(?:,"([^"]+)")?(?:,"([^"]+)")?(?:,"([^"]+)")?\];/);
  const moreMatch = app.match(/moreGifs=\['([^']+)','([^']+)'\]/);
  if (!gifsMatch || !moreMatch) throw new Error('gifs/moreGifs não encontrados na v15');
  const sources = {
    gifs: gifsMatch.slice(1).filter(Boolean),
    moreGifs: moreMatch.slice(1),
  };
  return MOTION_MAP.map(item => {
    const uri = sources[item.source][item.index];
    if (!uri?.startsWith('data:image/gif;base64,')) throw new Error(`Mídia inválida em ${item.file}`);
    const buffer = Buffer.from(uri.split(',')[1], 'base64');
    if (buffer.subarray(0, 6).toString('ascii') !== 'GIF89a') throw new Error(`GIF inválido em ${item.file}`);
    return { ...item, buffer, bytes: buffer.length, sha256: sha256(buffer) };
  });
}

export function readSourceHtml() {
  return fs.readFileSync(new URL(ORIGINAL.html, PROJECT_ROOT), 'utf8');
}
