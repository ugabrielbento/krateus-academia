// Executa a suíte completa em sequência: build, mídia, auditoria, unidade, E2E Chrome e Edge.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const steps = [
  { name: 'build', args: ['scripts/build.mjs'] },
  { name: 'extract-media', args: ['scripts/extract-media.mjs'] },
  { name: 'audit-897', args: ['scripts/audit.mjs'] },
  { name: 'unit', args: ['--test', 'tests/unit.test.mjs'] },
  { name: 'e2e-chrome', args: ['tests/e2e.mjs'] },
  { name: 'cross-browser-edge', args: ['tests/cross-browser.mjs'] },
];
const started = Date.now();
const results = [];
let failed = false;
for (const step of steps) {
  const t0 = Date.now();
  console.log(`\n=== ${step.name} ===`);
  if (!fs.existsSync(path.join(root, 'dist/KRATEUS-FIT-v15.1.html')) && step.name !== 'build') {
    results.push({ name: step.name, ok: false, durationMs: 0, error: 'dist ausente' });
    failed = true;
    break;
  }
  const r = spawnSync(process.execPath, step.args, { cwd: root, stdio: 'inherit', timeout: 300000 });
  const ok = r.status === 0;
  results.push({ name: step.name, ok, exitCode: r.status, durationMs: Date.now() - t0 });
  if (!ok) {
    failed = true;
    console.error(`\nEtapa falhou: ${step.name} (exit ${r.status}${r.error ? `, ${r.error.message}` : ''})`);
    break;
  }
}
const summary = { ranAt: new Date().toISOString(), durationMs: Date.now() - started, ok: !failed, results };
fs.writeFileSync(path.join(root, 'reports/test-summary.json'), JSON.stringify(summary, null, 2));
console.log(`\nSUÍTE ${failed ? 'FALHOU' : 'OK'} em ${(summary.durationMs / 1000).toFixed(1)}s`);
console.log(results.map(r => `${r.ok ? 'PASS' : 'FAIL'} ${r.name} (${(r.durationMs / 1000).toFixed(1)}s)`).join('\n'));
process.exit(failed ? 1 : 0);
