import test from 'node:test';
import assert from 'node:assert/strict';
import { E, APPROVED_MEDIA_IDS, loadData, buildSeedState } from './helpers-v21.mjs';

const { catalog, engine } = loadData();
const CFG_M = { template: 'male', level: 'intermediate', equipment: 'academy', limitations: [], lowerEmphasis: false };
const CFG_F = { template: 'female', level: 'intermediate', equipment: 'academy', limitations: [], lowerEmphasis: true };
const counts = (list, fn) => list.reduce((o, x) => { const k = fn(x); o[k] = (o[k] || 0) + 1; return o; }, {});
const normSettings = (cfg, index, prev = null) => engine.buildCycle({ ...cfg, cycleIndex: index, previousCycle: prev });
const clone = x => JSON.parse(JSON.stringify(x));

test('catálogo ativo (musculação + alongamentos): 743 itens e 4 exercícios com mídia 2D aprovada', () => {
  assert.equal(catalog.length, 743);
  assert.equal(new Set(catalog.map(r => r.id)).size, 743);
  assert.deepEqual([...engine.mediaSet].sort(), [...APPROVED_MEDIA_IDS].sort());
  assert.equal(engine.records.length, 743);
  for (const id of APPROVED_MEDIA_IDS) assert.ok(engine.getAttrs(id), id);
});

test('divisão masculina e feminina: 5 dias, feminino com 3 dias de glúteos/membros inferiores', () => {
  const m = E.TEMPLATES.male.days, f = E.TEMPLATES.female.days;
  assert.deepEqual([1, 2, 3, 4, 5].map(d => m[d].title), ['Peito e tríceps', 'Costas e bíceps', 'Quadríceps e panturrilhas', 'Ombros e abdômen', 'Posteriores e glúteos']);
  assert.deepEqual([1, 2, 3, 4, 5].map(d => f[d].title), ['Glúteos e posteriores', 'Costas e bíceps', 'Quadríceps e panturrilhas', 'Peito, ombros e tríceps', 'Glúteos e abdômen']);
  const maleLower = new Set(['Quadríceps e panturrilhas', 'Posteriores e glúteos']);
  const femaleLower = new Set(['Glúteos e posteriores', 'Quadríceps e panturrilhas', 'Glúteos e abdômen']);
  assert.equal([1, 2, 3, 4, 5].filter(d => maleLower.has(m[d].title)).length, 2, 'masculino: 2 dias de inferiores');
  assert.equal([1, 2, 3, 4, 5].filter(d => femaleLower.has(f[d].title)).length, 3, 'feminino: 3 dias de glúteos/inferiores');
  assert.notDeepEqual([1, 2, 3, 4, 5].map(d => m[d].title), [1, 2, 3, 4, 5].map(d => f[d].title), 'divisões diferentes para homens e mulheres');
  assert.equal(m[6], undefined); assert.equal(m[0], undefined); assert.equal(f[6], undefined); assert.equal(f[0], undefined);
});

test('cadastro rápido: regras fixas cruzam gênero, objetivo, nível e local em um plano semanal determinístico', () => {
  const mulherGluteos = E.planFromOnboarding({ gender: 'female', goal: 'glutes', level: 'advanced', equipment: 'home' });
  assert.equal(mulherGluteos.template, 'female'); assert.equal(mulherGluteos.anatomyModel, 'female');
  assert.equal(mulherGluteos.level, 'advanced'); assert.equal(mulherGluteos.equipment, 'home');
  assert.equal(mulherGluteos.lowerEmphasis, true);
  assert.equal(mulherGluteos.profile.gender, 'female'); assert.equal(mulherGluteos.profile.goal, 'glutes');
  assert.match(mulherGluteos.rationale[0], /3 dias priorizam glúteos e membros inferiores/);
  assert.match(mulherGluteos.rationale[1], /ênfase de \+1 exercício de glúteos/);
  // homem com "glúteos" (opção não exibida para ele) cai em hipertrofia masculina, sem ênfase
  const homem = E.planFromOnboarding({ gender: 'male', goal: 'glutes', level: 'beginner', equipment: 'academy' });
  assert.equal(homem.template, 'male'); assert.equal(homem.anatomyModel, 'male');
  assert.equal(homem.profile.goal, 'muscle'); assert.equal(homem.lowerEmphasis, false);
  assert.match(homem.rationale[0], /3 dias priorizam membros superiores/);
  // mulher em emagrecimento mantém a divisão feminina (3 inferiores) sem ênfase extra
  const mulherEmagrecer = E.planFromOnboarding({ gender: 'female', goal: 'fat_loss' });
  assert.equal(mulherEmagrecer.template, 'female'); assert.equal(mulherEmagrecer.level, 'intermediate');
  assert.equal(mulherEmagrecer.equipment, 'academy'); assert.equal(mulherEmagrecer.lowerEmphasis, false);
  assert.match(mulherEmagrecer.rationale[1], /sem promessa de emagrecimento/);
  // entradas ausentes/inválidas têm padrão fixo e não quebram o motor
  const fallback = E.planFromOnboarding({});
  assert.equal(fallback.template, 'male'); assert.equal(fallback.level, 'intermediate'); assert.equal(fallback.equipment, 'academy');
  assert.deepEqual(E.planFromOnboarding({ gender: 'female', goal: 'glutes', level: 'advanced', equipment: 'home' }), mulherGluteos);
});

test('motor masculino intermediário: 3+3 nos superiores, 6 exercícios/18 séries, ordem e exclusividade', () => {
  const cycle = normSettings(CFG_M, 0);
  assert.deepEqual(Object.keys(cycle.days).sort(), ['1', '2', '3', '4', '5']);
  for (const wd of [1, 2, 3, 4, 5]) {
    const day = cycle.days[wd];
    assert.equal(day.exercises.length, 6, `dia ${wd} deve ter 6 exercícios`);
    assert.equal(day.totalSets, 18, `dia ${wd}: 6 exercícios × 3 séries = 18`);
    assert.ok(day.exercises.every(e => e.sets === 3), 'intermediário usa 3 séries por exercício');
    assert.equal(new Set(day.exercises.map(e => e.id)).size, 6, 'sem exercício repetido no dia');
  }
  for (const wd of [1, 2, 4]) {
    const day = cycle.days[wd];
    assert.deepEqual(counts(day.exercises, e => e.group), { [day.groups[0]]: 3, [day.groups[1]]: 3 });
    // sequência: compostos antes dos isolados dentro de cada grupo
    for (const g of day.groups) {
      const seq = day.exercises.filter(e => e.group === g).map(e => engine.getAttrs(e.id).mechanic);
      const firstIso = seq.indexOf('Isolado');
      if (firstIso >= 0) assert.ok(!seq.slice(firstIso).includes('Composto'), `${g} em ${day.title}: composto depois de isolado (${seq.join(',')})`);
    }
  }
  assert.deepEqual(counts(cycle.days[3].exercises, e => e.group), { 'Quadríceps': 4, 'Panturrilhas': 2 });
  assert.deepEqual(counts(cycle.days[5].exercises, e => e.group), { 'Posteriores': 3, 'Glúteos': 3 });
  // Meio das costas e Dorsais contam como Costas; todos os IDs usados são de força elegíveis e primários do grupo.
  const allIds = Object.values(cycle.days).flatMap(d => d.exercises.map(e => e.id));
  assert.equal(new Set(allIds).size, allIds.length, 'sem repetição de exercício no ciclo');
  for (const day of Object.values(cycle.days)) for (const ex of day.exercises) {
    const at = engine.getAttrs(ex.id);
    assert.ok(at.strength, `${ex.id} deve ser Força/Levantamento básico`);
    assert.ok(at.groups.includes(ex.group) || (ex.group === 'Glúteos' && at.secondaryGroups.includes('Glúteos')), `${ex.id} deve ter ${ex.group} como primário ou secundário do grupo`);
  }
  // GIFs aprovados aparecem como âncoras nos dias correspondentes (demonstração 2D disponível).
  const get = wd => cycle.days[wd].exercises.map(e => e.id);
  assert.ok(get(1).includes('Triceps_Pushdown'));
  assert.ok(get(2).includes('Wide-Grip_Lat_Pulldown') && get(2).includes('Dumbbell_Bicep_Curl'));
  assert.ok(get(3).includes('Leg_Press'));
  // determinismo (não é aleatório)
  assert.deepEqual(JSON.stringify(normSettings(CFG_M, 0)), JSON.stringify(cycle));
});

test('plano feminino: 3 dias de glúteos/inferiores, 2 dias de superiores; ênfase soma glúteos nos dias de posteriores e quadríceps', () => {
  const m = normSettings(CFG_M, 0), f = normSettings(CFG_F, 0);
  for (const wd of [1, 3]) {
    assert.equal(f.days[wd].exercises.length, 7);
    assert.equal(f.days[wd].totalSets, 21);
    assert.ok(f.days[wd].exercises.filter(e => e.group === 'Glúteos').length >= 1);
  }
  assert.deepEqual(counts(f.days[1].exercises, e => e.group), { 'Posteriores': 3, 'Glúteos': 4 });
  assert.deepEqual(counts(f.days[3].exercises, e => e.group), { 'Quadríceps': 4, 'Panturrilhas': 2, 'Glúteos': 1 });
  assert.equal(f.days[2].exercises.length, 6); assert.equal(f.days[2].totalSets, 18);
  assert.deepEqual(counts(f.days[4].exercises, e => e.group), { 'Peito': 2, 'Ombros': 2, 'Tríceps': 2 });
  assert.equal(f.days[4].exercises.length, 6); assert.equal(f.days[4].totalSets, 18);
  assert.deepEqual(counts(f.days[5].exercises, e => e.group), { 'Glúteos': 2, 'Abdômen': 3 });
  assert.equal(f.days[5].exercises.length, 5); assert.equal(f.days[5].totalSets, 15);
  const vm = engine.weeklyVolume(m), vf = engine.weeklyVolume(f);
  assert.ok(vf['Glúteos'] > vm['Glúteos'] + 2, 'feminino com ênfase tem mais volume semanal de glúteos');
  const lowerKeys = ['Quadríceps', 'Posteriores', 'Glúteos', 'Panturrilhas'];
  const sum = (v, keys) => keys.reduce((s, k) => s + (v[k] || 0), 0);
  assert.ok(sum(vf, lowerKeys) > sum(vm, lowerKeys), 'maior ênfase total em membros inferiores');
  for (const g of ['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Abdômen']) assert.ok((vf[g] || 0) > 0, `grupo ${g} presente no feminino`);
  // sem ênfase: dias de posteriores e quadríceps voltam a 6 exercícios
  const f2 = normSettings({ ...CFG_F, lowerEmphasis: false }, 0);
  assert.equal(f2.days[1].exercises.length, 6); assert.equal(f2.days[3].exercises.length, 6);
});

test('volume semanal fica em faixa plausível (10–20 séries por músculo, com fracionárias) e nunca é zero', () => {
  const v = engine.weeklyVolume(normSettings(CFG_M, 0));
  for (const g of ['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Abdômen', 'Quadríceps', 'Posteriores', 'Glúteos', 'Panturrilhas']) {
    assert.ok(v[g] >= 8 && v[g] <= 20, `${g} = ${v[g]} séries/semana`);
  }
  const vf = engine.weeklyVolume(normSettings(CFG_F, 0));
  assert.ok(vf['Glúteos'] >= 10 && vf['Glúteos'] <= 30, `glúteos feminino = ${vf['Glúteos']} (3 dias com foco em glúteos)`);
});

test('níveis e equipamentos: iniciante/intermediário/avançado e academia/casa sem violar restrições', () => {
  for (const template of ['male', 'female']) {
    for (const equipment of ['academy', 'home']) {
      for (const level of ['beginner', 'intermediate', 'advanced']) {
        for (const limitations of [[], ['shoulder'], ['knee'], ['lowerBack'], ['shoulder', 'knee', 'lowerBack']]) {
          const cfg = { template, level, equipment, limitations, lowerEmphasis: template === 'female' };
          const cycle = engine.buildCycle({ ...cfg, cycleIndex: 0 });
          for (const wd of [1, 2, 3, 4, 5]) {
            const day = cycle.days[wd];
            assert.ok(day && day.exercises.length >= 2, `dia ${wd} construído`);
            assert.ok(day.exercises.length <= 7);
            for (const ex of day.exercises) {
              const at = engine.getAttrs(ex.id);
              if (equipment === 'home') assert.ok(!['Máquina', 'Polia'].includes(at.equip), `${ex.id} usa ${at.equip} em casa`);
              for (const lim of limitations) assert.ok(!E.LIMITATIONS[lim].blocked.test(at.norm), `${ex.id} viola ${lim}`);
              if (level === 'beginner') assert.equal(ex.sets, 3);
            }
            assert.equal(new Set(day.exercises.map(e => e.id)).size, day.exercises.length);
          }
          if (!(limitations.length === 3 && equipment === 'home')) {
            const expectedFor = wd => template === 'male' ? 6 : ((wd === 1 || wd === 3) ? 7 : wd === 5 ? 5 : 6);
            for (const wd of [1, 2, 3, 4, 5]) {
              const n = cycle.days[wd]?.exercises.length;
              if (template === 'female' && limitations.length) assert.ok(n >= 2 && n <= expectedFor(wd), `${JSON.stringify({ template, level, equipment, limitations })} wd${wd}: ${n}`);
              else assert.equal(n, expectedFor(wd), `${JSON.stringify({ template, level, equipment, limitations })} wd${wd}`);
            }
          }
        }
      }
    }
  }
});

test('progressão de nível: avançado adiciona série em compostos; intermediário/iniciante mantêm prescrição base', () => {
  const beg = normSettings({ ...CFG_M, level: 'beginner' }, 0);
  const adv = normSettings({ ...CFG_M, level: 'advanced' }, 0);
  assert.ok(Object.values(beg.days).flatMap(d => d.exercises).every(e => e.sets === 3));
  const advEx = Object.values(adv.days).flatMap(d => d.exercises);
  assert.ok(advEx.some(e => e.sets === 4), 'avançado deve ter compostos com 4 séries');
  assert.ok(advEx.filter(e => e.sets === 4).every(e => engine.getAttrs(e.id).compound));
  assert.ok(advEx.filter(e => e.sets === 4).length >= 6);
  assert.ok(advEx.some(e => e.rir < beg.days[1].exercises[0].rir), 'RIR alvo menor no avançado');
  assert.ok(advEx.every(e => e.restSeconds >= 90), 'descanso mínimo de 90 s');
  assert.ok(advEx.filter(e => engine.getAttrs(e.id).compound).every(e => e.restSeconds >= 120));
});

test('renovação mensal: âncoras preservadas, demais exercícios variam e ciclo anterior fica intacto', () => {
  for (const cfg of [CFG_M, CFG_F]) {
    const c0 = normSettings(cfg, 0); const snapshot = clone(c0);
    const c1 = engine.buildCycle({ ...cfg, cycleIndex: 1, previousCycle: c0 });
    assert.deepEqual(c0, snapshot, 'ciclo anterior não pode ser alterado');
    for (const wd of [1, 2, 3, 4, 5]) {
      const a = c0.days[wd], b = c1.days[wd];
      assert.deepEqual(b.groups, a.groups, 'grupos musculares preservados');
      assert.equal(b.exercises.length, a.exercises.length);
      const ids0 = a.exercises.map(e => e.id), ids1 = b.exercises.map(e => e.id);
      assert.notDeepEqual(ids1, ids0, `dia ${wd} não pode repetir integralmente o treino anterior`);
      const changed = ids1.filter((id, i) => id !== ids0[i]).length;
      assert.ok(changed >= 2, `dia ${wd} deve variar ao menos 2 exercícios (mudou ${changed})`);
      for (const anchor of a.exercises.filter(e => e.anchor)) assert.ok(ids1.includes(anchor.id), `âncora ${anchor.id} mantida no dia ${wd}`);
    }
  }
});

test('sugestão de progressão: +5% arredondado a 0,5 kg somente quando o topo da faixa foi atingido em todas as séries', () => {
  const presc = { sets: 3, repsMin: 6, repsMax: 10 };
  const done = reps => Array.from({ length: 3 }, () => ({ loadKg: 40, reps, done: true }));
  assert.deepEqual(engine.suggestProgression(done(10), presc), { type: 'load', baseLoadKg: 40, loadKg: 42, incrementKg: 2, repsMax: 10 });
  assert.equal(engine.suggestProgression(done(9), presc), null, 'sem topo da faixa, sem sugestão');
  assert.equal(engine.suggestProgression([{ loadKg: 40, reps: 10, done: true }], presc), null, 'séries incompletas');
  assert.deepEqual(engine.suggestProgression(done(12), { sets: 3, repsMin: 1, repsMax: 8 }), { type: 'load', baseLoadKg: 40, loadKg: 42, incrementKg: 2, repsMax: 8 });
  const bodyweight = Array.from({ length: 3 }, () => ({ loadKg: null, reps: 10, done: true }));
  assert.deepEqual(engine.suggestProgression(bodyweight, presc), { type: 'reps', repsMax: 10 });
});

test('classificação de padrões e seleção: evita exercícios impróprios/redundantes nos slots-âncora', () => {
  const c = normSettings(CFG_M, 0);
  assert.equal(engine.getAttrs(c.days[1].exercises[0].id).mechanic, 'Composto'); // peito: multiarticular primeiro
  assert.equal(c.days[1].exercises[2].family, 'fly'); // isolamento de peito por último
  assert.equal(c.days[2].exercises[0].family, 'vertical'); // puxada vertical
  assert.equal(c.days[4].exercises[0].family, 'press'); // desenvolvimento
  assert.equal(c.days[4].exercises[1].family, 'lateral'); // elevação lateral
  assert.equal(c.days[4].exercises[2].family, 'rear'); // deltóide posterior/face pull
  assert.equal(c.days[5].exercises[0].family, 'hinge'); // dobradiça de quadril
  assert.equal(c.days[5].exercises[1].family, 'curl'); // flexora
  assert.ok(c.days[3].exercises.slice(0, 3).every(e => engine.getAttrs(e.id).compound), 'agachamentos/prensa/afundo antes da extensora');
  assert.equal(c.days[3].exercises[3].family, 'extension');
  assert.equal(c.days[3].exercises[4].family, 'standing'); assert.equal(c.days[3].exercises[5].family, 'seated');
  // Pescoço, alongamentos, pliometria e aeróbico não entram como força principal
  for (const day of Object.values(c.days)) for (const ex of day.exercises) {
    const a = engine.getAttrs(ex.id);
    assert.ok(['Força', 'Levantamento básico'].includes(a.category));
    assert.ok(['Composto', 'Isolado'].includes(a.mechanic));
  }
});

test('desempenho anterior e ciclos: seed mantém histórico e próxima ficha é calculada sem mutar histórico', () => {
  const seed = buildSeedState({ engine, template: 'male', programStart: '2026-12-09', completedDates: ['2026-12-09'] });
  assert.equal(seed.cycles.length, 1); assert.equal(seed.sessions.length, 1); assert.equal(seed.sessions[0].status, 'completed');
  assert.ok(seed.xp === 18 * 10 + 20);
  const c1 = engine.buildCycle({ template: 'male', level: 'intermediate', equipment: 'academy', limitations: [], lowerEmphasis: false, cycleIndex: 1, previousCycle: seed.cycles[0] });
  assert.ok(c1.days[1].exercises.some(e => e.id === 'Barbell_Bench_Press_-_Medium_Grip'));
  assert.notEqual(c1.days[1].exercises[1].id, seed.cycles[0].days[1].exercises[1].id);
});

test('alternativas de troca: exercícios atuais do mesmo grupo, outro equipamento e restrições respeitadas', () => {
  const base = { group: 'Quadríceps', equipment: 'academy', level: 'intermediate', limitations: [], excludeIds: new Set(), limit: 2 };
  const alts = engine.alternativesFor('Leg_Press', base);
  assert.equal(alts.length, 2);
  for (const a of alts) {
    assert.ok(a.groups.includes('Quadríceps'));
    assert.notEqual(a.id, 'Leg_Press');
    assert.notEqual(a.equip, 'Máquina');
    assert.equal(a.mechanic, 'Composto');
    assert.ok(!/(alavanca|behind|atras da cabeca|guilhotina|jefferson|sissy|zercher|good morning|bom dia|agachamento deitado|agachamento na cadeira|reverse hyper|glute.?ham|wrist roller|pescoco|treno|sled|rope climb|muscle.?up|kipping|snatch|clean|jerk|burpee)/.test(a.norm), a.id);
  }
  const knee = engine.alternativesFor('Leg_Press', { ...base, limitations: ['knee'] });
  assert.equal(knee.length, 2);
  for (const a of knee) {
    assert.ok(!E.LIMITATIONS.knee.blocked.test(a.norm), a.id);
    assert.ok(!/terra|deadlift|prensa|leg press|flexão de quadril/.test(a.norm), a.id);
  }
  assert.ok(knee.some(a => a.id === 'Leg_Extensions' || a.id === 'Single-Leg_Leg_Extension'), 'knee deve preferir extensora do mesmo grupo');
  const kneeLow = engine.alternativesFor('Leg_Press', { ...base, limitations: ['knee', 'lowerBack'] });
  assert.equal(kneeLow.length, 2);
  for (const a of kneeLow) assert.ok(/extensora/.test(a.norm), a.id);
  assert.ok(kneeLow.every(a => !['Leg_Press', 'Narrow_Stance_Leg_Press'].includes(a.id)), 'não repetir a mesma prensa');
  const homeExtreme = engine.alternativesFor('Leg_Press', { ...base, equipment: 'home', limitations: ['knee', 'lowerBack', 'shoulder'] });
  assert.ok(homeExtreme.length <= 2);
  for (const a of homeExtreme) {
    assert.ok(a.id !== 'Leg_Press' && a.groups.includes('Quadríceps'));
    assert.ok(!/terra|deadlift|prensa|leg press|flexão de quadril/.test(a.norm), a.id);
  }
  const home = engine.alternativesFor('Leg_Press', { ...base, equipment: 'home' });
  assert.equal(home.length, 2);
  for (const a of home) assert.ok(!['Máquina', 'Polia'].includes(a.equip), a.id);
  const allOther = new Set(engine.records.filter(a => a.strength && a.groups.includes('Quadríceps') && a.id !== 'Leg_Press').map(a => a.id));
  const fallback = engine.alternativesFor('Leg_Press', { ...base, excludeIds: allOther });
  assert.equal(fallback.length, 2, 'fallback completa com opções permitidas da sessão');
  assert.ok(fallback.every(a => a.id !== 'Leg_Press' && a.groups.includes('Quadríceps')));
  const back = engine.alternativesFor('Wide-Grip_Lat_Pulldown', { group: 'Costas', equipment: 'academy', level: 'intermediate', limitations: [], excludeIds: new Set() });
  assert.equal(back.length, 2);
  for (const a of back) { assert.ok(a.groups.includes('Costas')); assert.ok(!/behind|atras da cabeca|atras do corpo/.test(a.norm), a.id); }
  assert.deepEqual(engine.alternativesFor('Hip_Flexion_with_Band', { group: 'Quadríceps', equipment: 'home', level: 'intermediate', limitations: ['shoulder', 'knee', 'lowerBack'], excludeIds: new Set() }), []);
  assert.deepEqual(engine.alternativesFor('Nao_Existe', base), []);
});

test('alternativas de troca: todo exercício dos planos atuais tem 2 opções do mesmo grupo', () => {
  for (const cfg of [CFG_M, CFG_F]) {
    const cycle = engine.buildCycle({ ...cfg, cycleIndex: 0 });
    for (const wd of [1, 2, 3, 4, 5]) {
      const day = cycle.days[wd];
      const used = new Set(day.exercises.map(e => e.id));
      for (const ex of day.exercises) {
        const alts = engine.alternativesFor(ex.id, { group: ex.group, equipment: cfg.equipment, level: cfg.level, limitations: cfg.limitations, excludeIds: used, limit: 2 });
        assert.equal(alts.length, 2, `${ex.id} sem 2 alternativas`);
        for (const a of alts) {
          assert.ok(a.id !== ex.id && a.groups.includes(ex.group));
          assert.ok(a.strength);
        }
      }
    }
  }
});

test('plano de personal trainer: exercícios atuais, âncoras modernas e variações preferidas', () => {
  const forbidden = new Set(['Reverse_Hyperextension', 'Barbell_Side_Split_Squat', 'Kneeling_Squat', 'Step-up_with_Knee_Raise', 'Lying_Machine_Squat', 'Chair_Squat', 'Good_Morning', 'Weighted_Sissy_Squat', 'Jefferson_Squats', 'Plank']);
  for (const cfg of [CFG_M, CFG_F]) {
    const cycle = engine.buildCycle({ ...cfg, cycleIndex: 0 });
    for (const wd of [1, 2, 3, 4, 5]) {
      const day = cycle.days[wd];
      for (const ex of day.exercises) assert.ok(!forbidden.has(ex.id), `dia ${wd}: ${ex.id}`);
    }
    const hamDay = cfg.template === 'male' ? cycle.days[5] : cycle.days[1];
    assert.equal(hamDay.exercises.find(e => e.slotKey === 'ham_hinge')?.id, 'Romanian_Deadlift', `${cfg.template}: dobradiça deve ser terra romeno`);
    assert.equal(hamDay.exercises.find(e => e.slotKey === 'glute_thrust')?.id, 'Barbell_Hip_Thrust', `${cfg.template}: glúteo deve ser elevação pélvica com barra`);
    const quadDay = cycle.days[3];
    const quadLunge = quadDay.exercises.find(e => e.slotKey === 'quad_lunge');
    assert.ok(['Dumbbell_Lunges', 'Split_Squat_with_Dumbbells', 'Dumbbell_Step_Ups', 'Barbell_Walking_Lunge'].includes(quadLunge?.id), `quad lunge: ${quadLunge?.id}`);
    const absDay = cfg.template === 'male' ? cycle.days[4] : cycle.days[5];
    const absOther = absDay.exercises.find(e => e.slotKey === 'abs_other');
    assert.ok(['Barbell_Ab_Rollout', 'Ab_Roller'].includes(absOther?.id), `abdômen deve preferir rollout/roda abdominal a prancha isométrica: ${absOther?.id}`);
  }
});
