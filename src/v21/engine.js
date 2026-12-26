/* KRATEUS FIT v21 — motor de hipertrofia (puro, sem DOM).
   Base metodológica: ACSM 2009; Schoenfeld 2017/2019; Pelland 2025/2026;
   Baz-Valle 2022; Singer 2024; Refalo 2023/2025; Robinson 2024; Kassiano 2022/2025.
   Fichas provisórias: exigem validação por profissional CREF antes de uso comercial. */
globalThis.KrateusEngine = (() => {
  'use strict';

  const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

  const GROUP_MUSCLES = {
    'Peito': ['Peito'],
    'Costas': ['Dorsais', 'Meio das costas'],
    'Bíceps': ['Bíceps'],
    'Tríceps': ['Tríceps'],
    'Ombros': ['Ombros'],
    'Abdômen': ['Abdômen'],
    'Quadríceps': ['Quadríceps'],
    'Panturrilhas': ['Panturrilhas'],
    'Posteriores': ['Posteriores da coxa'],
    'Glúteos': ['Glúteos'],
    'Antebraços': ['Antebraços'],
    'Trapézio': ['Trapézio'],
  };

  const LEVEL_LABEL = { beginner: 'Iniciante', intermediate: 'Intermediário', advanced: 'Avançado' };
  const LEVEL_RANK = { 'Iniciante': 1, 'Intermediário': 2, 'Avançado': 3 };
  const STRENGTH_CATEGORIES = new Set(['Força', 'Levantamento básico']);

  const TEMPLATES = {
    male: {
      id: 'male',
      label: 'Masculina',
      description: 'Peito/tríceps na segunda, costas/bíceps na terça, quadríceps/panturrilhas na quarta, ombros/abdômen na quinta e posteriores/glúteos na sexta.',
      days: {
        1: { title: 'Peito e tríceps', groups: ['Peito', 'Tríceps'], kind: 'upper' },
        2: { title: 'Costas e bíceps', groups: ['Costas', 'Bíceps'], kind: 'upper' },
        3: { title: 'Quadríceps e panturrilhas', groups: ['Quadríceps', 'Panturrilhas'], kind: 'quads' },
        4: { title: 'Ombros e abdômen', groups: ['Ombros', 'Abdômen'], kind: 'upper' },
        5: { title: 'Posteriores e glúteos', groups: ['Posteriores', 'Glúteos'], kind: 'hams' },
      },
    },
    female: {
      id: 'female',
      label: 'Feminina',
      description: 'Divisão Feminina: segunda glúteos e posteriores, terça costas e bíceps, quarta quadríceps e panturrilhas, quinta peito, ombros e tríceps, sexta glúteos e abdômen. Prioriza glúteos e membros inferiores (3 dias) com 2 dias de superiores; a ênfase opcional adiciona 1 exercício de glúteos nos dias de posteriores e quadríceps.',
      days: {
        1: { title: 'Glúteos e posteriores', groups: ['Glúteos', 'Posteriores'], kind: 'hams' },
        2: { title: 'Costas e bíceps', groups: ['Costas', 'Bíceps'], kind: 'upper' },
        3: { title: 'Quadríceps e panturrilhas', groups: ['Quadríceps', 'Panturrilhas'], kind: 'quads' },
        4: { title: 'Peito, ombros e tríceps', groups: ['Peito', 'Ombros', 'Tríceps'], kind: 'upper', perGroup: 2 },
        5: { title: 'Glúteos e abdômen', groups: ['Glúteos', 'Abdômen'], kind: 'glutes_core' },
      },
    },
  };

  const EQUIPMENT_MODES = {
    academy: { label: 'Academia completa', allowed: null },
    home: { label: 'Em casa (sem máquinas/polias)', blocked: new Set(['Máquina', 'Polia']) },
  };

  // Cadastro rápido: regras fixas (sem IA) que transformam respostas em configuração de plano.
  const ONBOARDING_GOALS = {
    muscle: { label: 'Ganhar massa muscular' },
    fat_loss: { label: 'Emagrecer com saúde' },
    glutes: { label: 'Glúteos e pernas em destaque' },
    legacy: { label: 'Plano existente' },
  };

  function planFromOnboarding(input = {}) {
    const template = input.gender === 'female' ? 'female' : 'male';
    const level = Object.prototype.hasOwnProperty.call(LEVEL_LABEL, input.level) ? input.level : 'intermediate';
    const equipment = input.equipment === 'home' ? 'home' : 'academy';
    // Glúteos em destaque é uma opção do perfil mulher; no perfil homem vale o objetivo de hipertrofia.
    const goalRequested = Object.prototype.hasOwnProperty.call(ONBOARDING_GOALS, input.goal) && input.goal !== 'legacy' ? input.goal : 'muscle';
    const goal = template === 'male' && goalRequested === 'glutes' ? 'muscle' : goalRequested;
    const lowerEmphasis = template === 'female' && goal === 'glutes';
    const goalLabel = ONBOARDING_GOALS[goal].label;
    const rationale = [
      template === 'female'
        ? 'Perfil mulher: 3 dias priorizam glúteos e membros inferiores (glúteos/posteriores, quadríceps/panturrilhas, glúteos/abdômen) e 2 dias membros superiores.'
        : 'Perfil homem: 3 dias priorizam membros superiores (peito/tríceps, costas/bíceps, ombros/abdômen) e 2 dias membros inferiores (quadríceps/panturrilhas, posteriores/glúteos).',
      goal === 'glutes'
        ? 'Objetivo glúteos e pernas: ênfase de +1 exercício de glúteos nos dias de posteriores e quadríceps.'
        : goal === 'fat_loss'
          ? 'Objetivo emagrecer com saúde: treino de força completo e constância, sem promessa de emagrecimento sem alimentação e acompanhamento.'
          : 'Objetivo ganhar massa muscular: prescrição de hipertrofia do nível escolhido, com progressão de cargas.',
    ];
    return {
      template, templateLabel: TEMPLATES[template].label, anatomyModel: template, level, equipment,
      limitations: [], lowerEmphasis,
      profile: { gender: template, goal, goalLabel, level, equipment, rationale },
      rationale,
    };
  }

  const LIMITATIONS = {
    shoulder: {
      label: 'Ombro sensível',
      why: 'Evita empurrar acima da cabeça, desenvolvimento, remada alta e padrões atrás da cabeça.',
      blocked: /(overhead|acima da cabeca|acima da cabeca|militar|military|arnold|desenvolvimento|shoulder press|press behind|behind the neck|behind neck|atras da cabeca|atras do pescoco|upright row|remada alta|dip|paralela|mergulho|handstand|pike push|push press|clean and press|thruster|inverted row|face pull|high pull)/,
    },
    knee: {
      label: 'Joelho sensível',
      why: 'Evita saltos, agachamentos profundos livres, afundos, passadas, step-up, hack e movimentos de joelho sem apoio; mantém máquinas controladas como prensa e extensora.',
      blocked: /(jump|salto|salt|pliometr|plyo|squat|agachamento|lunge|afundo|avanco|passada|step.?up|step up|hack|sissy|pistol|kneeling|ajoelh|bulgarian|wall sit|wall_sit|box squat|smith machine squat|split squat|hip thrust.*single|single.?leg.*squat|levantamento olimpico|clean|snatch)/,
    },
    lowerBack: {
      label: 'Coluna/lombar sensível',
      why: 'Evita levantamento terra, bom dia, remadas curvadas, agachamento livre, hiperextensão e padrões de dobradiça com carga axial.',
      blocked: /(deadlift|levantamento terra|terra |good morning|bent.?over|bent over|remada curvada|hyperextension|hiperextensao|back extension|extensao lombar|rack pull|rdl|stiff|barbell squat|front squat|back squat|agachamento livre|agachamento com barra|hack squat|smith machine squat|smith machine hack|windmill|moinho|russian twist|side bend with barbell|side bend.*barra|landmine)/,
    },
  };

  // Regras de slots. A ordem de preferência define a sequência lógica da sessão.
  // `anchor: true` preserva o exercício fundamental entre ciclos; os demais rodam de forma sistemática.
  const SLOT_RULES = {
    'Peito': [
      { key: 'chest_press_h', anchor: true, mechanic: 'Composto', families: ['press_h'], test: a => /(supino|bench press|flexao|push.?up|pushup|chest press|floor press)/.test(a.norm) && !/(inclinad|declinad|incline|decline)/.test(a.norm), prefer: a => /(supino reto com barra|supino com halteres|barbell bench press|dumbbell bench press|cable chest press|supino na polia|supino maquina|machine bench press|flexao de bracos)/.test(a.norm), preferIds: ['Barbell_Bench_Press_-_Medium_Grip', 'Dumbbell_Bench_Press', 'Cable_Chest_Press'], avoid: /(guillotine|guilhotina|behind.?neck|clock|push.?up.*off|smith press.*floor|isometric)/ },
      { key: 'chest_press_v', mechanic: 'Composto', families: ['press_incline', 'press_h'], test: a => /(inclinad|declinad|incline|decline|cabo|cable|halter|dumbbell|maquina|machine|kettle|floor|around|pullover|smith)/.test(a.norm), prefer: a => /(inclinad|incline|declinad|decline)/.test(a.norm), preferIds: ['Barbell_Incline_Bench_Press_-_Medium_Grip', 'Hammer_Grip_Incline_DB_Bench_Press', 'Incline_Cable_Chest_Press', 'Decline_Barbell_Bench_Press'], avoid: /(guillotine|guilhotina|behind.?neck|clock|bodyweight)/ },
      { key: 'chest_fly', mechanic: 'Isolado', families: ['fly'], test: a => /(crucifixo|voador|fly|flye|crossover|peck|butterfly|iron cross)/.test(a.norm), prefer: a => /(butterfly|voador peitoral|cable crossover|crucifixo cruzado na polia|flat bench cable flyes|crucifixo com halteres|dumbbell flyes|peck)/.test(a.norm), preferIds: ['Butterfly', 'Cable_Crossover', 'Flat_Bench_Cable_Flyes', 'Dumbbell_Flyes'], avoid: /(bodyweight)/ },
    ],
    'Tríceps': [
      { key: 'tri_pushdown', anchor: true, mechanic: 'Isolado', families: ['pushdown'], test: a => /(pushdown|push down|triceps na polia|cabo.*triceps|cable.*triceps|cable.*pushdown|rope.*pushdown)/.test(a.norm), preferIds: ['Triceps_Pushdown'], prefer: a => a.id === 'Triceps_Pushdown' || /pushdown/.test(a.norm) },
      { key: 'tri_overhead', mechanic: 'Isolado', families: ['overhead'], test: a => /(overhead|acima da cabeca|frances|french|skull|testa|lying.*extension|deitad.*extension)/.test(a.norm), prefer: a => /(cable rope overhead|triceps acima da cabeca|corda.*acima|lying triceps press|triceps testa deitado|dumbbell.*overhead|frances)/.test(a.norm), preferIds: ['Cable_Rope_Overhead_Triceps_Extension', 'Lying_Triceps_Press'], avoid: /(behind the head|atras da cabeca|press to chin|body-up|close.?grip)/ },
      { key: 'tri_other', mechanic: 'Isolado', families: ['kickback', 'extension', 'other'], test: a => /(kickback|coice|extension|extensao|diamond|bench dip|close grip|mergulho)/.test(a.norm), prefer: a => /(kickback|coice|cable lying triceps|cable one arm|rope|v-bar|barra v)/.test(a.norm), preferIds: ['Tricep_Dumbbell_Kickback', 'Cable_Lying_Triceps_Extension', 'Cable_One_Arm_Tricep_Extension', 'Reverse_Grip_Triceps_Pushdown'], avoid: /(body-up|close.?grip|bench dip|diamond|mergulho)/ },
    ],
    'Costas': [
      { key: 'back_vertical', anchor: true, mechanic: 'Composto', families: ['vertical'], test: a => /(puxada|pulldown|pull.?up|pullup|chin.?up|chin up|barra fixa|muscle.?up|lat pulldown)/.test(a.norm), prefer: a => a.id === 'Wide-Grip_Lat_Pulldown' || /(lat pulldown|puxada na polia|pull.?up|chin.?up|barra fixa)/.test(a.norm) },
      { key: 'back_row', mechanic: 'Composto', families: ['row'], test: a => /(remada|row|remo|inverted|kneeling.*row)/.test(a.norm), prefer: a => /(seated cable|remada sentada|remada baixa|cable row|lying t.?bar|remada cavalinho apoiada|dumbbell incline row|remada inclinada com halteres|machine row)/.test(a.norm), preferIds: ['Seated_Cable_Rows', 'Dumbbell_Incline_Row', 'Lying_T-Bar_Row'] },
      { key: 'back_other', families: ['pullover', 'row'], test: a => /(pullover|pull.?over|straight.?arm|extensao.*ombro|remada|row)/.test(a.norm), prefer: a => /(pullover|straight.?arm)/.test(a.norm), avoid: /(bent.?over two.?arm long bar|bent over two arm long bar)/ },
    ],
    'Bíceps': [
      { key: 'biceps_curl', anchor: true, mechanic: 'Isolado', families: ['curl'], test: a => /(rosca|curl)/.test(a.norm) && !/(martelo|hammer|inversa|reverse|punho|wrist)/.test(a.norm), preferIds: ['Dumbbell_Bicep_Curl'], prefer: a => /(rosca direta|rosca com halteres|barbell curl|dumbbell bicep curl)/.test(a.norm) },
      { key: 'biceps_alt', mechanic: 'Isolado', families: ['hammer', 'preacher', 'incline'], test: a => /(martelo|hammer|inclinad|incline|scott|preacher|concentrad|concentration|alternad|alternate)/.test(a.norm) },
      { key: 'biceps_other', mechanic: 'Isolado', families: ['cable', 'preacher', 'hammer', 'curl', 'other'], test: a => /(rosca|curl)/.test(a.norm) },
    ],
    'Ombros': [
      { key: 'shoulder_press', anchor: true, mechanic: 'Composto', families: ['press'], test: a => /(desenvolvimento|shoulder press|military press|arnold|overhead press|push press|anti.?gravity press)/.test(a.norm), prefer: a => /(dumbbell shoulder press|desenvolvimento com halteres|barbell shoulder press|desenvolvimento com barra|machine shoulder|military press|desenvolvimento militar|cable shoulder press|desenvolvimento na polia)/.test(a.norm), preferIds: ['Dumbbell_Shoulder_Press', 'Barbell_Shoulder_Press', 'Machine_Shoulder_Military_Press', 'Cable_Shoulder_Press'], avoid: /(bradford|cuban|anti.?gravity|bent press|clean.?and.?press|push press|thruster|seesaw|behind.?neck)/ },
      { key: 'shoulder_lateral', mechanic: 'Isolado', families: ['lateral'], test: a => /(elevacao lateral|lateral raise|deltoid raise|lateral deltoid|side lateral)/.test(a.norm) && !/(posterior|rear|invers|lying|deitad|bent.?over)/.test(a.norm), prefer: a => /(side lateral raise|elevacao lateral$|seated side lateral|one-arm side laterals)/.test(a.norm), preferIds: ['Side_Lateral_Raise', 'Seated_Side_Lateral_Raise', 'One-Arm_Side_Laterals'] },
      { key: 'shoulder_rear', mechanic: 'Isolado', families: ['rear', 'front', 'other'], test: a => /(posterior|rear|face pull|crucifixo inverso|reverse fly|reverse flye|back fly|high pull|pull apart|elevacao frontal|front raise)/.test(a.norm) && !/(lateral raise)/.test(a.norm), prefer: a => /(face pull|puxada ao rosto|reverse flyes|crucifixo inverso|cable rear delt fly|crucifixo inverso na polia)/.test(a.norm), preferIds: ['Reverse_Flyes', 'Cable_Rear_Delt_Fly', 'Reverse_Machine_Flyes'] },
    ],
    'Abdômen': [
      { key: 'abs_crunch', anchor: true, families: ['crunch'], test: a => /(abdominal|crunch|sit.?up|sit up)/.test(a.norm) && !/(maquina|machine)/.test(a.norm), prefer: a => /(abdominal curto|crunches|3.?4 sit.?up|abdominal parcial|abdominal no solo|crunch.*hands)/.test(a.norm) },
      { key: 'abs_raise', families: ['raise'], test: a => /(elevacao de pernas|leg raise|leg raises|knee raise|hip raise|reverse crunch|hanging|flutter|bicicleta|bicycle|air bike|bent.?knee hip raise)/.test(a.norm), prefer: a => /(bent.?knee hip raise|elevacao do quadril com joelhos|flat bench lying leg raise|elevacao de pernas deitado no banco|hanging leg raise|elevacao de pernas suspensa|leg raises)/.test(a.norm) },
      { key: 'abs_other', families: ['plank', 'rollout', 'twist', 'other'], test: a => /(prancha|plank|rollout|roda abdominal|ab roller|side bend|russian twist|torcao|twist|windmill|dead bug|hollow|cable crunch|crunch.*polia|pallof)/.test(a.norm), prefer: a => /(ab roller|roda abdominal|plank|prancha|barbell ab rollout|rolamento abdominal|cable crunch|abdominal na polia|dead bug|hollow)/.test(a.norm), preferIds: ['Barbell_Ab_Rollout', 'Ab_Roller', 'Plank', 'Cable_Crunch'], avoid: /(windmill|moinho|side bend|flexao lateral|russian twist|torcao)/ },
    ],
    'Quadríceps': [
      { key: 'quad_legpress', anchor: true, mechanic: 'Composto', families: ['leg_press'], test: a => /(prensa|leg press)/.test(a.norm), preferIds: ['Leg_Press'] },
      { key: 'quad_squat', mechanic: 'Composto', families: ['squat'], test: a => /(agachamento|squat|hack)/.test(a.norm) && !/(prensa|leg press)/.test(a.norm), preferIds: ['Barbell_Squat', 'Hack_Squat', 'Goblet_Squat'] },
      { key: 'quad_lunge', mechanic: 'Composto', families: ['lunge'], test: a => /(afundo|avanco|passada|lunge|step.?up|step up|split squat|bulgarian|subida|box step)/.test(a.norm), prefer: a => /(afundo|avanco|passada|bulgarian|bulgaro|subida no banco com halteres|step.?up.*halter)/.test(a.norm), preferIds: ['Dumbbell_Lunges', 'Split_Squat_with_Dumbbells', 'Dumbbell_Step_Ups', 'Barbell_Walking_Lunge', 'Barbell_Lunge', 'Dumbbell_Rear_Lunge'] },
      { key: 'quad_ext', mechanic: 'Isolado', families: ['extension'], test: a => /(extensora|leg extension|extension)/.test(a.norm) },
    ],
    'Panturrilhas': [
      { key: 'calf_standing', anchor: true, families: ['standing'], test: a => /(em pe|em pe|standing|donkey|burro|rocking|smith machine calf|calf press)/.test(a.norm) && !/(sentado|seated)/.test(a.norm), preferIds: ['Standing_Calf_Raises', 'Smith_Machine_Calf_Raise', 'Calf_Press_On_The_Leg_Press_Machine', 'Calf_Press'] },
      { key: 'calf_seated', families: ['seated'], test: a => /(sentado|seated)/.test(a.norm), preferIds: ['Seated_Calf_Raise', 'Dumbbell_Seated_One-Leg_Calf_Raise', 'Barbell_Seated_Calf_Raise'] },
    ],
    'Posteriores': [
      { key: 'ham_hinge', anchor: true, mechanic: 'Composto', families: ['hinge'], test: a => /(stiff|romanian|rdl|deadlift|terra|good morning|hinge|levantamento terra)/.test(a.norm), prefer: a => /(romanian|terra romeno|stiff.?leg.*dumbbell|stiff.?leg.*barbell|terra com pernas estendidas)/.test(a.norm), preferIds: ['Romanian_Deadlift', 'Stiff-Legged_Dumbbell_Deadlift', 'Stiff-Legged_Barbell_Deadlift'], avoid: /(clean|snatch|swing|balanco)/ },
      { key: 'ham_curl', families: ['curl'], test: a => /(flexora|leg curl|curl.*(perna|ham|leg)|nordic|glute.?ham|ball.*curl|bola.*flexora)/.test(a.norm), prefer: a => /(seated leg curl|lying leg curls|ball leg curl|flexora|leg curl)/.test(a.norm), preferIds: ['Seated_Leg_Curl', 'Lying_Leg_Curls'] },
      { key: 'ham_other', families: ['other', 'hinge', 'curl'], test: a => /(good morning|deadlift|hip extension|extensao de quadril|glute.?ham|hyperextension|back extension|puxada de quadril|pull.?through|leg curl|flexora|nordic)/.test(a.norm), prefer: a => /(glute.?ham|nordic|flexao nordica|leg curl|flexora|extensao de quadril|hip extension)/.test(a.norm), preferIds: ['Natural_Glute_Ham_Raise', 'Floor_Glute-Ham_Raise', 'Lying_Leg_Curls', 'Seated_Leg_Curl'], avoid: /(swing|balanco|clean|snatch|one.?arm.*swing|bom dia|good morning|levantamento terra|deadlift)/ },
    ],
    'Glúteos': [
      { key: 'glute_thrust', anchor: true, mechanic: 'Composto', families: ['thrust'], test: a => /(hip thrust|glute bridge|bridge|ponte|elevacao pelvica|elevacao de pelvis|glute bridge)/.test(a.norm), prefer: a => /(barbell hip thrust|elevacao pelvica com barra|barbell glute bridge|ponte de gluteos com barra|hip thrust)/.test(a.norm), preferIds: ['Barbell_Hip_Thrust', 'Barbell_Glute_Bridge'] },
      { key: 'glute_lunge', mechanic: 'Composto', families: ['lunge', 'squat'], allowSecondaryGroup: true, test: a => /(lunge|afundo|avanco|passada|step.?up|step up|bulgarian|split squat|agachamento|squat|kneeling squat|sumo)/.test(a.norm), prefer: a => /(afundo|avanco|passada|bulgarian|bulgaro|subida no banco com halteres|step.?up.*halter)/.test(a.norm), preferIds: ['Dumbbell_Lunges', 'Split_Squat_with_Dumbbells', 'Dumbbell_Step_Ups', 'Smith_Single-Leg_Split_Squat', 'Barbell_Walking_Lunge', 'Barbell_Lunge', 'Dumbbell_Rear_Lunge'] },
      { key: 'glute_iso', mechanic: 'Isolado', families: ['abduction', 'kickback', 'bridge'], test: a => /(abdutor|abductor|abducao|abduction|kickback|coice|gluteo|glute bridge|ponte|leg lift|butt lift|hip extension|extensao de quadril)/.test(a.norm) },
      { key: 'glute_other', families: ['kickback', 'abduction', 'bridge', 'other'], test: a => /(kickback|coice|abdutor|abductor|abduction|glute|ponte|bridge|hip extension|extensao de quadril|swing|puxada de quadril|pull.?through)/.test(a.norm) },
    ],
  };

  const GLUTE_EMPHASIS_SLOT = {
    key: 'glute_emphasis', group: 'Glúteos', anchor: false, mechanic: 'Isolado', families: ['abduction', 'kickback', 'bridge'], test: a => /(abdutor|abductor|abducao|abduction|kickback|coice|glute bridge|ponte|leg lift|butt lift|hip extension|extensao de quadril)/.test(a.norm),
  };

  function familyFor(a, group) {
    const n = a.norm;
    if (group === 'Peito') {
      if (/(crucifixo|voador|fly|flye|crossover|peck|butterfly|iron cross)/.test(n) || a.mechanic === 'Isolado') return 'fly';
      if (/(inclinad|declinad|incline|decline)/.test(n)) return 'press_incline';
      return 'press_h';
    }
    if (group === 'Tríceps') {
      if (/(overhead|acima da cabeca|frances|french|skull|testa|lying.*extension|deitad.*extension)/.test(n)) return 'overhead';
      if (/(pushdown|triceps na polia)/.test(n)) return 'pushdown';
      if (/(kickback|coice)/.test(n)) return 'kickback';
      return 'extension';
    }
    if (group === 'Costas') {
      if (/(puxada|pulldown|pull.?up|pullup|chin.?up|barra fixa|muscle.?up)/.test(n)) return 'vertical';
      if (/(pullover|pull.?over|straight.?arm)/.test(n)) return 'pullover';
      if (/(remada|row|remo|inverted|kneeling.*row)/.test(n)) return 'row';
      return 'other';
    }
    if (group === 'Bíceps') {
      if (/(martelo|hammer)/.test(n)) return 'hammer';
      if (/(scott|preacher|concentrad|concentration)/.test(n)) return 'preacher';
      if (/(inclinad|incline)/.test(n)) return 'incline';
      if (a.equip === 'Polia' || /(cabo|cable)/.test(n)) return 'cable';
      if (/(rosca|curl)/.test(n)) return 'curl';
      return 'other';
    }
    if (group === 'Ombros') {
      if (/(desenvolvimento|shoulder press|military|arnold|overhead press|push press|anti.?gravity press)/.test(n)) return 'press';
      if (/(posterior|rear|face pull|reverse fly|crucifixo inverso|back fly|high pull|pull apart|invers)/.test(n)) return 'rear';
      if (/(elevacao lateral|lateral raise|deltoid raise|side lateral)/.test(n) && !/(posterior|rear|invers)/.test(n)) return 'lateral';
      if (/(elevacao frontal|front raise)/.test(n)) return 'front';
      return 'other';
    }
    if (group === 'Abdômen') {
      if (/(prancha|plank|rollout|roda abdominal|ab roller|dead bug|hollow)/.test(n)) return 'plank';
      if (/(elevacao de pernas|leg raise|knee raise|hip raise|reverse crunch|hanging|flutter|bicicleta|bicycle|air bike|bent.?knee hip raise)/.test(n)) return 'raise';
      if (/(abdominal|crunch|sit.?up|sit up)/.test(n)) return 'crunch';
      if (/(torcao|twist|russian|side bend|windmill|pallof)/.test(n)) return 'twist';
      return 'other';
    }
    if (group === 'Quadríceps') {
      if (/(prensa|leg press)/.test(n)) return 'leg_press';
      if (/(extensora|leg extension)/.test(n) || a.mechanic === 'Isolado') return 'extension';
      if (/(afundo|avanco|passada|lunge|step.?up|step up|split squat|bulgarian|subida)/.test(n)) return 'lunge';
      if (/(agachamento|squat|hack)/.test(n)) return 'squat';
      return 'other';
    }
    if (group === 'Panturrilhas') {
      if (/(sentado|seated)/.test(n)) return 'seated';
      return 'standing';
    }
    if (group === 'Posteriores') {
      if (/(stiff|romanian|rdl|deadlift|terra|good morning|hinge|levantamento terra)/.test(n)) return 'hinge';
      if (/(flexora|leg curl|curl.*(perna|ham|leg)|nordic|glute.?ham|ball.*curl|bola.*flexora)/.test(n)) return 'curl';
      return 'other';
    }
    if (group === 'Glúteos') {
      if (/(hip thrust|glute bridge|bridge|ponte|elevacao pelvica|elevacao de pelvis)/.test(n)) return 'bridge';
      if (/(abdutor|abductor|abducao|abduction)/.test(n)) return 'abduction';
      if (/(kickback|coice)/.test(n)) return 'kickback';
      if (/(lunge|afundo|avanco|passada|step.?up|step up|bulgarian|split squat|agachamento|squat|kneeling squat)/.test(n)) return 'lunge';
      return 'other';
    }
    return 'other';
  }

  function secondaryGroups(a) {
    const set = new Set();
    for (const muscle of a.secondary) {
      for (const [group, members] of Object.entries(GROUP_MUSCLES)) {
        if (members.includes(muscle)) set.add(group);
      }
    }
    for (const g of a.groups) set.delete(g);
    return [...set];
  }

  // Exclui padrões arcaicos/em desuso e máquinas obsoletas das alternativas de troca.
  const ARCHAIC_EXERCISE_PATTERNS = /(behind.?the.?neck|atras da cabeca|atras do corpo|por tras|guilhotina|guillotine|jefferson|sissy|zercher|good morning|bom dia|maquina de alavanca|leverage|lying machine|agachamento deitado|agachamento na cadeira|chair squat|reverse hyper|extensao lombar reversa|banco de gluteos|standing leg curl|flexao de joelho em pe|encolhimento na maquina de panturrilha|calf-machine|smith machine hip raise|elevacao de quadril na barra guiada|smith machine hang|encaixe alto suspenso|smith machine pistol|agachamento pistola na barra|smith machine reverse calf|smith machine behind|encolhimento por tras|smith machine one-arm|remada alta unilateral|smith machine leg press|prensa de pernas na barra|smith machine stiff|terra com pernas estendidas na barra guiada|arrancada em avanco|rocky|gironda|otis|svend|london bridge|wrist roller|enrolador de punhos|pescoco|neck|treno|sled|cordas navais|battling|rope climb|subida na corda|muscle.?up|kipping|argolas|ring|platform hamstring|balance board|prancha de equilibrio|compressao manual|pin[cç]a de anilhas|plate pinch|hand squeeze|abraco.*urso|bear hug|soviet|turco|turkish|windmill|moinho|russian twist|giro russo|side bend|flexao lateral|hyperextension|extensao lombar no banco|snatch|clean|jerk|arranco|arremesso|encaixe|salto|jump|pliometr|plyo|handstand|pike push|burpee|rosca deitada em banco alto|correntes|elasticos suspensos|elastico.*suspens|suspens.*elastico|agachamento aberto|agachamento ate o banco|agachamento na caixa|agachamento com barra atras|overhead squat|peso russo acima da cabeca)/;
  const ARCHAIC_EQUIPMENT = new Set(['Outro', 'Bola medicinal']);
  const CURRENT_EQUIPMENT_WEIGHT = { Halteres: 20, 'Barra reta': 18, Polia: 18, 'Barra W': 16, 'Peso russo': 14, 'Máquina': 12, Elásticos: 8, 'Peso corporal': 6, 'Bola suíça': 4 };
  const isModernExercise = a => !ARCHAIC_EXERCISE_PATTERNS.test(a.norm) && !ARCHAIC_EQUIPMENT.has(a.equip);

  function createEngine(catalog, options = {}) {
    const mediaSet = options.mediaSet instanceof Set ? options.mediaSet : new Set(options.mediaIds || []);
    const records = catalog.map(r => {
      const normName = norm(`${r.n} ${r.en || ''}`);
      const groups = Object.entries(GROUP_MUSCLES).filter(([, members]) => r.m.some(m => members.includes(m))).map(([g]) => g);
      const a = {
        id: r.id, index: r.i, raw: r, name: r.n, nameEn: r.en || '', norm: normName,
        equip: r.t[0], level: r.t[1], category: r.t[2], action: r.t[3], mechanic: r.t[4],
        primary: r.m.slice(), secondary: r.s.slice(), groups,
        strength: STRENGTH_CATEGORIES.has(r.t[2]) && ['Composto', 'Isolado'].includes(r.t[4]),
        compound: r.t[4] === 'Composto', isolation: r.t[4] === 'Isolado',
        bodyweight: r.t[0] === 'Peso corporal',
        hasMedia: mediaSet.has(r.id),
        instructions: r.p || [], flags: r.f || [],
      };
      a.secondaryGroups = secondaryGroups(a);
      return a;
    });
    const byId = new Map(records.map(a => [a.id, a]));

    function allowedByEquipment(a, equipment) {
      const mode = EQUIPMENT_MODES[equipment] || EQUIPMENT_MODES.academy;
      return !mode.blocked || !mode.blocked.has(a.equip);
    }
    function allowedByLevel(a, levelKey) {
      const chosen = LEVEL_LABEL[levelKey] || LEVEL_LABEL.intermediate;
      return LEVEL_RANK[a.level] <= LEVEL_RANK[chosen];
    }
    function allowedByLimitations(a, limitations = []) {
      for (const key of limitations) {
        const lim = LIMITATIONS[key];
        if (lim && lim.blocked.test(a.norm)) return false;
      }
      return true;
    }
    function family(a, group) { return familyFor(a, group); }

    function familyOrder(group) {
      const order = new Map();
      (SLOT_RULES[group] || []).forEach((def, i) => {
        for (const fam of def.families || []) if (!order.has(fam)) order.set(fam, i);
      });
      return order;
    }

    function alternativesFor(exerciseId, options = {}) {
      const orig = byId.get(exerciseId);
      if (!orig || !options.group) return [];
      const group = options.group;
      const equipment = EQUIPMENT_MODES[options.equipment] ? options.equipment : 'academy';
      const levelLabel = LEVEL_LABEL[options.level] || LEVEL_LABEL.intermediate;
      const levelRank = LEVEL_RANK[levelLabel] || LEVEL_RANK.Intermediário;
      const limitations = Array.isArray(options.limitations) ? options.limitations : [];
      const limit = Math.max(1, Number.isInteger(options.limit) ? options.limit : 2);
      const excludeIds = options.excludeIds instanceof Set ? options.excludeIds : new Set(options.excludeIds || []);
      const order = familyOrder(group);
      const origFam = family(orig, group);
      const origIdx = order.has(origFam) ? order.get(origFam) : -1;
      const slotDefs = SLOT_RULES[group] || [];
      const validFams = new Set(slotDefs.flatMap(d => d.families || []));
      const pool = records.filter(a => a.id !== exerciseId && a.strength && a.groups.includes(group) &&
        isModernExercise(a) &&
        allowedByEquipment(a, equipment) && allowedByLimitations(a, limitations));
      const sameMachine = (a, fam) => fam === origFam && a.equip === orig.equip;
      const functional = validFams.size && validFams.has(origFam)
        ? pool.filter(a => validFams.has(family(a, group)))
        : pool;
      const differentMachine = functional.filter(a => !sameMachine(a, family(a, group)));
      const candidates = differentMachine.length ? differentMachine : functional;
      const scored = candidates.map(a => {
        const fam = family(a, group);
        const idx = order.has(fam) ? order.get(fam) : -1;
        const def = slotDefs.find(d => (d.families || []).includes(fam)) || slotDefs.find(d => d.test?.(a));
        let score = 0;
        if (a.mechanic === orig.mechanic) score += 40;
        if (fam === origFam) score += 100;
        else if (origIdx >= 0 && idx >= 0) score += Math.max(0, 70 - 30 * Math.abs(idx - origIdx));
        if (sameMachine(a, fam)) score -= 80;
        if (a.equip !== orig.equip) score += 10;
        score += CURRENT_EQUIPMENT_WEIGHT[a.equip] || 0;
        if (def && (def.preferIds?.includes(a.id) || def.prefer?.(a))) score += 25;
        if ((LEVEL_RANK[a.level] || 0) <= levelRank) score += 5;
        if (a.level === levelLabel) score += 2;
        return { a, score };
      }).sort((x, y) => y.score - x.score || x.a.name.localeCompare(y.a.name, 'pt-BR'));
      const picked = [], seen = new Set();
      for (const { a } of scored) {
        if (excludeIds.has(a.id)) continue;
        picked.push(a); seen.add(a.id);
        if (picked.length >= limit) return picked;
      }
      for (const { a } of scored) {
        if (seen.has(a.id)) continue;
        picked.push(a); seen.add(a.id);
        if (picked.length >= limit) break;
      }
      return picked;
    }

    function daySlots(templateId, weekday, lowerEmphasis) {
      const template = TEMPLATES[templateId] || TEMPLATES.male;
      const meta = template.days[weekday];
      if (!meta) return null;
      const slots = [];
      if (meta.kind === 'upper') {
        const perGroup = meta.perGroup || 3;
        meta.groups.forEach((group, order) => {
          SLOT_RULES[group].slice(0, perGroup).forEach((def, i) => slots.push({ ...def, group, order, emphasis: false }));
        });
      } else if (meta.kind === 'glutes_core') {
        SLOT_RULES['Glúteos'].slice(0, 2).forEach((def, i) => slots.push({ ...def, group: 'Glúteos', order: 0, emphasis: false }));
        SLOT_RULES['Abdômen'].slice(0, 3).forEach((def, i) => slots.push({ ...def, group: 'Abdômen', order: 1, emphasis: false }));
      } else if (meta.kind === 'quads') {
        SLOT_RULES['Quadríceps'].slice(0, 4).forEach((def, i) => slots.push({ ...def, group: 'Quadríceps', order: 0, emphasis: false }));
        SLOT_RULES['Panturrilhas'].slice(0, 2).forEach((def, i) => slots.push({ ...def, group: 'Panturrilhas', order: 1, emphasis: false }));
        if (lowerEmphasis) slots.push({ ...GLUTE_EMPHASIS_SLOT, order: 2, emphasis: true });
      } else if (meta.kind === 'hams') {
        SLOT_RULES['Posteriores'].slice(0, 3).forEach((def, i) => slots.push({ ...def, group: 'Posteriores', order: 0, emphasis: false }));
        SLOT_RULES['Glúteos'].slice(0, lowerEmphasis ? 4 : 3).forEach((def, i) => slots.push({ ...def, group: 'Glúteos', order: 1, emphasis: false }));
      }
      return slots;
    }

    function prescriptionFor(a, levelKey, group) {
      const level = levelKey || 'intermediate';
      const iso = a.isolation;
      let repsMin, repsMax;
      if (group === 'Abdômen' || group === 'Panturrilhas') {
        repsMin = level === 'beginner' ? 12 : 10; repsMax = 15;
      } else if (iso) {
        repsMin = level === 'beginner' ? 10 : 8; repsMax = level === 'beginner' ? 15 : 12;
      } else {
        repsMin = level === 'beginner' ? 8 : 6; repsMax = level === 'beginner' ? 12 : 10;
      }
      const sets = (level === 'advanced' && !iso) ? 4 : 3;
      return {
        sets, repsMin, repsMax,
        restSeconds: iso ? 90 : 120,
        rir: level === 'beginner' ? 3 : level === 'intermediate' ? 2 : 1,
      };
    }

    function pickForSlot(slot, ctx, relaxLevel = false) {
      const basePool = records.filter(a => a.strength &&
        (a.groups.includes(slot.group) || (slot.allowSecondaryGroup && a.secondaryGroups.includes(slot.group))) &&
        allowedByEquipment(a, ctx.equipment) &&
        (relaxLevel || allowedByLevel(a, ctx.levelKey)) &&
        allowedByLimitations(a, ctx.limitations) && !ctx.usedIds.has(a.id));
      const modernPool = basePool.filter(isModernExercise);
      const pool = modernPool.length ? modernPool : basePool;
      if (!pool.length) return { error: 'sem_candidatos', slot: slot.key, group: slot.group };
      let best = null, bestScore = -Infinity;
      for (const a of pool) {
        const fam = family(a, slot.group);
        let score = 0;
        if (slot.test && slot.test(a)) score += 90;
        if (slot.families && slot.families.includes(fam)) score += 40;
        if (slot.mechanic && a.mechanic === slot.mechanic) score += 20;
        if (slot.prefer && slot.prefer(a)) score += 45;
        if (slot.preferIds && slot.preferIds.includes(a.id)) score += 45 - slot.preferIds.indexOf(a.id) * 6;
        if (slot.avoid && slot.avoid.test(a.norm)) score -= 110;
        if (ctx.mediaSet.has(a.id)) score += 12;
        if (ctx.usedFamilies.has(slot.group + ':' + fam) && !slot.allowRepeatFamily) score -= 55;
        if (slot.anchor) {
          const prevId = ctx.prevBySlot.get(`${ctx.weekday}:${slot.key}`);
          if (prevId === a.id) score += 500;
        } else if (ctx.prevCycleIds.has(a.id)) {
          score -= 70;
        }
        if (!relaxLevel) {
          if (a.level === ctx.levelLabel) score += 3;
          else if (LEVEL_RANK[a.level] < LEVEL_RANK[ctx.levelLabel]) score += 5;
        } else if (LEVEL_RANK[a.level] > LEVEL_RANK[ctx.levelLabel]) {
          score -= 10;
        }
        // Evita depender de "Outro" quando há alternativa dedicada, sem excluir.
        if (ctx.equipment === 'home' && a.equip === 'Outro') score -= 4;
        if (score > bestScore) { best = a; bestScore = score; }
      }
      return { a: best, index: pool.indexOf(best), count: pool.length };
    }

    function buildCycle(params = {}) {
      const cycleIndex = Number.isInteger(params.cycleIndex) ? params.cycleIndex : 0;
      const templateId = params.template === 'female' ? 'female' : 'male';
      const levelKey = LEVEL_LABEL[params.level] ? params.level : (params.level || 'intermediate');
      const levelLabel = LEVEL_LABEL[levelKey] || LEVEL_LABEL.intermediate;
      const equipment = EQUIPMENT_MODES[params.equipment] ? params.equipment : 'academy';
      const limitations = (Array.isArray(params.limitations) ? params.limitations : []).filter(k => LIMITATIONS[k]);
      const lowerEmphasis = Boolean(params.lowerEmphasis) && templateId === 'female';
      const previousCycle = params.previousCycle || null;
      const prevCycleIds = new Set();
      const prevBySlot = new Map();
      if (previousCycle?.days) {
        for (const [wd, day] of Object.entries(previousCycle.days)) {
          if (!day) continue;
          for (const ex of day.exercises) {
            prevCycleIds.add(ex.id);
            prevBySlot.set(`${wd}:${ex.slotKey}`, ex.id);
          }
        }
      }
      const template = TEMPLATES[templateId];
      const days = {};
      const usedIds = new Set();
      const warnings = [];
      for (const weekday of [1, 2, 3, 4, 5]) {
        const meta = template.days[weekday];
        const slots = daySlots(templateId, weekday, lowerEmphasis);
        if (!meta || !slots) { days[weekday] = null; continue; }
        const usedFamilies = new Set();
        const exercises = [];
        let totalSets = 0;
        slots.forEach((slot, slotIdx) => {
          const ctx = { weekday, levelKey, levelLabel, equipment, limitations, usedIds, usedFamilies, prevBySlot, prevCycleIds, mediaSet };
          let picked = pickForSlot(slot, ctx, false);
          let usedRelaxedLevel = false;
          if (!picked.a && picked.error === 'sem_candidatos') {
            // Relaxa apenas a preferência de nível (nunca equipamento ou limitação) antes de reduzir o slot.
            picked = pickForSlot(slot, ctx, true);
            usedRelaxedLevel = Boolean(picked.a);
          }
          if (!picked.a) {
            warnings.push(`Sem candidato compatível para ${slot.group} em ${meta.title} com os filtros atuais`);
            return;
          }
          if (usedRelaxedLevel) {
            // Ajuste de disponibilidade, não de segurança; registrado apenas como informação.
            warnings.push(`Exercício de nível diferente usado para completar ${slot.group} em ${meta.title}`);
          }
          const a = picked.a;
          const pres = prescriptionFor(a, levelKey, slot.group);
          const fam = family(a, slot.group);
          usedIds.add(a.id); usedFamilies.add(slot.group + ':' + fam);
          exercises.push({ index: a.index, id: a.id, name: a.name, group: slot.group, slotKey: slot.key, family: fam, anchor: Boolean(slot.anchor), emphasis: Boolean(slot.emphasis), order: slot.order, ...pres });
          totalSets += pres.sets;
        });
        const groups = [...new Set(slots.map(s => s.group))];
        const complementary = {};
        for (const ex of exercises) {
          const a = byId.get(ex.id);
          if (!a) continue;
          for (const sg of a.secondaryGroups) complementary[sg] = (complementary[sg] || 0) + 0.5;
        }
        days[weekday] = {
          weekday, title: meta.title, kind: meta.kind, groups, template: templateId,
          exercises, totalSets,
          focusLabel: meta.kind === 'upper' ? `${meta.groups[0]} + ${meta.groups[1]}` : meta.title,
        };
      }
      return {
        index: cycleIndex, template: templateId, level: levelKey, equipment,
        limitations, lowerEmphasis, generatedFrom: previousCycle?.index ?? null,
        days, warnings,
      };
    }

    function weeklyVolume(cycle) {
      const totals = {};
      if (!cycle?.days) return totals;
      for (const day of Object.values(cycle.days)) {
        if (!day) continue;
        for (const ex of day.exercises) {
          const a = byId.get(ex.id);
          if (!a) continue;
          for (const g of a.groups) totals[g] = (totals[g] || 0) + ex.sets;
          for (const g of a.secondaryGroups) totals[g] = (totals[g] || 0) + ex.sets * 0.5;
        }
      }
      return Object.fromEntries(Object.entries(totals).map(([g, v]) => [g, Math.round(v * 2) / 2]));
    }

    function suggestProgression(setRecords, prescription) {
      const done = (setRecords || []).filter(r => r.done);
      if (done.length < prescription.sets) return null;
      if (done.some(r => !Number.isFinite(r.reps) || r.reps < prescription.repsMax)) return null;
      const loaded = done.filter(r => Number.isFinite(r.loadKg) && r.loadKg > 0);
      if (loaded.length === done.length) {
        const base = loaded[loaded.length - 1].loadKg;
        const increment = Math.max(0.5, Math.round(base * 0.05 * 2) / 2);
        const loadKg = Math.round((base + increment) * 100) / 100;
        return { type: 'load', baseLoadKg: base, loadKg, incrementKg: increment, repsMax: prescription.repsMax };
      }
      return { type: 'reps', repsMax: prescription.repsMax };
    }

    function templateDays(templateId) {
      const t = TEMPLATES[templateId] || TEMPLATES.male;
      return [1, 2, 3, 4, 5].map(wd => ({ weekday: wd, ...t.days[wd] }));
    }

    return {
      records, byId, byIndex: new Map(records.map(a => [a.index, a])),
      buildCycle, daySlots, family, weeklyVolume, suggestProgression, templateDays,
      prescriptionFor, alternativesFor,
      getAttrs: id => byId.get(id) || null,
      mediaSet,
    };
  }

  return { createEngine, planFromOnboarding, ONBOARDING_GOALS, TEMPLATES, EQUIPMENT_MODES, LIMITATIONS, LEVEL_LABEL, LEVEL_RANK, GROUP_MUSCLES, norm };
})();
