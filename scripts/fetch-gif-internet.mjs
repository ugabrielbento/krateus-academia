// KRATEUS FIT — correspondência da galeria de 897 exercícios com os GIFs
// de exercícios da internet (hasaneyldrm/exercises-dataset, mídia © Gym visual,
// 180x180) e download local para embutir no HTML offline.
//
// Uso: node scripts/fetch-gif-internet.mjs [--dry-run]
// Saídas (execução normal):
//   data/gif-internet-source.json   índice compacto do dataset de origem
//   data/gifs-internet.json         manifesto dos GIFs baixados (id -> metadados)
//   assets/generated/gif-internet/  GIFs locais (fora do Git)
//   data/controle-897.csv           atualizado (linhas com GIF baixado)
//   reports/gif-internet-report.json
//
// Regras: não substitui os 4 GIFs originais aprovados; cada GIF de origem é
// usado por no máximo um exercício do catálogo; correspondência canônica
// (nome/equipamento/músculos) ou alias revisado em data/gif-internet-aliases.json.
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

const SOURCE_URL = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/data/exercises.json';
const GIF_BASE = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/';
const SOURCE_REPO = 'https://github.com/hasaneyldrm/exercises-dataset';
const ATTRIBUTION = '© Gym visual — https://gymvisual.com/';
const SOURCE_INDEX = 'data/gif-internet-source.json';
const MANIFEST = 'data/gifs-internet.json';
const ALIASES = 'data/gif-internet-aliases.json';
const GIF_DIR = 'assets/generated/gif-internet';
const REPORT = 'reports/gif-internet-report.json';
const CSV_PATH = 'data/controle-897.csv';

// ---------- normalização / correspondência ----------
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/\(male\)|\(female\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const singular = w => w.replace(/([^aeiou])ies$/, '$1y').replace(/(?<!s)s$/, '');
const PHRASES = [
  [/\bpush[\s-]?ups?\b/g, 'pushup'], [/\bpull[\s-]?ups?\b/g, 'pullup'], [/\bchin[\s-]?ups?\b/g, 'chinup'], [/\bsit[\s-]?ups?\b/g, 'situp'], [/\bstep[\s-]?ups?\b/g, 'stepup'], [/\bget[\s-]?ups?\b/g, 'getup'],
  [/\bpull[\s-]?throughs?\b/g, 'pullthrough'], [/\bbent[\s-]?over\b/g, 'bentover'], [/\bclose[\s-]?grips?\b/g, 'closegrip'], [/\bwide[\s-]?grips?\b/g, 'widegrip'], [/\bmedium[\s-]?grips?\b/g, 'mediumgrip'],
  [/\bunderhand[\s-]?grips?\b/g, 'underhandgrip'], [/\boverhand[\s-]?grips?\b/g, 'overhandgrip'], [/\bpronated[\s-]?grips?\b/g, 'pronatedgrip'], [/\bsupinated[\s-]?grips?\b/g, 'supinatedgrip'], [/\bneutral[\s-]?grips?\b/g, 'neutralgrip'],
  [/\bv[\s-]?bar\b/g, 'vbar'], [/\bez[\s-]?bar\b/g, 'ezbar'], [/\bez[\s-]?barbell\b/g, 'ezbar'], [/\bt[\s-]?bar\b/g, 'tbar'], [/\bone[\s-]?arm\b/g, 'onearm'], [/\bsingle[\s-]?arm\b/g, 'onearm'], [/\btwo[\s-]?arm\b/g, 'twoarm'], [/\bone[\s-]?leg\b/g, 'oneleg'], [/\bsingle[\s-]?leg\b/g, 'oneleg'],
  [/\bbody[\s-]?weight\b/g, 'bodyweight'], [/\bleverage[\s-]?machines?\b/g, 'machine'], [/\bleverage\b/g, 'machine'], [/\bsmith[\s-]?machines?\b/g, 'machine'], [/\blever\b/g, 'machine'], [/\bdumbbells?\b/g, 'dumbbell'], [/\bkettlebells?\b/g, 'kettlebell'], [/\bbarbells?\b/g, 'barbell'], [/\bbands?\b/g, 'band'], [/\babs?\b/g, 'abs'],
  [/\bmedicine[\s-]?ball\b/g, 'medicineball'], [/\bexercise[\s-]?ball\b/g, 'ball'], [/\bstability[\s-]?ball\b/g, 'ball'], [/\bbosu[\s-]?ball\b/g, 'ball'], [/\bswiss[\s-]?ball\b/g, 'ball'], [/\bcrunches\b/g, 'crunch'],
];
const TOKSYN = { bicep: 'biceps', tricep: 'triceps', delt: 'delts', quad: 'quads', quadriceps: 'quads', hamstring: 'hamstrings', hamstrings: 'hamstrings', glute: 'glutes', gluteus: 'glutes', pectoral: 'pectorals', pectoralis: 'pectorals', calf: 'calves', abductor: 'abductors', adductor: 'adductors', forearm: 'forearms', shoulder: 'shoulders', lateral: 'side', lat: 'lats', alternating: 'alternate', alternate: 'alternate' };
const KEEP = new Set(['the', 'and', 'with', 'for', 'a', 'an', 'to', 'on', 'in', 'of', 'over', 'from']);
function tokens(s) {
  let t = ' ' + norm(s) + ' ';
  for (const [re, rep] of PHRASES) t = t.replace(re, ' ' + rep + ' ');
  return t.trim().split(/\s+/).filter(Boolean).map(w => TOKSYN[singular(w)] || singular(w)).filter(w => w && !KEEP.has(w));
}
function canonical(s, extra) { const ws = tokens(s); if (extra) ws.push(extra); return [...new Set(ws)].sort().join(' '); }
const tokenSet = s => new Set(tokens(s));
const jacc = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; const u = a.size + b.size - i; return i ? i / u : 0; };

const EQUIP_CANON = { 'Peso corporal': 'bodyweight', 'Barra reta': 'barbell', 'Barra W': 'ezbar', 'Halteres': 'dumbbell', 'Polia': 'cable', 'Máquina': 'machine', 'Peso russo': 'kettlebell', 'Elásticos': 'band', 'Bola medicinal': 'medicineball', 'Bola suíça': 'ball', 'Rolo de espuma': 'roller', 'Outro': null };
const SRC_EQUIP_CANON = { 'body weight': 'bodyweight', dumbbell: 'dumbbell', barbell: 'barbell', 'ez barbell': 'ezbar', 'olympic barbell': 'barbell', 'trap bar': 'trapbar', cable: 'cable', rope: null, 'leverage machine': 'machine', 'smith machine': 'machine', kettlebell: 'kettlebell', band: 'band', 'resistance band': 'band', 'medicine ball': 'medicineball', 'stability ball': 'ball', 'bosu ball': 'ball', roller: 'roller', 'wheel roller': 'roller' };
function equipCompat(ourEquip, srcEquip) {
  const a = EQUIP_CANON[ourEquip] ?? null, b = SRC_EQUIP_CANON[srcEquip] ?? null;
  if (a === null || b === null) return true;
  if (a === b) return true;
  if ((a === 'barbell' && b === 'ezbar') || (a === 'ezbar' && b === 'barbell')) return true;
  return false;
}

// ---------- CSV (delimitador ; com aspas) ----------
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

async function loadSource() {
  if (fs.existsSync(p(SOURCE_INDEX))) {
    const idx = JSON.parse(fs.readFileSync(p(SOURCE_INDEX), 'utf8'));
    if (Array.isArray(idx) && idx.length > 1000) return idx;
  }
  console.log('Baixando índice do dataset de origem...');
  const r = await fetch(SOURCE_URL);
  if (!r.ok) throw new Error('falha ao baixar dataset de origem: HTTP ' + r.status);
  const raw = await r.json();
  const compact = raw.map(h => ({ id: String(h.id), name: h.name, target: h.target, secondary_muscles: h.secondary_muscles || [], body_part: h.body_part, equipment: h.equipment, gif_url: h.gif_url, image: h.image, attribution: h.attribution }));
  fs.writeFileSync(p(SOURCE_INDEX), JSON.stringify(compact), 'utf8');
  return compact;
}

async function main() {
  const db = new DatabaseSync(p('data/krateus-fit.sqlite'), { readOnly: true });
  const catalog = db.prepare('select id, nome_original, nome_pt, equipamento, categoria from exercicios').all();
  const muscles = db.prepare('select id, musculo, papel from musculos').all();
  const byEx = {};
  for (const m of muscles) { (byEx[m.id] ||= { p: [], s: [] }); if (m.papel === 'Principal') byEx[m.id].p.push(m.musculo); else byEx[m.id].s.push(m.musculo); }
  const source = await loadSource();
  const aliases = JSON.parse(fs.readFileSync(p(ALIASES), 'utf8'));
  for (const k of Object.keys(aliases)) if (k.startsWith('_')) delete aliases[k];

  // CSV atual (para identificar os 4 aprovados e atualizar linhas)
  const csvText = fs.readFileSync(p(CSV_PATH), 'utf8').replace(/^\uFEFF/, '');
  const csvLines = csvText.split(/\r?\n/).filter(Boolean);
  const header = parseCsvLine(csvLines[0]);
  const rows = csvLines.slice(1).map(l => parseCsvLine(l));
  const col = Object.fromEntries(header.map((h, i) => [h, i]));
  // Os 4 GIFs originais aprovados ficam no HTML; Leg_Press pode ser substituído por
  // um GIF da internet por decisão expressa do responsável (joelho afundava no fim).
  const approvedIds = new Set(['Dumbbell_Bicep_Curl', 'Triceps_Pushdown', 'Leg_Press', 'Wide-Grip_Lat_Pulldown']);

  // índices da fonte
  const byNameExact = new Map();
  for (const h of source) { if (!h.gif_url) continue; const k = String(h.name).trim().toLowerCase(); if (!byNameExact.has(k)) byNameExact.set(k, []); byNameExact.get(k).push(h); }
  const srcKey = new Map();
  const addKey = (k, h) => { if (!k) return; if (!srcKey.has(k)) srcKey.set(k, []); srcKey.get(k).push(h); };
  for (const h of source) {
    if (!h.gif_url) continue;
    const eq = SRC_EQUIP_CANON[h.equipment] ?? null;
    addKey(canonical(h.name), h);
    if (eq) addKey(canonical(h.name, eq), h);
  }
  const srcNorm = new Map(source.map(h => [h, { name: norm(h.name), t: tokenSet(h.name) }]));
  const sim = (c, h) => { const sn = srcNorm.get(h); return Math.max(jacc(tokenSet(c.nome_original), sn.t), jacc(tokenSet(c.id.replace(/[_-]+/g, ' ')), sn.t)); };

  // candidatos canônicos por exercício
  const candidates = [];
  for (const c of catalog) {
    if (approvedIds.has(c.id)) continue;
    const eq = EQUIP_CANON[c.equipamento] ?? null;
    const keys = [canonical(c.nome_original), canonical(c.id.replace(/[_-]+/g, ' '))];
    if (eq) { keys.push(canonical(c.nome_original, eq)); keys.push(canonical(c.id.replace(/[_-]+/g, ' '), eq)); }
    const hitMap = new Map();
    for (const k of keys) {
      for (const h of (srcKey.get(k) || [])) {
        if (!equipCompat(c.equipamento, h.equipment)) continue;
        hitMap.set(h.id, h);
      }
    }
    if (!hitMap.size) continue;
    const cn = norm(c.nome_original), ci = norm(c.id.replace(/[_-]+/g, ' ')), ci0 = norm(c.id);
    for (const h of hitMap.values()) {
      const sn = norm(h.name);
      let score = 0.94;
      if (sn === cn) score = 1.00;
      else if (sn === ci || sn === ci0) score = 0.99;
      else {
        const eqKey = eq ? canonical(h.name, eq) : null;
        if (keys.some(k => k === canonical(h.name)) || (eqKey && keys.includes(eqKey))) score = sn === canonical(c.nome_original) || sn === canonical(c.id.replace(/[_-]+/g, ' ')) ? 0.98 : 0.95;
      }
      candidates.push({ cId: c.id, h, score, sim: sim(c, h), nameLen: h.name.length });
    }
  }
  candidates.sort((a, b) => b.score - a.score || b.sim - a.sim || a.nameLen - b.nameLen || a.h.id.localeCompare(b.h.id));
  const assigned = new Map(); // catalogId -> {h, score, match}
  const usedSrc = new Set();
  for (const x of candidates) {
    if (assigned.has(x.cId) || usedSrc.has(x.h.id)) continue;
    assigned.set(x.cId, { h: x.h, score: x.score, match: 'canonical', sim: +x.sim.toFixed(3) });
    usedSrc.add(x.h.id);
  }
  const canonicalCount = assigned.size;

  // aliases revisados manualmente (valor "id:NNNN" seleciona o exercício da fonte pelo ID)
  const aliasSkipped = [];
  for (const [cId, srcSpec] of Object.entries(aliases).sort(([a], [b]) => a.localeCompare(b))) {
    if (assigned.has(cId)) continue;
    const spec = String(srcSpec).trim();
    const overrideApproved = approvedIds.has(cId);
    if (overrideApproved && !/^id:/i.test(spec)) { aliasSkipped.push([cId, spec, 'aprovado original']); continue; }
    let h = null;
    if (/^id:/i.test(spec)) {
      const wantId = spec.slice(3).trim();
      h = source.find(x => String(x.id) === wantId && x.gif_url && !usedSrc.has(x.id)) || null;
    } else {
      const list = byNameExact.get(spec.toLowerCase()) || [];
      h = list.find(x => !usedSrc.has(x.id)) || null;
    }
    if (!h) { aliasSkipped.push([cId, spec, 'nome/ID não encontrado na fonte ou GIF já usado']); continue; }
    const catRow = catalog.find(c => c.id === cId);
    assigned.set(cId, { h, score: 0.9, match: 'alias', overrideApproved, sim: catRow ? +sim(catRow, h).toFixed(3) : null });
    usedSrc.add(h.id);
  }

  const unmatched = catalog.filter(c => !approvedIds.has(c.id) && !assigned.has(c.id)).map(c => c.id);
  console.log(JSON.stringify({ catalog: catalog.length, approved: approvedIds.size, canonical: canonicalCount, alias: assigned.size - canonicalCount, totalInternet: assigned.size, unmatched: unmatched.length, aliasesSkipped: aliasSkipped.length }, null, 2));
  if (aliasSkipped.length) console.log('Aliases ignorados:', aliasSkipped.map(x => x.join(' | ')).join(' ; '));
  if (DRY) {
    fs.writeFileSync('C:/Users/User/AppData/Local/Temp/opencode/gif-assigned.json', JSON.stringify([...assigned.entries()].map(([id, m]) => ({ id, src: m.h.name, srcId: m.h.id, srcTarget: m.h.target, srcEquipment: m.h.equipment, ourEquip: catalog.find(c => c.id === id).equipamento, ourName: catalog.find(c => c.id === id).nome_original, muscles: byEx[id], match: m.match, score: m.score, sim: m.sim })), null, 1));
    console.log('MAPA (canonical+alias):');
    for (const [id, m] of [...assigned.entries()].slice(0, 30)) console.log(`${id} => ${m.h.name} [${m.match}] (${m.score})`);
    return;
  }

  // ---------- download + validação ----------
  fs.mkdirSync(p(GIF_DIR), { recursive: true });
  const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
  const safeFile = id => id.replace(/[^A-Za-z0-9_.-]/g, '_') + '.gif';
  const entries = [...assigned.entries()];
  const downloadErrors = [];
  let done = 0;
  async function fetchOne([id, m]) {
    const remote = GIF_BASE + m.h.gif_url.replace(/^\/+/, '');
    const fileRel = GIF_DIR + '/' + safeFile(id);
    const fileAbs = p(fileRel);
    try {
      let buf;
      if (fs.existsSync(fileAbs)) {
        const cur = fs.readFileSync(fileAbs);
        if (cur.length > 100 && cur.subarray(0, 3).toString('ascii') === 'GIF') buf = cur;
      }
      if (!buf) {
        let ok = false, lastErr = '';
        for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
          try {
            const r = await fetch(remote);
            if (!r.ok) throw new Error('HTTP ' + r.status);
            const b = Buffer.from(await r.arrayBuffer());
            if (b.length < 100 || b.subarray(0, 3).toString('ascii') !== 'GIF') throw new Error('não é GIF (' + b.length + ' bytes)');
            fs.writeFileSync(fileAbs, b); buf = b; ok = true;
          } catch (e) { lastErr = e.message; await new Promise(r => setTimeout(r, 250 * attempt)); }
        }
        if (!ok) throw new Error(lastErr || 'falha');
      }
      const width = buf.readUInt16LE(6), height = buf.readUInt16LE(8);
      let probe = null;
      try {
        const pr = await execFileP('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=width,height,nb_read_frames,r_frame_rate,duration', '-of', 'json', fileAbs], { encoding: 'utf8' });
        const s = JSON.parse(pr.stdout).streams[0];
        probe = { width: s.width, height: s.height, frames: s.nb_read_frames ? Number(s.nb_read_frames) : null, frameRate: s.r_frame_rate, duration: s.duration ? Number(s.duration) : null };
      } catch (e) { /* ffprobe opcional */ }
      m.file = fileRel; m.sha256 = sha(buf); m.bytes = buf.length; m.width = width; m.height = height; m.probe = probe; m.remoteUrl = remote;
      m.gSourceId = m.h.id; m.gSourceName = m.h.name; m.gTarget = m.h.target; m.gEquipment = m.h.equipment; m.gifUrl = m.h.gif_url;
      done++;
      if (done % 50 === 0) console.log('baixados', done, '/', entries.length);
    } catch (e) {
      downloadErrors.push({ id, name: m.h.name, error: e.message });
    }
  }
  const queue = entries.slice();
  async function worker() { while (queue.length) { const item = queue.shift(); await fetchOne(item); } }
  await Promise.all(Array.from({ length: 8 }, () => worker()));
  if (downloadErrors.length) console.log('Erros de download:', downloadErrors.length, JSON.stringify(downloadErrors.slice(0, 10)));

  // Monta manifesto apenas com downloads bem-sucedidos
  const mappings = {};
  for (const [id, m] of assigned) {
    if (!m.file) continue;
    const ex = byEx[id] || { p: [], s: [] };
    mappings[id] = {
      file: m.file, sha256: m.sha256, bytes: m.bytes, width: m.width, height: m.height, probe: m.probe, remoteUrl: m.remoteUrl,
      source: 'hasaneyldrm/exercises-dataset', sourceId: m.gSourceId, sourceName: m.gSourceName, sourceTarget: m.gTarget, sourceEquipment: m.gEquipment,
      sourcePageUrl: SOURCE_REPO, licenseNote: 'GIF © Gym visual — https://gymvisual.com/ (uso local acadêmico; sem redistribuição pública)', attribution: ATTRIBUTION,
      match: m.match, score: m.score, similarity: m.sim, catalogMuscles: ex,
      ...(m.overrideApproved ? { overrideApproved: true, overrideReason: 'Joelho afundava no fim do GIF original; substituído por GIF da internet (sled 45° leg press).' } : {}),
    };
  }
  const manifest = {
    generatedAt: new Date().toISOString(),
    source: { repo: SOURCE_REPO, datasetUrl: SOURCE_URL, gifBaseUrl: GIF_BASE, attribution: ATTRIBUTION, note: 'Mídia © Gym visual (180x180). Uso local acadêmico; não redistribuir publicamente. Não substitui os 4 GIFs originais aprovados.' },
    counts: { catalog: catalog.length, approvedOriginal: approvedIds.size, overriddenApproved: [...assigned.values()].filter(m => m.overrideApproved && m.file).length, downloaded: Object.keys(mappings).length, canonical: [...assigned.values()].filter(m => m.match === 'canonical' && m.file).length, alias: [...assigned.values()].filter(m => m.match === 'alias' && m.file).length, downloadErrors: downloadErrors.length, unmatched: catalog.length - approvedIds.size - Object.keys(mappings).length + [...assigned.values()].filter(m => m.overrideApproved && m.file).length },
    mappings,
  };
  fs.writeFileSync(p(MANIFEST), JSON.stringify(manifest, null, 1), 'utf8');
  fs.writeFileSync(p(REPORT), JSON.stringify({ generatedAt: manifest.generatedAt, counts: manifest.counts, downloadErrors, aliasSkipped, unmatched, canonicalIds: [...assigned.entries()].filter(([, m]) => m.match === 'canonical' && m.file).map(([id]) => id), aliasIds: [...assigned.entries()].filter(([, m]) => m.match === 'alias' && m.file).map(([id]) => id) }, null, 2), 'utf8');

  // Atualiza CSV individual de controle (não altera os 4 aprovados)
  const byId = Object.fromEntries(rows.map(r => [r[col.ID], r]));
  for (const [id, m] of Object.entries(mappings)) {
    const r = byId[id]; if (!r) continue;
    r[col['Animação']] = 'Disponível (internet)';
    r[col['Origem']] = 'GIF da internet — Gym visual via hasaneyldrm/exercises-dataset';
    r[col['Licença']] = 'Uso local acadêmico; GIF © Gym visual — https://gymvisual.com/ (sem redistribuição pública)';
    r[col['Atribuição']] = ATTRIBUTION;
    r[col['Restrições comerciais']] = 'Sem redistribuição pública; manter crédito © Gym visual; 180×180';
    r[col['Arquivo']] = m.file;
    r[col['SHA-256']] = m.sha256;
    r[col['Correspondência']] = (m.match === 'canonical' ? 'Nome/equipamento canônicos' : 'Alias revisado (nome diferente na fonte)') + `; fonte: ${m.sourceName}${m.probe?.frames ? '; ' + m.probe.frames + ' quadros' : ''}${m.probe?.frameRate ? '; ' + m.probe.frameRate : ''}; similaridade ${(m.similarity * 100).toFixed(0)}%`;
    r[col['Revisão técnica']] = 'Pendente';
    r[col['Pendências']] = m.overrideApproved
      ? 'GIF da internet substitui o original aprovado porque o joelho afundava no fim; original preservado em assets/originals/gifs/Leg_Press.gif (não usado); revisão profissional pendente; mídia © Gym visual (180×180, uso acadêmico local)'
      : 'Revisão profissional pendente; conferir correspondência do movimento; mídia © Gym visual (180×180, uso acadêmico local)';
  }
  const outCsv = '\uFEFF' + [header.map(csvCell).join(';'), ...rows.map(r => r.map(csvCell).join(';'))].join('\r\n') + '\r\n';
  fs.writeFileSync(p(CSV_PATH), outCsv, 'utf8');
  console.log('OK', JSON.stringify(manifest.counts));
}

main().catch(e => { console.error('ERRO', e); process.exit(1); });
