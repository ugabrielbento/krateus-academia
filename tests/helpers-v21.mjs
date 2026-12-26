// Utilitários de teste Node (sem DOM). Importa o motor real e extrai o catálogo imutável da v20.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await import('../src/v21/engine.js');
export const E = globalThis.KrateusEngine;
export const APPROVED_MEDIA_IDS = ['Dumbbell_Bicep_Curl', 'Leg_Press', 'Triceps_Pushdown', 'Wide-Grip_Lat_Pulldown'];

export function loadData() {
  const html = fs.readFileSync(path.join(ROOT, 'sources/received-v20/KRATEUS-FIT-v20.html'), 'utf8');
  const s0 = html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i)[1];
  const a = s0.indexOf('const catalog=['), b = s0.indexOf('];', a);
  const catalog = JSON.parse(s0.slice(a + 'const catalog='.length, b + 1));
  const KEEP = new Set(['Força', 'Levantamento básico', 'Alongamento']);
  const activeCatalog = catalog.filter(r => KEEP.has(r.t?.[2]));
  return { catalog: activeCatalog, fullCatalog: catalog, engine: E.createEngine(activeCatalog, { mediaSet: new Set(APPROVED_MEDIA_IDS) }) };
}

export const isoDate = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return isoDate(d); };
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
export const weekday = s => parse(s).getDay();

export function buildSeedState({ engine, template = 'male', level = 'intermediate', equipment = 'academy', limitations = [], lowerEmphasis = template === 'female', programStart = null, completedDates = [], activeDate = null, loadKg = 20, repsByExercise = null, anatomyModel = template, nextCycleSettings = null, imc = [], sound = false, legacyLog = [], legacyMarks = {}, xpOverride = null, name = 'Atleta', surname = 'Teste', chests = {}, equippedTitle = null, role = 'student', login = 'teste@krateus.fit', loginType = 'email', password = null } = {}) {
  const goal = anatomyModel === 'female' && lowerEmphasis ? 'glutes' : 'muscle';
  const state = {
    schema: 21, anatomyModel, trainingTemplate: template, level, equipment, limitations: limitations.slice(), lowerEmphasis,
    nextCycleSettings, programStart, cycles: [], sessions: [], activeSessionId: null, xp: 0, lastLoads: {}, imc: imc.slice(), sound,
    legacyLog: legacyLog.slice(), legacyMarks: { ...legacyMarks }, restChoices: {},
    auth: {
      account: { login, loginType, name, surname, salt: 'seed-salt', passwordHash: password ? 'sha256:' + crypto.createHash('sha256').update('seed-salt:' + password).digest('hex') : 'seed-hash', createdAt: '2026-12-01T12:00:00.000Z', role },
      signedIn: true, onboarded: true, legacy: false,
    },
    profile: { gender: anatomyModel, goal, goalLabel: E.ONBOARDING_GOALS[goal].label, level, equipment },
    chests: { ...chests }, equippedTitle,
    online: { token: null, rank: null, score: null, titleCount: 0, syncedAt: null, lastError: '', rankingAt: null, rankingError: '' },
    ranking: [],
  };
  if (!programStart) return state;
  const makeCfg = c => ({ template: c.template, level: c.level, equipment: c.equipment, limitations: c.limitations.slice(), lowerEmphasis: c.lowerEmphasis });
  let cur = makeCfg(state);
  let prev = null;
  const allDates = [...completedDates, ...(activeDate ? [activeDate] : [])];
  const maxDate = allDates.length ? allDates.slice().sort().at(-1) : programStart;
  const maxIdx = Math.max(0, Math.floor(diffDays(programStart, maxDate) / 30));
  for (let i = 0; i <= maxIdx; i++) {
    if (i > 0 && state.nextCycleSettings) {
      cur = makeCfg(state.nextCycleSettings);
      const applied = state.nextCycleSettings;
      state.trainingTemplate = applied.template; state.level = applied.level; state.equipment = applied.equipment;
      state.limitations = applied.limitations.slice(); state.lowerEmphasis = applied.lowerEmphasis; state.nextCycleSettings = null;
    }
    const cycle = engine.buildCycle({ ...cur, cycleIndex: i, previousCycle: prev });
    cycle.settings = { ...cur, limitations: cur.limitations.slice() };
    cycle.startDate = addDays(programStart, i * 30); cycle.endDate = addDays(programStart, i * 30 + 29); cycle.generatedAt = new Date().toISOString();
    state.cycles.push(cycle); prev = cycle;
  }
  for (const date of completedDates) {
    const idx = Math.floor(diffDays(programStart, date) / 30), cycle = state.cycles[idx], day = cycle?.days[weekday(date)];
    if (!day) throw new Error(`Dia sem treino para ${date}`);
    const session = {
      id: 'seed-' + date, date, cycleIndex: idx, cycleDay: (diffDays(programStart, date) % 30) + 1, weekday: weekday(date), title: day.title,
      groups: day.groups.slice(), template: cycle.template, startedAt: parse(date).toISOString(), completedAt: parse(date).toISOString(), status: 'completed',
      xpAwardedSets: 0, xpBonusAwarded: true, currentExerciseIndex: day.exercises.length - 1,
      exercises: day.exercises.map(ex => {
        const reps = repsByExercise && Number.isFinite(repsByExercise[ex.id]) ? repsByExercise[ex.id] : (ex.repsMin + ex.repsMax) / 2;
        return {
          exerciseId: ex.id, name: ex.name, index: ex.index, group: ex.group, role: ex.order === 0 ? 'principal' : ex.order === 1 ? 'complementar' : 'ênfase',
          slotKey: ex.slotKey, anchor: Boolean(ex.anchor), emphasis: Boolean(ex.emphasis), sets: ex.sets, repsMin: ex.repsMin, repsMax: ex.repsMax, restSeconds: ex.restSeconds, rir: ex.rir,
          setRecords: Array.from({ length: ex.sets }, () => ({ loadKg, reps, done: true, completedAt: parse(date).toISOString(), xpAwarded: true })),
        };
      }),
    };
    session.xpAwardedSets = session.exercises.reduce((s, e) => s + e.sets, 0);
    state.sessions.push(session);
    state.xp += session.xpAwardedSets * 10 + 20;
    for (const ex of session.exercises) state.lastLoads[ex.exerciseId] = loadKg;
  }
  if (activeDate) {
    const idx = Math.floor(diffDays(programStart, activeDate) / 30), cycle = state.cycles[idx], day = cycle?.days[weekday(activeDate)];
    if (!day) throw new Error(`Dia sem treino para sessão ativa ${activeDate}`);
    const session = {
      id: 'seed-active-' + activeDate, date: activeDate, cycleIndex: idx, cycleDay: (diffDays(programStart, activeDate) % 30) + 1, weekday: weekday(activeDate), title: day.title,
      groups: day.groups.slice(), template: cycle.template, startedAt: parse(activeDate).toISOString(), completedAt: null, status: 'in_progress',
      xpAwardedSets: 0, xpBonusAwarded: false, currentExerciseIndex: 0,
      exercises: day.exercises.map(ex => ({
        exerciseId: ex.id, name: ex.name, index: ex.index, group: ex.group, role: ex.order === 0 ? 'principal' : ex.order === 1 ? 'complementar' : 'ênfase',
        slotKey: ex.slotKey, anchor: Boolean(ex.anchor), emphasis: Boolean(ex.emphasis), sets: ex.sets, repsMin: ex.repsMin, repsMax: ex.repsMax, restSeconds: ex.restSeconds, rir: ex.rir,
        setRecords: Array.from({ length: ex.sets }, () => ({ loadKg: null, reps: null, done: false, completedAt: null, xpAwarded: false })),
      })),
    };
    state.sessions.push(session); state.activeSessionId = session.id;
  }
  if (Number.isFinite(xpOverride)) state.xp = xpOverride;
  return state;
}
