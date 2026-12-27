// Build v21: nova experiência de hipertrofia sobre a base anatômica/dados da v20.
// A v20 permanece imutável em sources/received-v20. Mídia original e dados não são recodificados.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = rel => path.join(root, rel);
const V20 = 'sources/received-v20/KRATEUS-FIT-v20.html';
const EXPECTED_V20_SHA = 'e44017fad9c56c0d17604b1d07e7e3e042c01b8278eed400dc6225c9e45ebb20';
const OUT = 'dist/KRATEUS-FIT-v21.html';
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const read = rel => fs.readFileSync(p(rel), 'utf8');
const safeJson = value => JSON.stringify(value).replace(/</g, '\\u003c');

if (!fs.existsSync(p(V20))) {
  console.error('Fonte v20 ausente: sources/received-v20/KRATEUS-FIT-v20.html. Consulte sources/received-v20/README.md.');
  process.exit(1);
}
const html = read(V20);
if (sha256(Buffer.from(html, 'utf8')) !== EXPECTED_V20_SHA) {
  console.error('ABORTADO: hash da v20 não confere com o esperado. A fonte recebida não deve ser editada.');
  process.exit(1);
}
const template = read('src/v21/index.template.html');
const engineJs = read('src/v21/engine.js');
const appJs = read('src/v21/app.js');
const libraryJs = read('src/v21/library.js');
const titlesJs = read('src/v21/titles.js');
const appCss = read('src/v21/app.css');
const anatomyRuntime = read('src/v21/anatomy-runtime.js');
const appCssOut = appCss;
if (/__HERO(?:_FLEX)?_URI__/.test(appCssOut)) { console.error('ABORTADO: CSS contém placeholder de arte removida.'); process.exit(1); }
const faviconSvg = read('assets/brand/favicon.svg').trim();
if (!faviconSvg.startsWith('<svg')) { console.error('ABORTADO: favicon SVG inválido. Rode node scripts/make-favicon.mjs.'); process.exit(1); }
const faviconUri = 'data:image/svg+xml,' + encodeURIComponent(faviconSvg).replace(/'/g, '%27').replace(/"/g, '%22');
const favicon32Uri = 'data:image/png;base64,' + fs.readFileSync(p('assets/brand/favicon-32.png')).toString('base64');
const appleTouchUri = 'data:image/png;base64,' + fs.readFileSync(p('assets/brand/apple-touch-icon.png')).toString('base64');
const iconUris = {};
for (const [key, file] of Object.entries({ NAV_HOME: 'nav-home', NAV_LIBRARY: 'nav-library', NAV_ANATOMY: 'nav-anatomy', NAV_IMC: 'nav-imc', NAV_PROFILE: 'nav-profile', NAV_TEACHER: 'nav-teacher', NAV_ADMIN: 'nav-admin', SOUND: 'icon-sound' })) {
  iconUris[key] = 'data:image/webp;base64,' + fs.readFileSync(p(`assets/brand/ui/${file}.webp`)).toString('base64');
}

// --- CSS base da v20 (identidade visual e anatomia) ---
const v20Css = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]).join('\n');
if (!v20Css.includes('#muscle3Ddialog') || !v20Css.includes('.anatomy-views')) {
  console.error('ABORTADO: CSS da anatomia não encontrado na v20.'); process.exit(1);
}

// --- Catálogo, mídia 2D aprovada e mascotes (extraídos sem modificar) ---
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
if (scripts.length !== 3) { console.error('ABORTADO: estrutura de scripts da v20 mudou.'); process.exit(1); }
const s0 = scripts[0], s2 = scripts[2];
const catStart = s0.indexOf('const catalog=['), catEnd = s0.indexOf('];', catStart);
if (catStart < 0 || catEnd < 0) { console.error('ABORTADO: catálogo da v20 não localizado.'); process.exit(1); }
let catalog = JSON.parse(s0.slice(catStart + 'const catalog='.length, catEnd + 1));
if (catalog.length !== 897) { console.error(`ABORTADO: catálogo com ${catalog.length} itens (esperado 897).`); process.exit(1); }
// Catálogo ativo de musculação de academia: Força + Levantamento básico + Alongamento.
// Remove Aeróbico, Pliometria, Provas de força e Levantamento olímpico.
const SOURCE_CATALOG_COUNT = catalog.length;
const KEEP_CATEGORIES = ['Força', 'Levantamento básico', 'Alongamento'];
const KEEP_SET = new Set(KEEP_CATEGORIES);
const removedByCategory = {};
const activeCatalog = catalog.filter(r => {
  const c = r.t?.[2];
  if (KEEP_SET.has(c)) return true;
  removedByCategory[c] = (removedByCategory[c] || 0) + 1; return false;
});
catalog = activeCatalog;
// Alertas internos do catálogo não aparecem na interface do app.
const HIDDEN_CATALOG_ALERTS = new Set(['Imagem repetida', 'Conferir medidas e instruções']);
for (const r of catalog) if (Array.isArray(r.f)) r.f = r.f.filter(x => !HIDDEN_CATALOG_ALERTS.has(String(x).trim()));
const keptIds = new Set(catalog.map(r => r.id));
if (!catalog.length) { console.error('ABORTADO: catálogo ativo vazio.'); process.exit(1); }
const appV20 = s0.slice(catEnd + 2);
const gifsMatch = appV20.match(/const gifs=\["([^"]+)"(?:,"([^"]+)")?(?:,"([^"]+)")?(?:,"([^"]+)")?\];/);
const moreMatch = appV20.match(/moreGifs=\['([^']+)','([^']+)'\]/);
if (!gifsMatch || !moreMatch) { console.error('ABORTADO: GIFs da v20 não localizados.'); process.exit(1); }
const g = gifsMatch.slice(1).filter(Boolean), m = moreMatch.slice(1);
const MEDIA_GIFS = {
  Dumbbell_Bicep_Curl: { male: g[0], female: g[2] },
  Triceps_Pushdown: { male: g[1], female: g[3] },
  Leg_Press: { shared: m[0] },
  'Wide-Grip_Lat_Pulldown': { shared: m[1] },
};
// Conferência de integridade dos 6 arquivos extraídos na etapa anterior (mesmos bytes da v20).
const expectedHashes = {
  Dumbbell_Bicep_Curl: { male: 'ffd7730b82d3a39152c39a08b60b94d65ee8ed1ef80d0ee583cc9ef8a90d6f80', female: 'e8445ba2cbed2cba2013aa7157fef09e04343bf8f5e63826e07089b684e27d99' },
  Triceps_Pushdown: { male: '64ec2164c46c30897d85fcc789bb79abad65a3a8eb202ecb1a6a4249c51a6df9', female: '58e158e4815960ed9857f6975a28fec06af31ad1520b1d6e6fe6c4976a28b35d' },
  Leg_Press: { shared: '1be5689e23b941cbb5375a06a5b453084c6702ee869117ac83549de8ce8b38de' },
  'Wide-Grip_Lat_Pulldown': { shared: '7fdb0981904c801fbf3bf951749bc0e0482a9e7078be1ba002edc74b4cfd1cf4' },
};
for (const [id, variants] of Object.entries(MEDIA_GIFS)) {
  for (const [variant, uri] of Object.entries(variants)) {
    const buf = Buffer.from(uri.split(',')[1], 'base64');
    if (sha256(buf) !== expectedHashes[id][variant]) { console.error(`ABORTADO: hash divergente do GIF aprovado ${id}/${variant}.`); process.exit(1); }
  }
}

// Mascotes preservados (aparecem apenas na gamificação no v21). Masculino: imagem do formulário de boas-vindas da v20; feminino: literal `mascots`.
const marker = "const mascots={male:$('form img').src,female:'";
const mIdx = appV20.indexOf(marker);
if (mIdx < 0) { console.error('ABORTADO: mascotes da v20 não localizados.'); process.exit(1); }
const rest = appV20.slice(mIdx + marker.length); const fEnd = rest.indexOf("'};");
if (fEnd < 0) { console.error('ABORTADO: fim do mascote feminino não localizado.'); process.exit(1); }
const femaleMascot = marker.slice(0, -1) + rest.slice(0, fEnd) + "'";
const femaleUri = rest.slice(0, fEnd);
const beforeScripts = html.slice(0, html.indexOf('<script'));
const formStart = beforeScripts.indexOf('<form');
if (formStart < 0) { console.error('ABORTADO: formulário principal da v20 não localizado.'); process.exit(1); }
const formEnd = beforeScripts.indexOf('</form>', formStart);
const formHtml = beforeScripts.slice(formStart, formEnd);
const maleMatch = formHtml.match(/<img\b[^>]*\bsrc="(data:image\/webp;base64,[^"]+)"/i);
if (!maleMatch) { console.error('ABORTADO: mascote masculino (imagem do formulário) não localizado na v20.'); process.exit(1); }
const maleUri = maleMatch[1];
for (const [name, uri] of [['male', maleUri], ['female', femaleUri]]) {
  if (!uri.startsWith('data:image/webp;base64,') || Buffer.from(uri.split(',')[1], 'base64').length < 1000) { console.error(`ABORTADO: mascote ${name} inválido.`); process.exit(1); }
}
const MASCOTS = { male: maleUri, female: femaleUri };
for (const id of Object.keys(MEDIA_GIFS)) if (!keptIds.has(id)) delete MEDIA_GIFS[id];

// --- GIFs de execução da internet (Gym visual via hasaneyldrm/exercises-dataset) ---
// Só entram quando o arquivo local existe (assets/generated fica fora do Git).
// Os 4 GIFs originais aprovados acima nunca são substituídos.
const GIF_META = {};
for (const id of Object.keys(MEDIA_GIFS)) GIF_META[id] = { kind: 'approved', planPreferred: true };
let internetGifCount = 0, internetGifMissing = 0, overriddenApprovedCount = 0;
const internetManifestPath = p('data/gifs-internet.json');
if (fs.existsSync(internetManifestPath)) {
  const internetManifest = JSON.parse(fs.readFileSync(internetManifestPath, 'utf8'));
  for (const [id, m] of Object.entries(internetManifest.mappings || {})) {
    if (!keptIds.has(id)) continue; // exercício removido do catálogo ativo
    const replacingApproved = Boolean(MEDIA_GIFS[id]) && Boolean(m.overrideApproved);
    if (MEDIA_GIFS[id] && !m.overrideApproved) continue;
    const abs = p(m.file);
    if (!fs.existsSync(abs)) { internetGifMissing++; continue; }
    const buf = fs.readFileSync(abs);
    if (buf.subarray(0, 3).toString('ascii') !== 'GIF') { console.error(`ABORTADO: arquivo de GIF internet inválido para ${id}`); process.exit(1); }
    if (m.sha256 && sha256(buf) !== m.sha256) { console.error(`ABORTADO: hash divergente do GIF internet ${id}`); process.exit(1); }
    const previous = GIF_META[id];
    MEDIA_GIFS[id] = { shared: 'data:image/gif;base64,' + buf.toString('base64') };
    GIF_META[id] = {
      kind: 'internet',
      planPreferred: Boolean(previous?.planPreferred || replacingApproved),
      attribution: m.attribution || '© Gym visual — https://gymvisual.com/',
    };
    internetGifCount++;
    if (replacingApproved) overriddenApprovedCount++;
  }
}
if (internetGifMissing) console.warn(`AVISO: ${internetGifMissing} GIF(s) da internet sem arquivo local em assets/generated/gif-internet (build segue só com os aprovados e os presentes).`);

// --- Anatomia: prefixo imutável (malha/dados/shader base) + runtime v21 (câmera corrigida) ---
const splitAt = s2.indexOf('const decoded={};');
if (splitAt < 0) { console.error('ABORTADO: ponto de split da anatomia da v20 não encontrado.'); process.exit(1); }
const anatomy = s2.slice(0, splitAt) + '\n' + anatomyRuntime;

// --- Montagem e validação sintática ---
const dataJs = `const catalog = ${safeJson(catalog)};\nconst MEDIA_GIFS = ${safeJson(MEDIA_GIFS)};\nconst GIF_META = ${safeJson(GIF_META)};\nconst MASCOTS = ${safeJson(MASCOTS)};`;
const scriptsOut = [
  ['data', dataJs], ['engine', engineJs], ['anatomy', anatomy], ['library', libraryJs], ['titles', titlesJs], ['app', appJs],
];
for (const [name, code] of scriptsOut) {
  if (/<\/script/i.test(code)) { console.error(`ABORTADO: bloco ${name} contém </script>`); process.exit(1); }
  try { new vm.Script(code, { filename: `v21-${name}.js` }); }
  catch (err) { console.error(`ABORTADO: erro de sintaxe em ${name}: ${err.message}`); process.exit(1); }
}
if (appCssOut.includes('</style')) { console.error('ABORTADO: CSS contém </style>'); process.exit(1); }
let output = template
  .replace('/*__V20_CSS__*/', () => v20Css)
  .replace('/*__APP_CSS__*/', () => appCssOut)
  .replace('/*__FAVICON__*/', () => faviconUri)
  .replace('/*__FAVICON_32__*/', () => favicon32Uri)
  .replace('/*__APPLE_TOUCH__*/', () => appleTouchUri)
  .replace('/*__DATA__*/', () => dataJs)
  .replace('/*__ENGINE__*/', () => engineJs)
  .replace('/*__ANATOMY__*/', () => anatomy)
  .replace('/*__LIBRARY__*/', () => libraryJs)
  .replace('/*__TITLES__*/', () => titlesJs)
  .replace('/*__APP__*/', () => appJs);
for (const [key, uri] of Object.entries(iconUris)) output = output.replace(`/*__ICON_${key}__*/`, () => uri);
const leftover = output.match(/\/\*__[A-Z0-9_]+__\*\//);
if (leftover) { console.error('ABORTADO: placeholder não substituído: ' + leftover[0]); process.exit(1); }
fs.mkdirSync(p('dist'), { recursive: true });
fs.writeFileSync(p(OUT), output, 'utf8');
const report = {
  builtAt: new Date().toISOString(),
  source: V20, sourceSha256: sha256(Buffer.from(html, 'utf8')), output: OUT,
  outputBytes: Buffer.byteLength(output), outputSha256: sha256(Buffer.from(output, 'utf8')),
  catalogCount: catalog.length, sourceCatalogCount: SOURCE_CATALOG_COUNT, removedCatalogCount: SOURCE_CATALOG_COUNT - catalog.length,
  keptCategories: KEEP_CATEGORIES, removedByCategory,
  mediaExerciseCount: Object.keys(MEDIA_GIFS).length, mediaFileCount: 6,
  internetGifCount, overriddenApprovedCount, internetGifMissing, totalGifExercises: Object.keys(MEDIA_GIFS).length,
  anatomyPrefixChars: splitAt, anatomyRuntimeChars: anatomyRuntime.length,
  appChars: appJs.length, engineChars: engineJs.length, libraryChars: libraryJs.length, titlesChars: titlesJs.length,
  note: 'Build local. Contém mídia embutida aprovada e deve permanecer fora do Git.',
};
fs.writeFileSync(p('reports/build-v21.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
