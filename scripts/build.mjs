// Build da linha de base v15.1: aplica ajustes pontuais sobre a v15 preservada.
// A v15 continua imutável em sources/original; nenhuma mídia é regravada aqui.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.join(root, 'sources/original/KRATEUS-FIT-v15.html');
const outputPath = path.join(root, 'dist/KRATEUS-FIT-v15.1.html');
const outDir = path.dirname(outputPath);

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

const patches = [
  {
    name: 'titulo-v15.1',
    from: '<title>KRATEUS FIT • Versão 15 – Anatomia 3D refinada</title>',
    to: '<title>KRATEUS FIT • Versão 15.1 – Base preservada</title>',
  },
  {
    name: 'migracao-aditiva-kfsetsV8',
    from: "function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{$('#note').textContent='Sem armazenamento local. Os registros valem só nesta página.'}}",
    to: "state.schema=9;function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{$('#note').textContent='Sem armazenamento local. Os registros valem só nesta página.'}}",
  },
  {
    name: 'inicio-do-plano-inferido',
    from: "state.marks??={};state.started??=state.n>0||!!state.end;state.pattern??={};state.lock??={};",
    to: "state.marks??={};state.started??=state.n>0||!!state.end;state.pattern??={};state.lock??={};if(!state.startedOn){let done=Object.keys(state.marks).filter(k=>state.marks[k]).sort();state.startedOn=done[0]||(state.started||state.n>0||state.end?state.day||null:null)}",
  },
  {
    name: 'sequencia-ignora-dias-antes-do-plano',
    from: "if(state.marks[k])count++;else if(i&&plan(k)>=0)break}return count}",
    to: "if(state.marks[k])count++;else if(i&&plan(k)>=0&&state.startedOn&&k>=state.startedOn)break}return count}",
  },
  {
    name: 'falta-so-apos-inicio-do-plano',
    from: "let status=state.marks[k]?'marked':j<0?'offday':k<today?'absent':k===today&&state.started?'running':'scheduled';",
    to: "let status=state.marks[k]?'marked':j<0?'offday':k<today&&state.startedOn&&k>=state.startedOn?'absent':k===today&&state.started?'running':'scheduled';",
  },
  {
    name: 'marcar-dia-define-inicio',
    from: "state.marks[chosen]=!state.marks[chosen];save();renderPlan()}",
    to: "state.marks[chosen]=!state.marks[chosen];if(state.marks[chosen]&&(!state.startedOn||chosen<state.startedOn))state.startedOn=chosen;save();renderPlan()}",
  },
  {
    name: 'iniciar-descanso-define-inicio',
    from: "state.started=true;state.lock[today]=active;state.restJ=target();",
    to: "state.started=true;state.startedOn??=today;state.lock[today]=active;state.restJ=target();",
  },
  {
    name: 'salvar-serie-define-inicio',
    from: "state.started=true;state.lock[today]=active;state.log.push(",
    to: "state.started=true;state.startedOn??=today;state.lock[today]=active;state.log.push(",
  },
  {
    name: 'previa-acessivel-por-foco',
    from: "b.onmouseleave=()=>previewDay(chosen);$('#grid').append(b)}",
    to: "b.onmouseleave=()=>previewDay(chosen);b.onfocus=()=>previewDay(k);b.onblur=()=>previewDay(chosen);$('#grid').append(b)}",
  },
];

if (!fs.existsSync(sourcePath)) {
  console.error('Fonte ausente: sources/original/KRATEUS-FIT-v15.html. Consulte sources/original/README.md.');
  process.exit(1);
}

const source = fs.readFileSync(sourcePath, 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'sources/manifest.json'), 'utf8').replace(/^\uFEFF/, ''));
const expected = manifest.find(item => item.file === 'KRATEUS-FIT-v15.html')?.sha256;
if (expected && sha256(source) !== expected) {
  console.error('ABORTADO: a v15 em sources/original foi alterada; o hash não confere com o manifesto.');
  process.exit(1);
}

let output = source;
for (const patch of patches) {
  const occurrences = output.split(patch.from).length - 1;
  if (occurrences !== 1) {
    console.error(`ABORTADO: patch "${patch.name}" encontrou ${occurrences} ocorrências (esperado 1).`);
    process.exit(1);
  }
  output = output.replace(patch.from, patch.to);
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outputPath, output, 'utf8');
const report = {
  builtAt: new Date().toISOString(),
  source: 'sources/original/KRATEUS-FIT-v15.html',
  sourceSha256: sha256(source),
  output: 'dist/KRATEUS-FIT-v15.1.html',
  outputBytes: Buffer.byteLength(output),
  outputSha256: sha256(output),
  patches: patches.map(p => p.name),
  note: 'Distribuição local. Não redistribuir mídia embutida sem licença documentada.',
};
fs.writeFileSync(path.join(root, 'reports/build.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
