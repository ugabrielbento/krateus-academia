/* KRATEUS FIT v21 — aplicativo de hipertrofia (offline, DOM puro).
   Depende de: catalog, MEDIA_GIFS, MASCOTS (dados gerados), KrateusEngine, KrateusAnatomy, KrateusLibrary. */
(() => {
  'use strict';
  const EngineNS = globalThis.KrateusEngine;
  // Os 4 GIFs originais aprovados (ou seus substitutos explícitos, como Leg_Press) influenciam a
  // escolha do plano; os demais GIFs da internet apenas ilustram o exercício selecionado.
  const approvedMediaIds = new Set(Object.keys(MEDIA_GIFS || {}).filter(id => (GIF_META?.[id]?.kind || 'approved') === 'approved' || GIF_META?.[id]?.planPreferred));
  const engine = EngineNS.createEngine(catalog, { mediaSet: approvedMediaIds });
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const pad2 = n => String(n).padStart(2, '0');
  const dateStr = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const parseDate = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const todayStr = () => dateStr(new Date());
  const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return dateStr(d); };
  const diffDays = (from, to) => Math.round((parseDate(to) - parseDate(from)) / 86400000);
  const weekdayOf = s => parseDate(s).getDay();
  const weekdayShort = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const monthKeyOf = s => String(s).slice(0, 7);
  const monthLabel = key => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1, 12).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); };
  const fmtDateLong = s => parseDate(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fmtDateMedium = s => `${weekdayShort[weekdayOf(s)]}, ${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
  const fmtDateShort = s => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
  const fmtKg = v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const normalizeTemplate = t => t === 'female' ? 'female' : 'male';
  const normalizeAnatomy = t => t === 'female' ? 'female' : 'male';

  // ---------------- Conta local (offline) e cadastro rápido ----------------
  const AUTH_MIN_PASSWORD = 6;
  const formatCpf = digits => String(digits).replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  const loginLabel = account => account ? (account.loginType === 'cpf' ? formatCpf(account.login) : account.login) : '';
  function isValidCpf(cpf) {
    if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
    const check = len => {
      let sum = 0; for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
      const r = (sum * 10) % 11; return r === 10 ? 0 : r;
    };
    return check(9) === Number(cpf[9]) && check(10) === Number(cpf[10]);
  }
  function normalizeLogin(raw) {
    const value = String(raw ?? '').trim();
    if (!value) return { error: 'Informe CPF, usuário ou e-mail.' };
    if (value.includes('@')) {
      const login = value.toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(login)) return { error: 'E-mail inválido. Confira o endereço.' };
      return { login, type: 'email' };
    }
    if (/^[\d.\-\s]+$/.test(value)) {
      const digits = value.replace(/\D/g, '');
      if (digits.length === 11) return isValidCpf(digits) ? { login: digits, type: 'cpf' } : { error: 'CPF inválido. Confira os 11 dígitos.' };
    }
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(value)) return { error: 'Usuário inválido: use de 3 a 30 letras, números, ponto, hífen ou _.' };
    return { login: value.toLowerCase(), type: 'username' };
  }
  function randomSalt() {
    const bytes = new Uint8Array(16);
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  async function hashPassword(password, salt) {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return null;
    const data = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await subtle.digest('SHA-256', data);
    return 'sha256:' + [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  function freshAuth() { return { account: null, signedIn: false, onboarded: false, legacy: false }; }

  const STORAGE_KEY = 'kfsetsV8';
  const LEGACY_BACKUP_KEY = 'kfsetsV8:pre-v21';
  const SCHEMA = 21;
  const FLAGS = { Peito: true };

  // ---------------- Estado e migração ----------------
  function freshState() {
    return {
      schema: SCHEMA, anatomyModel: 'male', trainingTemplate: 'male', level: 'intermediate', equipment: 'academy',
      limitations: [], lowerEmphasis: false, nextCycleSettings: null, programStart: null, cycles: [], sessions: [],
      activeSessionId: null, xp: 0, lastLoads: {}, lastReps: {}, clearedHistory: {}, imc: [], sound: true, legacyLog: [], legacyMarks: {},
      restChoices: {}, auth: freshAuth(), profile: null,
    };
  }
  function hasExistingData(raw) {
    if (!raw) return false;
    return Boolean(raw.programStart || raw.cycles?.length || raw.sessions?.length || raw.legacyLog?.length || raw.imc?.length || (raw.legacyMarks && Object.keys(raw.legacyMarks).length));
  }
  function loadState() {
    let rawStr = null, raw = null;
    try { rawStr = localStorage.getItem(STORAGE_KEY); raw = rawStr ? JSON.parse(rawStr) : null; } catch { /* corrompido: inicia limpo */ }
    if (!raw || typeof raw !== 'object') return freshState();
    if (raw.schema === SCHEMA) {
      const st = Object.assign(freshState(), raw);
      st.anatomyModel = normalizeAnatomy(st.anatomyModel);
      st.trainingTemplate = normalizeTemplate(st.trainingTemplate);
      st.limitations = Array.isArray(st.limitations) ? st.limitations.filter(k => EngineNS.LIMITATIONS[k]) : [];
      st.cycles = Array.isArray(st.cycles) ? st.cycles : [];
      st.sessions = Array.isArray(st.sessions) ? st.sessions : [];
      st.lastLoads = st.lastLoads && typeof st.lastLoads === 'object' ? st.lastLoads : {};
      st.lastReps = st.lastReps && typeof st.lastReps === 'object' ? st.lastReps : {};
      st.clearedHistory = st.clearedHistory && typeof st.clearedHistory === 'object' ? st.clearedHistory : {};
      st.imc = Array.isArray(st.imc) ? st.imc : [];
      st.legacyLog = Array.isArray(st.legacyLog) ? st.legacyLog : [];
      st.legacyMarks = st.legacyMarks && typeof st.legacyMarks === 'object' ? st.legacyMarks : {};
      st.restChoices = st.restChoices && typeof st.restChoices === 'object' ? st.restChoices : {};
      st.xp = Number.isFinite(st.xp) ? st.xp : 0;
      st.nextCycleSettings = st.nextCycleSettings || null;
      st.programStart = st.programStart || null;
      st.activeSessionId = st.sessions.some(s => s.id === st.activeSessionId && s.status === 'in_progress') ? st.activeSessionId : null;
      // Conta local: estados antigos (sem auth) com dados de treino continuam abertos e não perdem histórico.
      if (raw.auth && typeof raw.auth === 'object') {
        const acc = raw.auth.account;
        st.auth = {
          account: acc && acc.login && acc.passwordHash && acc.salt
            ? { login: String(acc.login), loginType: ['email', 'cpf', 'username'].includes(acc.loginType) ? acc.loginType : 'username', salt: String(acc.salt), passwordHash: String(acc.passwordHash), createdAt: acc.createdAt || null }
            : null,
          signedIn: Boolean(raw.auth.signedIn || raw.auth.legacy), onboarded: Boolean(raw.auth.onboarded), legacy: Boolean(raw.auth.legacy),
        };
      } else if (hasExistingData(raw)) {
        st.auth = { ...freshAuth(), signedIn: true, onboarded: true, legacy: true };
      }
      st.profile = raw.profile && typeof raw.profile === 'object'
        ? { gender: normalizeAnatomy(raw.profile.gender || st.anatomyModel), goal: raw.profile.goal || 'legacy', goalLabel: raw.profile.goalLabel || EngineNS.ONBOARDING_GOALS.legacy.label, level: raw.profile.level || st.level, equipment: raw.profile.equipment || st.equipment }
        : null;
      if (st.auth.onboarded) {
        if (st.profile) st.anatomyModel = normalizeAnatomy(st.profile.gender);
        else st.profile = { gender: st.anatomyModel, goal: 'legacy', goalLabel: EngineNS.ONBOARDING_GOALS.legacy.label, level: st.level, equipment: st.equipment };
      } else { st.profile = null; st.anatomyModel = 'male'; st.trainingTemplate = 'male'; }
      return st;
    }
    // Migração aditiva v15/v18/v19/v20 -> v21; guarda cópia fiel do estado antigo antes de gravar.
    try { if (rawStr && !localStorage.getItem(LEGACY_BACKUP_KEY)) localStorage.setItem(LEGACY_BACKUP_KEY, rawStr); } catch { /* sem espaço */ }
    const oldModel = raw.anatomyModel || raw.model;
    const st = freshState();
    st.anatomyModel = normalizeAnatomy(oldModel);
    st.trainingTemplate = raw.trainingTemplate ? normalizeTemplate(raw.trainingTemplate) : (oldModel === 'female' ? 'female' : 'male');
    st.level = ['beginner', 'intermediate', 'advanced'].includes(raw.level) ? raw.level : 'intermediate';
    st.equipment = ['academy', 'home'].includes(raw.equipment) ? raw.equipment : 'academy';
    st.limitations = Array.isArray(raw.limitations) ? raw.limitations.filter(k => EngineNS.LIMITATIONS[k]) : [];
    st.lowerEmphasis = raw.trainingTemplate ? Boolean(raw.lowerEmphasis) && st.trainingTemplate === 'female' : st.trainingTemplate === 'female';
    st.imc = Array.isArray(raw.imc) ? raw.imc : [];
    st.sound = raw.sound !== false;
    st.legacyLog = Array.isArray(raw.log) ? raw.log : [];
    st.legacyMarks = raw.marks && typeof raw.marks === 'object' ? raw.marks : {};
    st.xp = Array.isArray(raw.log) ? raw.log.length * 10 : 0;
    st.auth = { ...freshAuth(), signedIn: true, onboarded: true, legacy: true };
    st.profile = { gender: st.anatomyModel, goal: 'legacy', goalLabel: EngineNS.ONBOARDING_GOALS.legacy.label, level: st.level, equipment: st.equipment };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch { /* sem espaço */ }
    return st;
  }
  const state = loadState();
  let today = todayStr();
  const ui = { view: 'home', month: monthKeyOf(today), selectedDate: today, currentExIndex: 0, editingSet: null, completedSessionId: null, busy: false, planDirty: false };

  function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { toast('Não foi possível salvar neste navegador.'); } }
  function showToast(msg, ms = 2200) {
    const el = $('#cheer'); if (!el) return; el.textContent = msg; el.hidden = false; el.className = 'pop';
    clearTimeout(showToast._t); showToast._t = setTimeout(() => { el.hidden = true; }, ms);
  }
  const toast = showToast;

  // ---------------- Login, cadastro e onboarding ----------------
  function renderAuth() {
    const hasAccount = Boolean(state.auth.account);
    $('#authTitle').textContent = hasAccount ? 'Entrar na sua conta' : 'Criar sua conta';
    $('#authLead').textContent = hasAccount
      ? 'Use o CPF, usuário ou e-mail cadastrado neste dispositivo e sua senha para continuar de onde parou.'
      : 'Primeiro acesso neste dispositivo. Crie sua conta local (CPF, usuário ou e-mail + senha) para montar seu treino semanal.';
    $('#loginForm').hidden = !hasAccount;
    $('#signupForm').hidden = hasAccount;
    $('#loginError').textContent = '';
    $('#signupError').textContent = '';
    const hint = $('#loginAccountHint');
    if (hint) hint.textContent = hasAccount ? `Conta neste dispositivo: ${loginLabel(state.auth.account)}` : '';
  }
  function syncOnboardingGoalVisibility() {
    const male = $('input[name="onboardGender"]:checked')?.value === 'male';
    const glutes = $('#goalGlutesCard'); if (glutes) glutes.hidden = male;
    if (male) {
      const checked = $('input[name="onboardGoal"]:checked');
      if (!checked || checked.value === 'glutes') { const muscle = $('input[name="onboardGoal"][value="muscle"]'); if (muscle) muscle.checked = true; }
    }
  }
  function renderOnboarding() {
    const err = $('#onboardingError'); if (err) err.textContent = '';
    syncOnboardingGoalVisibility();
  }
  function goToHomeAfterAuth() {
    today = todayStr(); ui.view = 'home'; ui.month = monthKeyOf(today); ui.selectedDate = today;
    ui.currentExIndex = 0; ui.editingSet = null; ui.completedSessionId = null; ui.busy = false;
    ensureCycles(today);
    render();
  }
  async function handleSignup(e) {
    e.preventDefault();
    const err = $('#signupError'); err.textContent = '';
    if (state.auth.account) { err.textContent = 'Já existe uma conta local neste dispositivo. Entre com ela.'; renderAuth(); return; }
    const id = normalizeLogin($('#signupId').value); if (id.error) { err.textContent = id.error; return; }
    const pass = $('#signupPass').value, pass2 = $('#signupPass2').value;
    if (pass.length < AUTH_MIN_PASSWORD) { err.textContent = `A senha precisa ter pelo menos ${AUTH_MIN_PASSWORD} caracteres.`; return; }
    if (pass !== pass2) { err.textContent = 'As senhas não coincidem. Repita a mesma senha.'; return; }
    const btn = $('#signupForm button[type=submit]'); if (btn) btn.disabled = true;
    try {
      const salt = randomSalt(); const passwordHash = await hashPassword(pass, salt);
      if (!passwordHash) { err.textContent = 'Não foi possível proteger a senha neste navegador. Use Chrome ou Edge atualizado.'; return; }
      const hadPlan = hasExistingData(state);
      state.auth.account = { login: id.login, loginType: id.type, salt, passwordHash, createdAt: new Date().toISOString() };
      state.auth.signedIn = true; state.auth.legacy = false;
      state.auth.onboarded = Boolean(state.auth.onboarded || hadPlan);
      save(); e.target.reset();
      if (state.auth.onboarded) goToHomeAfterAuth(); else render();
    } catch { err.textContent = 'Não foi possível criar a conta. Tente novamente.'; }
    finally { if (btn) btn.disabled = false; }
  }
  async function handleLogin(e) {
    e.preventDefault();
    const err = $('#loginError'); err.textContent = '';
    const acc = state.auth.account;
    if (!acc) { err.textContent = 'Não há conta neste dispositivo. Crie sua conta primeiro.'; renderAuth(); return; }
    const id = normalizeLogin($('#loginId').value); if (id.error) { err.textContent = id.error; return; }
    const pass = $('#loginPass').value; if (!pass) { err.textContent = 'Informe sua senha.'; return; }
    const btn = $('#loginForm button[type=submit]'); if (btn) btn.disabled = true;
    try {
      const passwordHash = await hashPassword(pass, acc.salt);
      if (id.login !== acc.login || !passwordHash || passwordHash !== acc.passwordHash) { err.textContent = 'CPF, usuário, e-mail ou senha inválidos.'; return; }
      state.auth.signedIn = true; save(); e.target.reset(); goToHomeAfterAuth();
    } catch { err.textContent = 'Não foi possível entrar. Tente novamente.'; }
    finally { if (btn) btn.disabled = false; }
  }
  function logout() {
    stopRestTimer();
    for (const d of $$('dialog[open]')) { try { d.close(); } catch { /* diálogo já fechado */ } }
    state.auth.signedIn = false; save();
    ui.view = 'home'; render();
  }
  function handleOnboarding(e) {
    e.preventDefault();
    const err = $('#onboardingError'); err.textContent = '';
    const gender = $('input[name="onboardGender"]:checked')?.value;
    if (gender !== 'male' && gender !== 'female') { err.textContent = 'Escolha “Homem” ou “Mulher” para montar seu plano.'; return; }
    const goal = $('input[name="onboardGoal"]:checked')?.value || 'muscle';
    const plan = EngineNS.planFromOnboarding({ gender, goal, level: $('#onboardLevel').value, equipment: $('#onboardEquipment').value });
    Object.assign(state, {
      trainingTemplate: plan.template, anatomyModel: plan.anatomyModel, level: plan.level, equipment: plan.equipment,
      limitations: [], lowerEmphasis: plan.lowerEmphasis, nextCycleSettings: null, programStart: null, cycles: [], restChoices: {},
    });
    state.profile = { ...plan.profile, completedAt: new Date().toISOString() };
    state.auth.onboarded = true; state.auth.legacy = false;
    save();
    goToHomeAfterAuth();
    const structure = plan.template === 'female' ? '3 dias de glúteos e inferiores, 2 de superiores' : '3 dias de superiores, 2 de inferiores';
    showToast(`Plano montado: ${structure}.`, 3600);
  }

  // ---------------- Ciclos e planos ----------------
  function currentSettings() {
    return { template: normalizeTemplate(state.trainingTemplate), level: state.level, equipment: state.equipment, limitations: state.limitations.slice(), lowerEmphasis: Boolean(state.lowerEmphasis) && state.trainingTemplate === 'female' };
  }
  function normalizeSettings(cfg) {
    const template = normalizeTemplate(cfg.template);
    return {
      template, level: ['beginner', 'intermediate', 'advanced'].includes(cfg.level) ? cfg.level : 'intermediate',
      equipment: ['academy', 'home'].includes(cfg.equipment) ? cfg.equipment : 'academy',
      limitations: [...new Set((cfg.limitations || []).filter(k => EngineNS.LIMITATIONS[k]))],
      lowerEmphasis: template === 'female' && Boolean(cfg.lowerEmphasis),
    };
  }
  function sameSettings(a, b) {
    return JSON.stringify(normalizeSettings(a)) === JSON.stringify(normalizeSettings(b));
  }
  function ensureCycles(date = todayStr()) {
    if (!state.programStart) return;
    const idx = Math.max(0, Math.floor(diffDays(state.programStart, date) / 30));
    let changed = false;
    while (state.cycles.length <= idx) {
      const i = state.cycles.length;
      if (i > 0 && state.nextCycleSettings) {
        const applied = normalizeSettings(state.nextCycleSettings);
        state.trainingTemplate = applied.template; state.level = applied.level; state.equipment = applied.equipment;
        state.limitations = applied.limitations; state.lowerEmphasis = applied.lowerEmphasis; state.nextCycleSettings = null;
      }
      const cfg = normalizeSettings(currentSettings());
      const prev = state.cycles[i - 1] || null;
      const cycle = engine.buildCycle({ ...cfg, cycleIndex: i, previousCycle: prev });
      cycle.settings = cfg; cycle.startDate = addDays(state.programStart, i * 30);
      cycle.endDate = addDays(state.programStart, i * 30 + 29); cycle.generatedAt = new Date().toISOString();
      state.cycles.push(cycle); changed = true;
    }
    if (changed) save();
  }
  function cycleIndexForDate(date) {
    if (!state.programStart) return null;
    const diff = diffDays(state.programStart, date);
    if (diff < 0) return null;
    return Math.floor(diff / 30);
  }
  function cycleForDate(date) {
    const idx = cycleIndexForDate(date);
    return idx != null ? state.cycles[idx] || null : null;
  }
  function templateForDate(date) {
    if (state.programStart) {
      const diff = diffDays(state.programStart, date);
      if (diff >= 0) {
        const idx = Math.floor(diff / 30);
        if (state.cycles[idx]) return state.cycles[idx].template;
      }
    }
    if (state.nextCycleSettings) return state.nextCycleSettings.template;
    return state.trainingTemplate;
  }
  function optionalRestDayFor(date, choice) {
    const idx = state.programStart ? Math.max(0, Math.floor(diffDays(state.programStart, date) / 30)) : 0;
    let day = null, futureCycle = false;
    if (state.programStart && state.cycles[idx]) day = state.cycles[idx].days?.[choice] || null;
    if (!day) {
      futureCycle = Boolean(state.programStart);
      const cfg = normalizeSettings(state.nextCycleSettings || currentSettings());
      const prev = state.cycles[state.cycles.length - 1] || null;
      const preview = engine.buildCycle({ ...cfg, cycleIndex: idx, previousCycle: prev });
      day = preview.days?.[choice] || null;
    }
    return { day, cycleIndex: idx, futureCycle };
  }
  function previewDayInfo(date) {
    const wd = weekdayOf(date);
    const tpl = templateForDate(date);
    const meta = EngineNS.TEMPLATES[tpl]?.days[wd];
    if (!meta) {
      const choice = Number(state.restChoices?.[date]);
      const choiceMeta = Number.isInteger(choice) ? EngineNS.TEMPLATES[tpl]?.days[choice] : null;
      if (choiceMeta) {
        const o = optionalRestDayFor(date, choice);
        return { weekday: wd, rest: false, optionalRest: true, chosenWeekday: choice, day: o.day, title: o.day?.title || choiceMeta.title, cycleIndex: o.cycleIndex, futureCycle: o.futureCycle, beforeStart: false, template: tpl };
      }
      return { weekday: wd, rest: true, optional: true, day: null, title: 'Descanso opcional', beforeStart: false, futureCycle: false, template: tpl };
    }
    if (state.programStart && diffDays(state.programStart, date) < 0) {
      return { weekday: wd, rest: false, day: null, title: meta.title, beforeStart: true, futureCycle: false };
    }
    const idx = state.programStart ? Math.floor(diffDays(state.programStart, date) / 30) : 0;
    let day = null, futureCycle = false;
    if (state.programStart && state.cycles[idx]) {
      day = state.cycles[idx].days[wd] || null;
    } else {
      futureCycle = Boolean(state.programStart);
      const cfg = normalizeSettings(state.nextCycleSettings || currentSettings());
      const prev = state.cycles[state.cycles.length - 1] || null;
      const preview = engine.buildCycle({ ...cfg, cycleIndex: idx, previousCycle: prev });
      day = preview.days[wd] || null;
    }
    return { weekday: wd, rest: false, day, title: day?.title || meta.title, cycleIndex: idx, futureCycle, beforeStart: false, template: tpl };
  }
  function dayInfo(date) { return previewDayInfo(date); }
  function cycleDayNumber(date) {
    if (!state.programStart) return null;
    const diff = diffDays(state.programStart, date);
    if (diff < 0) return null;
    return (diff % 30) + 1;
  }

  // ---------------- Sessões e estado do calendário ----------------
  function activeSession() { return state.sessions.find(s => s.id === state.activeSessionId && s.status === 'in_progress') || null; }
  function sessionOnDate(date) {
    const list = state.sessions.filter(s => s.date === date && s.status !== 'abandoned');
    return list.find(s => s.status === 'in_progress') || list.find(s => s.status === 'completed') || null;
  }
  function statusFor(date) {
    const active = activeSession();
    const session = sessionOnDate(date);
    if (session && session.status === 'completed') return 'done';
    if (active && active.date === date) return 'running';
    if (session && session.status === 'in_progress') return 'running';
    if (state.legacyMarks && state.legacyMarks[date]) return 'done';
    const tpl = templateForDate(date);
    const wd = weekdayOf(date);
    if (!EngineNS.TEMPLATES[tpl]?.days[wd]) {
      const choice = Number(state.restChoices?.[date]);
      const choiceMeta = Number.isInteger(choice) ? EngineNS.TEMPLATES[tpl]?.days[choice] : null;
      if (!choiceMeta) return 'rest';
      if (date < today) return 'rest';
      if (!state.programStart) return 'open';
      const diff = diffDays(state.programStart, date);
      if (diff < 0) return 'outside';
      return 'planned';
    }
    if (!state.programStart) return date < today ? 'outside' : 'open';
    const diff = diffDays(state.programStart, date);
    if (diff < 0) return 'outside';
    if (date < today) return 'missed';
    return 'planned';
  }
  const STATUS_META = {
    done: { label: 'Concluído', mark: '✓' }, running: { label: 'Em andamento', mark: '●' }, rest: { label: 'Descanso', mark: '–' },
    missed: { label: 'Falta', mark: '×' }, planned: { label: 'Previsto', mark: '•' }, open: { label: 'Disponível para iniciar', mark: '•' }, outside: { label: 'Antes do início', mark: '' },
  };
  function dateLabelForCalendar(date) {
    const st = statusFor(date); const info = dayInfo(date);
    if (st === 'rest') return `${fmtDateShort(date)} · Descanso opcional`;
    if (st === 'outside') return `${fmtDateShort(date)} · Antes do início (não conta como falta)`;
    return `${fmtDateShort(date)} · ${info.title} · ${STATUS_META[st].label}`;
  }
  function countSets(session) {
    let total = 0, done = 0;
    for (const ex of session.exercises) { total += ex.sets; done += ex.setRecords.filter(r => r.done).length; }
    return { total, done };
  }
  function exerciseDone(ex) { return ex.setRecords.length > 0 && ex.setRecords.every(r => r.done); }
  function firstIncompleteExercise(session) {
    const i = session.exercises.findIndex(ex => !exerciseDone(ex));
    return i >= 0 ? i : Math.max(0, session.exercises.length - 1);
  }
  function nextIncompleteAfter(session, idx) {
    for (let i = idx + 1; i < session.exercises.length; i++) if (!exerciseDone(session.exercises[i])) return i;
    const any = session.exercises.findIndex(ex => !exerciseDone(ex));
    return any >= 0 ? any : idx;
  }
  function sessionVolume(session) {
    let kg = 0, sets = 0;
    for (const ex of session.exercises) for (const r of ex.setRecords) if (r.done) { sets++; if (Number.isFinite(r.loadKg) && Number.isFinite(r.reps)) kg += r.loadKg * r.reps; }
    return { kg, sets };
  }
  function lastPerformance(exerciseId, beforeDate) {
    const list = state.sessions.filter(s => s.status === 'completed' && s.date < (beforeDate || '9999-12-31')).sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));
    for (const s of list) { const ex = s.exercises.find(e => e.exerciseId === exerciseId); if (ex && ex.setRecords.some(r => r.done)) return { session: s, exercise: ex }; }
    return null;
  }
  function lastLoadFor(exerciseId) { return Number.isFinite(state.lastLoads[exerciseId]) ? state.lastLoads[exerciseId] : null; }
  function lastRepsFor(exerciseId, beforeDate) {
    if (state.clearedHistory?.[exerciseId]) return null;
    if (Number.isFinite(state.lastReps?.[exerciseId])) return state.lastReps[exerciseId];
    const list = state.sessions.filter(s => s.status === 'completed' && s.date < (beforeDate || '9999-12-31')).sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));
    for (const s of list) {
      const ex = s.exercises.find(e => e.exerciseId === exerciseId); if (!ex) continue;
      for (const r of ex.setRecords.slice().reverse()) if (r.done && Number.isFinite(r.reps)) return r.reps;
    }
    return null;
  }

  // ---------------- Anatomia (modelo visual derivado do perfil/cadastro) ----------------
  function anatomyExerciseFor(ex) {
    if (!ex) return null;
    const attrs = engine.getAttrs(ex.exerciseId);
    return { name: ex.name, primary: attrs?.primary || [], secondary: attrs?.secondary || [] };
  }
  function syncAnatomyForCurrent() {
    const s = activeSession() || state.sessions.find(x => x.id === ui.completedSessionId);
    const ex = s?.exercises[ui.currentExIndex];
    if (!ex) return;
    try { globalThis.KrateusAnatomy?.setMini(anatomyExerciseFor(ex), state.anatomyModel); } catch { /* WebGL ausente */ }
  }
  function openAnatomyGeneric() {
    try { globalThis.KrateusAnatomy?.open({ name: 'Anatomia 3D · posição anatômica', primary: [], secondary: [] }, state.anatomyModel); } catch { /* WebGL ausente */ }
  }

  // ---------------- Mídia e atlas de equipamento (sem 3D na biblioteca) ----------------
  function gifFor(exerciseId, model) {
    const m = MEDIA_GIFS?.[exerciseId]; if (!m) return null;
    return m.shared || m[model === 'female' ? 'female' : 'male'] || null;
  }
  const EQUIP_FIXED = { 422: 5, 698: 5, 659: 6, 460: 7, 112: 8, 606: 8, 468: 9, 426: 9, 469: 10, 470: 10, 471: 11, 432: 11, 377: 12, 628: 12, 868: 12, 90: 13, 263: 14, 624: 15 };
  function equipmentTile(attrs) {
    if (!attrs) return null;
    const raw = attrs.raw, en = raw.en || '';
    if (/smith/i.test(en)) return 4;
    if (/lat pulldown|V-Bar Pulldown/i.test(en)) return 0;
    if (/leg press/i.test(en)) return 1;
    if (attrs.equip === 'Polia') return 2;
    if (attrs.equip === 'Halteres') return 3;
    return Object.prototype.hasOwnProperty.call(EQUIP_FIXED, attrs.index) ? EQUIP_FIXED[attrs.index] : null;
  }
  function equipmentStyle(attrs) {
    const j = equipmentTile(attrs); if (j == null) return '';
    return `background-position:${(j % 4 * 100 / 3).toFixed(2)}% ${(Math.floor(j / 4) * 100 / 3).toFixed(2)}%`;
  }

  // ---------------- Home: calendário como tela inicial ----------------
  function calendarGridHtml() {
    const [y, m] = ui.month.split('-').map(Number);
    const first = new Date(y, m - 1, 1, 12), startWd = first.getDay(), total = new Date(y, m, 0, 12).getDate();
    let html = '';
    for (let i = 0; i < startWd; i++) html += '<span class="cal-blank" aria-hidden="true"></span>';
    for (let d = 1; d <= total; d++) {
      const date = `${ui.month}-${pad2(d)}`, st = statusFor(date), meta = STATUS_META[st];
      const classes = ['cal-day', `st-${st}`];
      if (date === today) classes.push('is-today');
      if (date === ui.selectedDate) classes.push('is-selected');
      const day = dayInfo(date);
      const title = ['rest', 'outside'].includes(st) ? dateLabelForCalendar(date) : `${fmtDateLong(date)} · ${day.title} · ${meta.label}`;
      html += `<button type="button" class="${classes.join(' ')}" data-date="${date}" aria-label="${esc(title)}" title="${esc(title)}"${date === today ? ' aria-current="date"' : ''}><span class="cal-day-num">${d}</span><small class="cal-day-mark" aria-hidden="true">${meta.mark}</small></button>`;
    }
    return html;
  }
  function previewLineFor(date) {
    const st = statusFor(date), info = dayInfo(date), meta = STATUS_META[st];
    if (st === 'rest') return `${fmtDateMedium(date)} · Descanso opcional (recuperação)`;
    if (st === 'outside') return `${fmtDateMedium(date)} · Antes do início — não conta como falta`;
    const extra = info.day ? `${info.day.exercises.length} exercícios · ${info.day.totalSets} séries` : '';
    return `${fmtDateMedium(date)} · ${info.title} · ${meta.label}${extra ? ' · ' + extra : ''}`;
  }
  function setCalendarPreview(date) {
    const el = $('#calPreview'); if (el) el.textContent = 'Prévia: ' + previewLineFor(date || ui.selectedDate);
  }
  function renderActiveBanner() {
    const box = $('#activeBanner'); if (!box) return;
    const s = activeSession();
    if (!s) { box.hidden = true; box.innerHTML = ''; return; }
    const c = countSets(s), ex = s.exercises[ui.currentExIndex] || s.exercises[firstIncompleteExercise(s)];
    box.hidden = false;
    box.innerHTML = `<div><b>Treino em andamento</b><span>${esc(fmtDateMedium(s.date))} · ${esc(s.title)} · ${c.done} de ${c.total} séries</span></div><button type="button" class="primary compact" data-action="continue-session">Continuar treino</button>`;
  }
  function exercisePreviewHtml(day) {
    if (!day) return '';
    return `<ol class="session-preview">${day.exercises.map(ex => `<li><span><b>${esc(ex.name)}</b><small>${esc(ex.group)}${ex.emphasis ? ' · ênfase em glúteos' : ''} · ${ex.sets}×${ex.repsMin}–${ex.repsMax}</small></span></li>`).join('')}</ol>`;
  }
  function restSuggestionsHtml(date) {
    const tpl = templateForDate(date); const days = EngineNS.TEMPLATES[tpl]?.days || {};
    const wdName = parseDate(date).toLocaleDateString('pt-BR', { weekday: 'long' });
    return `<div class="rest-suggestions"><p class="plan-meta">Sugestões de treino para ${esc(wdName)} <span class="chip subtle">descanso opcional</span></p><div class="day-actions">${[1, 2, 3, 4, 5].filter(wd => days[wd]).map(wd => `<button type="button" class="ghost" data-action="choose-rest-workout" data-date="${date}" data-weekday="${wd}">${esc(days[wd].title)}</button>`).join('')}</div></div>`;
  }
  function dayDetailsHtml(date) {
    const st = statusFor(date), info = dayInfo(date), meta = STATUS_META[st];
    const session = sessionOnDate(date); const active = activeSession();
    const shownDay = info.day || (session ? { title: session.title, groups: session.groups || [], exercises: session.exercises || [], totalSets: (session.exercises || []).reduce((n, e) => n + (e.sets || 0), 0) } : null);
    let action = '', note = '', listHtml = '', planMeta = '';
    if (st === 'rest') {
      const wdName = parseDate(date).toLocaleDateString('pt-BR', { weekday: 'long' });
      if (date < today) note = 'Dia de descanso. Datas passadas não contam como falta.';
      else if (active) note = 'Há um treino em andamento. Continue-o pelo aviso acima antes de iniciar outro.';
      else {
        note = `Dia de descanso — recuperação recomendada, mas o descanso é opcional. Escolha um treino para ${wdName} se quiser treinar.`;
        listHtml = restSuggestionsHtml(date);
      }
    } else if (st === 'outside') {
      note = 'Data anterior ao início do plano. Não há registro de falta antes do primeiro treino.';
    } else {
      if (shownDay) {
        planMeta = info.optionalRest ? `${shownDay.title} · treino opcional escolhido por você` : !state.programStart ? 'Plano inicial · disponível no primeiro treino' : info.futureCycle ? `Prévia do ciclo ${info.cycleIndex + 1} · nova ficha após renovação` : `Ciclo ${info.cycleIndex + 1} · dia ${cycleDayNumber(date)} de 30`;
        listHtml = exercisePreviewHtml(shownDay);
        if (shownDay.warnings?.length) note = shownDay.warnings.join(' ');
        if (session && session.status === 'completed') {
          action = `<button type="button" class="ghost" data-action="summary" data-session="${esc(session.id)}">Ver resumo do treino</button>`;
          note = 'Treino concluído e registrado automaticamente no calendário.';
          if (session.date && date === today) note += ' Bom trabalho!';
        } else if (active && active.date === date) {
          // O botão “Continuar treino” fica só no aviso superior (#activeBanner), sem duplicar no card do dia.
          note = `${countSets(active).done} de ${countSets(active).total} séries registradas. Use “Continuar treino” no aviso acima para retomar de onde parou.`;
        } else if (active) {
          note = 'Há um treino em andamento. Continue-o pelo aviso acima antes de iniciar outro.';
        } else if (['open', 'planned'].includes(st)) {
          action = `<button type="button" class="primary" data-action="start-session" data-date="${date}">Iniciar treino</button>` + (info.optionalRest ? `<button type="button" class="ghost" data-action="clear-rest-choice" data-date="${date}">Voltar a descansar</button>` : '');
          if (info.optionalRest) note = 'Treino opcional escolhido para este dia de descanso. Toque em Iniciar treino para começar; o registro fica salvo na data selecionada.';
          else if (date === today) note = 'Ao iniciar, a contagem de frequência começa nesta data; datas anteriores não serão marcadas como falta.';
          else note = 'Treino previsto para esta data. Você pode iniciar agora mesmo; o registro fica salvo na data selecionada.';
        } else if (date === today && st === 'done' && !session) {
          note = 'Registro legado de treino concluído preservado.';
        } else if (st === 'missed') {
          note = 'Treino previsto no passado após o início do plano sem sessão concluída — registrado como falta.';
        }
      } else {
        note = 'Não há ficha disponível para esta data.';
      }
    }
    const groups = shownDay?.groups || [];
    const dayTitle = st === 'rest' ? 'Descanso opcional' : st === 'outside' ? 'Antes do início do plano' : (shownDay?.title || info.title);
    const cycleBadge = info.futureCycle ? '<span class="chip subtle">Prévia da renovação</span>' : info.beforeStart ? '<span class="chip subtle">Plano inicial</span>' : '';
    return `<div class="day-card-head"><em>${esc(fmtDateLong(date).toUpperCase())}</em><span class="chip st-chip-${st}">${meta.label}</span></div>
      <h2>${esc(dayTitle)}</h2>
      ${groups.length ? `<div class="chip-row">${groups.map(g => `<span class="chip group-chip">${esc(g)}</span>`).join('')}${shownDay?.exercises.length ? `<span class="chip subtle">${shownDay.exercises.length} exercícios · ${shownDay.totalSets} séries</span>` : ''}</div>` : ''}
      ${planMeta ? `<p class="plan-meta">${esc(planMeta)} ${cycleBadge}</p>` : ''}
      ${listHtml}
      ${note ? `<p class="day-note">${esc(note)}</p>` : ''}
      ${action ? `<div class="day-actions">${action}</div>` : ''}`;
  }
  function renderDayDetails(date) {
    const box = $('#dayDetails'); if (!box) return;
    box.innerHTML = dayDetailsHtml(date || ui.selectedDate);
  }
  function renderNextWorkouts() {
    const box = $('#nextWorkouts'); if (!box) return;
    const todayS = todayStr();
    let items = [], d = todayS;
    for (let i = 0; i < 45 && items.length < 3; i++) {
      d = addDays(todayS, i + 1); // estritamente próximos
      const info = dayInfo(d); if (!info.day || info.rest) continue;
      items.push({ date: d, title: info.title, groups: info.day.groups });
    }
    if (!items.length) { box.innerHTML = '<p class="muted">Nenhum treino programado nos próximos dias.</p>'; return; }
    box.innerHTML = items.map(it => `<button type="button" class="next-item" data-date="${it.date}"><span class="next-date">${esc(fmtDateMedium(it.date))}</span><b>${esc(it.title)}</b><small>${esc(it.groups.join(' · '))} · ${esc(STATUS_META[statusFor(it.date)].label)}</small></button>`).join('');
  }
  function renderPlanBar() {
    const sum = $('#planSummary'), info = $('#planCycleInfo'), pending = $('#planPendingNote');
    if (!sum) return;
    const cfg = currentSettings();
    const tplLabel = EngineNS.TEMPLATES[cfg.template].label;
    const structure = cfg.template === 'female' ? '3 dias de glúteos/membros inferiores e 2 de superiores' : '3 dias de superiores e 2 de membros inferiores';
    const goal = state.profile?.goal && state.profile.goal !== 'legacy' && state.profile.goalLabel ? ` · Objetivo: ${state.profile.goalLabel}` : '';
    sum.textContent = state.nextCycleSettings ? 'Plano de hipertrofia · ajustes agendados' : 'Plano de hipertrofia';
    if (!state.programStart) {
      info.textContent = `Divisão ${tplLabel} · ${EngineNS.LEVEL_LABEL[cfg.level]} · ${EngineNS.EQUIPMENT_MODES[cfg.equipment].label} · 5 dias/semana (${structure})${goal}`;
      if (pending) pending.hidden = true;
    } else {
      const cycle = cycleForDate(todayStr()) || state.cycles[state.cycles.length - 1];
      const dayN = cycleDayNumber(todayStr());
      const cycleLen = 30;
      const idx = cycle ? cycle.index : 0;
      const renewal = addDays(state.programStart, (idx + 1) * 30);
      const left = Math.max(0, diffDays(todayStr(), renewal));
      info.textContent = `Ciclo ${idx + 1} · dia ${dayN || cycleLen} de 30 · renovação em ${fmtDateShort(renewal)} (${left} dia${left === 1 ? '' : 's'}) · ${tplLabel} · ${EngineNS.LEVEL_LABEL[cfg.level]}`;
      if (pending) {
        if (state.nextCycleSettings) {
          pending.hidden = false;
          pending.textContent = 'Ajustes agendados para o próximo ciclo: a ficha atual e o histórico permanecem preservados.';
        } else pending.hidden = true;
      }
    }
  }
  function renderHome() {
    ui.view = 'home';
    $('#homeView').hidden = false; $('#executionView').hidden = true; $('#sessionDone').hidden = true;
    const dock = $('#dock'); if (dock) dock.hidden = false;
    $('#dock')?.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.id === 'navHome'));
    $('#monthLabel').textContent = monthLabel(ui.month);
    $('#calendarGrid').innerHTML = calendarGridHtml();
    setCalendarPreview(ui.selectedDate);
    renderDayDetails(ui.selectedDate);
    renderActiveBanner();
    renderNextWorkouts();
    renderPlanBar();
    renderHeader();
    syncVisible();
  }
  function syncVisible() {
    const auth = state.auth || {};
    const showAuth = !auth.signedIn, showOnboarding = auth.signedIn && !auth.onboarded, ready = !showAuth && !showOnboarding;
    const authView = $('#authView'), onboardingView = $('#onboardingView'), main = $('#appMain');
    if (authView) authView.hidden = !showAuth;
    if (onboardingView) onboardingView.hidden = !showOnboarding;
    if (main) main.hidden = !ready;
    const home = $('#homeView'), exec = $('#executionView');
    if (!home || !exec) return;
    home.hidden = !ready || ui.view !== 'home'; exec.hidden = !ready || ui.view !== 'execution';
    const dock = $('#dock'); if (dock) dock.hidden = !ready || ui.view !== 'home';
    document.body.classList.toggle('executing', ready && ui.view === 'execution');
  }
  function shiftMonth(delta) {
    const [y, m] = ui.month.split('-').map(Number); const d = new Date(y, m - 1 + delta, 1, 12);
    ui.month = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
    const todayMonth = monthKeyOf(todayStr());
    ui.selectedDate = ui.month === todayMonth ? todayStr() : `${ui.month}-01`;
    renderHome();
  }
  function selectDate(date) {
    const d = parseDate(date); ui.month = monthKeyOf(date); ui.selectedDate = date; ui.currentExIndex = ui.currentExIndex;
    renderHome();
  }

  // ---------------- Header e gamificação ----------------
  function totalCompletedSessions() { return state.sessions.filter(s => s.status === 'completed').length; }
  function computeStreak() {
    if (!state.programStart) return 0;
    let count = 0; const todayS = todayStr();
    for (let i = 0; i < 365; i++) {
      const d = addDays(todayS, -i); const diff = diffDays(state.programStart, d);
      if (diff < 0) break;
      const tpl = templateForDate(d); const meta = EngineNS.TEMPLATES[tpl].days[weekdayOf(d)];
      if (!meta) continue; // descanso não quebra
      const s = sessionOnDate(d), done = (s && s.status === 'completed') || state.legacyMarks[d];
      if (done) count++;
      else if (i === 0 && d === todayS) continue; // hoje ainda pode ser feito
      else break;
    }
    return count;
  }
  function renderHeader() {
    const xp = $('#xpText'); if (xp) xp.textContent = `${state.xp} XP`;
    const chip = $('#xpChip'); if (chip) chip.setAttribute('aria-label', `Progresso e gamificação: ${state.xp} XP`);
  }
  function renderProgress() {
    const box = $('#progressContent'); if (!box) return;
    const level = Math.floor(state.xp / 100) + 1, into = state.xp % 100;
    const done = totalCompletedSessions(); const streak = computeStreak();
    let doneSets = 0; for (const s of state.sessions) for (const ex of s.exercises) doneSets += ex.setRecords.filter(r => r.done).length;
    const legacySets = state.legacyLog.length;
    const mascot = MASCOTS?.[state.anatomyModel] || MASCOTS?.male || '';
    const cycleReached = state.programStart ? diffDays(state.programStart, todayStr()) >= 30 : false;
    const badges = [
      { id: 'first', label: 'Primeiro treino', ok: done > 0 || legacySets > 0, hint: 'Conclua seu primeiro treino.' },
      { id: 'three', label: '3 treinos concluídos', ok: done >= 3, hint: 'Construa constância.' },
      { id: 'ten', label: '10 treinos concluídos', ok: done >= 10, hint: 'Um ciclo de dedicação.' },
      { id: 'cycle', label: 'Ciclo de 30 dias', ok: cycleReached || state.cycles.length > 1, hint: 'Atingiu a renovação mensal.' },
      { id: 'streak', label: 'Sequência de 7', ok: streak >= 7, hint: 'Respeitando os dias de descanso.' },
      { id: 'volume', label: '100 séries registradas', ok: doneSets + legacySets >= 100, hint: 'Volume construído com registro.' },
    ];
    const completed = state.sessions.filter(s => s.status === 'completed').sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));
    const loads = Object.entries(state.lastLoads).filter(([, v]) => Number.isFinite(v)).map(([id, v]) => ({ name: engine.getAttrs(id)?.name || id, kg: v })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    const historyHtml = completed.length ? completed.slice(0, 8).map(s => {
      const v = sessionVolume(s); const c = countSets(s);
      return `<li><b>${esc(fmtDateShort(s.date))} · ${esc(s.title)}</b><small>${c.done} séries${v.kg > 0 ? ` · volume ${fmtKg(Math.round(v.kg))} kg` : ''} · ${esc(EngineNS.TEMPLATES[s.template]?.label || s.template)}</small></li>`;
    }).join('') : '<li class="muted">Nenhum treino concluído neste dispositivo ainda.</li>';
    const legacyHtml = state.legacyLog.length ? `<p class="muted">Registros anteriores preservados: ${state.legacyLog.length} série(s) de cargas/repetições das versões v15–v20.</p>` : '';
    const loadsHtml = loads.length ? `<div class="chip-row">${loads.slice(0, 12).map(x => `<span class="chip subtle">${esc(x.name)} · ${fmtKg(x.kg)} kg</span>`).join('')}</div>` : '<p class="muted">Ainda sem cargas registradas. A carga é opcional em exercícios com peso corporal.</p>';
    box.innerHTML = `<div class="gamify-head"><img id="progressMascot" class="gamify-mascot" src="${mascot}" alt="Mascote KRATEUS FIT ${state.anatomyModel === 'female' ? 'feminino' : 'masculino'}"><div><h3>Nível ${level} · ${state.xp} XP</h3><progress max="100" value="${into}" aria-label="Progresso para o próximo nível"></progress><small>${100 - into} XP para o nível ${level + 1} · Sequência: ${streak} treino${streak === 1 ? '' : 's'} consecutivo${streak === 1 ? '' : 's'} (descanso incluso)</small></div></div>
      <p class="muted">Mascotes aparecem somente nesta área de gamificação. O modelo anatômico acompanha o perfil do seu cadastro e não muda sua ficha de treino.</p>
      <div class="badge-grid">${badges.map(b => `<div class="achievement ${b.ok ? 'unlocked' : 'locked'}"><b>${b.ok ? '✓' : '○'} ${esc(b.label)}</b><small>${esc(b.hint)}</small></div>`).join('')}</div>
      <h4>Histórico de treinos</h4><ul class="history-list">${historyHtml}</ul>${legacyHtml}
      <h4>Últimas cargas registradas</h4>${loadsHtml}
      <section class="history-clear" aria-label="Apagar histórico">
        <h4>Apagar histórico</h4>
        <p class="muted">Remove treinos, cargas, repetições e XP deste dispositivo. Conta, IMC e ajustes do plano continuam.</p>
        <button type="button" id="clearHistoryBtn" class="ghost compact">Apagar histórico</button>
        <div id="clearHistoryConfirm" hidden>
          <p><b>Tem certeza?</b> Essa ação não pode ser desfeita.</p>
          <div class="row"><button type="button" id="clearHistoryCancelBtn" class="ghost compact">Cancelar</button><button type="button" id="clearHistoryConfirmBtn" class="ghost compact danger">Sim, apagar histórico</button></div>
        </div>
      </section>`;
  }
  function openProgress() { renderProgress(); $('#progressDialog').showModal(); }
  function clearTrainingHistory() {
    state.sessions = []; state.cycles = []; state.programStart = null; state.nextCycleSettings = null; state.activeSessionId = null;
    state.xp = 0; state.lastLoads = {}; state.lastReps = {}; state.clearedHistory = {}; state.legacyLog = []; state.legacyMarks = {}; state.restChoices = {};
    save();
    ui.view = 'home'; ui.completedSessionId = null; ui.editingSet = null; ui.currentExIndex = 0; ui.selectedDate = todayStr(); ui.month = monthKeyOf(todayStr());
    $('#progressDialog').close();
    render();
    showToast('Histórico de treinos apagado.');
  }

  // ---------------- Plano (nível, equipamento, limitações, ênfase) ----------------
  function fillPlanForm() {
    const cfg = normalizeSettings(state.nextCycleSettings || currentSettings());
    const radio = $(`input[name="planTemplate"][value="${cfg.template}"]`); if (radio) radio.checked = true;
    $('#planLevel').value = cfg.level; $('#planEquipment').value = cfg.equipment;
    $$('.plan-limit').forEach(cb => { cb.checked = cfg.limitations.includes(cb.value); });
    $('#planEmphasis').checked = cfg.lowerEmphasis; updatePlanFormUI();
    const note = $('#planScopeNote');
    if (!state.programStart) note.textContent = 'As alterações valem imediatamente para o plano inicial. O calendário será atualizado antes do primeiro treino.';
    else { const idx = cycleIndexForDate(todayStr()) ?? 0; const renewal = addDays(state.programStart, (idx + 1) * 30); note.textContent = `As alterações serão aplicadas na renovação do próximo ciclo (${fmtDateShort(renewal)}). O ciclo atual e o histórico permanecem preservados.`; }
  }
  function updatePlanFormUI() {
    const female = $('input[name="planTemplate"]:checked')?.value === 'female';
    const wrap = $('#emphasisWrap'); if (wrap) wrap.hidden = !female;
    if (!female) $('#planEmphasis').checked = false;
    const tpl = female ? 'female' : 'male';
    $('#templateDescription').textContent = EngineNS.TEMPLATES[tpl].description;
    const wdNames = ['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'];
    $('#templateDays').innerHTML = engine.templateDays(tpl).map(d => `<span><b>${wdNames[d.weekday]}</b> ${esc(d.title)}</span>`).join('');
  }
  function openPlanDialog() { fillPlanForm(); $('#planDialog').showModal(); }
  function savePlanForm(e) {
    if (e) e.preventDefault();
    const raw = {
      template: $('input[name="planTemplate"]:checked')?.value || 'male',
      level: $('#planLevel').value, equipment: $('#planEquipment').value,
      limitations: $$('.plan-limit').filter(cb => cb.checked).map(cb => cb.value),
      lowerEmphasis: $('#planEmphasis').checked,
    };
    const cfg = normalizeSettings(raw);
    if (!state.programStart) {
      state.trainingTemplate = cfg.template; state.level = cfg.level; state.equipment = cfg.equipment; state.limitations = cfg.limitations; state.lowerEmphasis = cfg.lowerEmphasis; state.nextCycleSettings = null;
      save(); $('#planDialog').close(); renderHome(); showToast('Plano inicial atualizado.');
    } else if (sameSettings(cfg, currentSettings())) {
      state.nextCycleSettings = null; save(); $('#planDialog').close(); renderHome(); showToast('Plano atual mantido.');
    } else {
      state.nextCycleSettings = cfg; save(); $('#planDialog').close(); renderHome(); showToast('Ajustes salvos para o próximo ciclo.');
    }
  }

  // ---------------- Sessão de treino: iniciar, concluir séries, editar, descanso ----------------
  function buildSession(date, day, cycle) {
    return {
      id: 's' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7), date, cycleIndex: cycle.index,
      cycleDay: cycleDayNumber(date) || 1, weekday: weekdayOf(date), title: day.title, groups: day.groups.slice(), template: cycle.template,
      startedAt: new Date().toISOString(), completedAt: null, status: 'in_progress', xpAwardedSets: 0, xpBonusAwarded: false, currentExerciseIndex: 0,
      exercises: day.exercises.map(ex => ({
        exerciseId: ex.id, name: ex.name, index: ex.index, group: ex.group, role: ex.order === 0 ? 'principal' : ex.order === 1 ? 'complementar' : 'ênfase',
        slotKey: ex.slotKey, anchor: Boolean(ex.anchor), emphasis: Boolean(ex.emphasis), sets: ex.sets, repsMin: ex.repsMin, repsMax: ex.repsMax, restSeconds: ex.restSeconds, rir: ex.rir,
        setRecords: Array.from({ length: ex.sets }, () => ({ loadKg: null, reps: null, done: false, completedAt: null, xpAwarded: false })),
      })),
    };
  }
  function startOrContinueSession(date) {
    const active = activeSession();
    if (active) { openActiveSession(); return; }
    const d = date || todayStr();
    const info = dayInfo(d), st = statusFor(d);
    if (st === 'outside') { showToast('Não é possível iniciar antes do início do plano.'); return; }
    if (st === 'missed') { showToast('Esse dia já passou sem treino registrado. Selecione uma data de hoje em diante.'); return; }
    if (info.rest || !info.day) {
      showToast(info.rest ? 'Descanso é opcional: escolha um treino sugerido abaixo para treinar neste dia.' : 'Não há ficha disponível para este dia.');
      return;
    }
    const existing = sessionOnDate(d); if (existing?.status === 'completed') { openSummary(existing); return; }
    if (!state.programStart) { state.programStart = d; state.startedOn = d; save(); }
    ensureCycles(d);
    const idx = cycleIndexForDate(d); const cycle = state.cycles[idx];
    const day = info.optionalRest && info.chosenWeekday ? cycle?.days?.[info.chosenWeekday] : cycle?.days?.[weekdayOf(d)];
    if (!day) { showToast('Não foi possível carregar a ficha deste dia.'); return; }
    const session = buildSession(d, day, cycle);
    state.sessions.push(session); state.activeSessionId = session.id; save();
    ui.view = 'execution'; ui.completedSessionId = null; ui.currentExIndex = 0; ui.editingSet = null; ui.busy = false;
    render();
  }
  function openActiveSession() {
    const s = activeSession(); if (!s) { state.activeSessionId = null; ui.view = 'home'; render(); return; }
    ui.view = 'execution'; ui.completedSessionId = null; ui.currentExIndex = firstIncompleteExercise(s); ui.editingSet = null; ui.busy = false;
    render();
  }
  function chooseRestWorkout(date, weekday) {
    const d = date || todayStr();
    const tpl = templateForDate(d);
    if (!Number.isInteger(weekday) || !EngineNS.TEMPLATES[tpl]?.days[weekday] || d < todayStr()) return;
    state.restChoices[d] = weekday; save();
    ui.selectedDate = d; ui.month = monthKeyOf(d); renderHome();
    showToast('Treino opcional selecionado. Toque em Iniciar treino para começar.');
  }
  function clearRestChoice(date) {
    if (!date || !state.restChoices?.[date]) return;
    delete state.restChoices[date]; save(); renderHome();
  }
  function goHomeAfterExecution() {
    ui.view = 'home'; ui.completedSessionId = null; ui.editingSet = null; ui.selectedDate = todayStr(); ui.month = monthKeyOf(todayStr()); save(); render();
  }
  function currentExecutionSession() {
    return activeSession() || state.sessions.find(s => s.id === ui.completedSessionId) || null;
  }
  function parseLoad(text, bodyweight, required) {
    const raw = String(text ?? '').trim();
    if (!raw) return { empty: true, value: null };
    const normalized = raw.replace(',', '.');
    if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return { error: 'Informe a carga em kg com até 2 casas decimais (ex.: 12,5).' };
    const n = Number(normalized);
    if (!Number.isFinite(n) || n < 0 || n > 1000) return { error: 'Carga inválida. Use um valor entre 0 e 1000 kg.' };
    if (required && n <= 0) return { error: 'Informe uma carga maior que zero em kg (ou deixe opcional apenas em peso corporal).' };
    return { value: n };
  }
  function completeSetAction(exerciseIdx, setIdx, loadText, repsText, editing = false) {
    const session = activeSession(); if (!session) return { ok: false, error: 'Nenhuma sessão ativa.' };
    const ex = session.exercises[exerciseIdx]; if (!ex) return { ok: false, error: 'Exercício inválido.' };
    const si = Number(setIdx); const record = ex.setRecords[si]; if (!record) return { ok: false, error: 'Série inválida.' };
    if (record.done && !editing) return { ok: false, duplicate: true };
    if (!record.done && editing) return { ok: false, error: 'Série ainda não registrada.' };
    const attrs = engine.getAttrs(ex.exerciseId); const bw = Boolean(attrs?.bodyweight);
    const parsedLoad = parseLoad(loadText, bw, !bw);
    if (parsedLoad.error) return { ok: false, error: parsedLoad.error };
    const loadKg = parsedLoad.value;
    const repsRaw = String(repsText ?? '').trim();
    if (!/^\d+$/.test(repsRaw)) return { ok: false, error: 'Informe as repetições realizadas (número inteiro).' };
    const reps = Number(repsRaw); if (!Number.isInteger(reps) || reps < 1 || reps > 999) return { ok: false, error: 'Repetições inválidas. Use um inteiro entre 1 e 999.' };
    const newlyDone = !record.done;
    record.loadKg = loadKg; record.reps = reps; record.done = true;
    state.lastReps = state.lastReps || {};
    state.lastReps[ex.exerciseId] = reps;
    if (state.clearedHistory) delete state.clearedHistory[ex.exerciseId];
    if (newlyDone) {
      record.completedAt = new Date().toISOString(); record.xpAwarded = true;
      session.xpAwardedSets = (session.xpAwardedSets || 0) + 1; state.xp = (state.xp || 0) + 10;
      if (loadKg != null) state.lastLoads[ex.exerciseId] = loadKg; else delete state.lastLoads[ex.exerciseId];
    } else {
      record.updatedAt = new Date().toISOString();
      if (loadKg != null) state.lastLoads[ex.exerciseId] = loadKg; else delete state.lastLoads[ex.exerciseId];
    }
    const exDone = exerciseDone(ex);
    let sessionDone = false;
    if (exDone) {
      const allDone = session.exercises.every(e => exerciseDone(e));
      if (allDone) {
        session.status = 'completed'; session.completedAt = new Date().toISOString();
        if (!session.xpBonusAwarded) { session.xpBonusAwarded = true; state.xp = (state.xp || 0) + 20; }
        state.activeSessionId = null; session.currentExerciseIndex = session.exercises.length - 1; sessionDone = true;
      } else {
        session.currentExerciseIndex = nextIncompleteAfter(session, exerciseIdx);
      }
    } else {
      session.currentExerciseIndex = exerciseIdx;
    }
    save();
    return { ok: true, duplicate: false, newlyDone, editing: Boolean(editing), exerciseComplete: exDone, sessionComplete: sessionDone, nextExerciseIndex: session.currentExerciseIndex, setIndex: si, sessionId: session.id };
  }

  // ---- Cronômetro de descanso ----
  let restInterval = null, restEndAt = 0, restTotal = 0, restRinging = false;
  function formatClock(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`; }
  function stopRestTimer() { if (restInterval) { clearInterval(restInterval); restInterval = null; } }
  function bellSound() {
    if (state.sound === false) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext; if (!AudioCtx) return;
      const audio = new AudioCtx(); audio.resume?.();
      for (const offset of [0, 0.3]) {
        const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime + offset;
        osc.frequency.value = 880; gain.gain.setValueAtTime(0.15, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
        osc.connect(gain).connect(audio.destination); osc.start(t); osc.stop(t + 0.24);
      }
      setTimeout(() => { try { audio.close(); } catch { /* ok */ } }, 1200);
    } catch { /* áudio indisponível */ }
  }
  function tickRest() {
    if (!restEndAt) return;
    const ms = Math.max(0, restEndAt - Date.now()), out = $('#restOutput');
    if (out) { out.textContent = formatClock(ms); out.style.setProperty('--p', `${100 * ms / Math.max(1, restTotal)}%`); }
    const msg = $('#restMsg'); if (msg) msg.textContent = ms > 0 ? 'Descanso entre séries' : 'Descanso concluído — volte ao treino';
    if (ms <= 0 && !restRinging) { restRinging = true; bellSound(); if ($('#restSkip')) $('#restSkip').textContent = 'Voltar ao treino'; }
  }
  function startRestTimer(seconds, nextLabel) {
    stopRestTimer(); restRinging = false;
    restTotal = Math.max(15, Number(seconds) || 90) * 1000; restEndAt = Date.now() + restTotal;
    const dlg = $('#restDialog'); if (!dlg) return;
    $('#restNext').textContent = nextLabel || 'Próxima série'; $('#restSkip').textContent = 'Pular descanso';
    tickRest(); if (dlg.open) { /* já aberto */ } else dlg.showModal();
    restInterval = setInterval(tickRest, 250);
  }
  function bindRestDialog() {
    const dlg = $('#restDialog'); if (!dlg) return;
    $('#restPlus').onclick = () => { if (!restEndAt) return; restEndAt += 15000; restTotal += 15000; if (restEndAt > Date.now() && restRinging) restRinging = false; tickRest(); };
    $('#restSkip').onclick = () => dlg.close();
    dlg.addEventListener('close', () => { stopRestTimer(); restEndAt = 0; restTotal = 0; restRinging = false; const msg = $('#restMsg'); if (msg) msg.textContent = 'Descanso entre séries'; const skip = $('#restSkip'); if (skip) skip.textContent = 'Pular descanso'; });
  }

  // ---------------- Renderização da execução ----------------
  function demoBoxHtml(ex, attrs) {
    const gif = gifFor(ex.exerciseId, state.anatomyModel);
    if (gif) return { html: `<img class="gifpic" id="demoGif" src="${gif}" alt="${esc(ex.name)}">`, note: '' };
    const eqStyle = equipmentStyle(attrs);
    if (eqStyle) return { html: `<div class="demo-placeholder"><div class="eq" role="img" aria-label="Equipamento ilustrado: ${esc(attrs.equip)}" style="${eqStyle}"></div><b>Sem GIF para este exercício</b><small>O ícone ilustra o equipamento e não substitui a execução.</small></div>`, note: '' };
    return { html: `<div class="demo-placeholder plain"><b>Sem GIF para este exercício</b><small>Use as instruções ao lado e a anatomia 3D para orientação.</small></div>`, note: '' };
  }
  function refreshExecutionVisuals() {
    const session = currentExecutionSession(); if (!session || session.status === 'completed') return;
    const ex = session.exercises[ui.currentExIndex]; if (!ex) return;
    const attrs = engine.getAttrs(ex.exerciseId); const demo = demoBoxHtml(ex, attrs);
    const box = $('#demoBox'); if (box) box.innerHTML = demo.html;
    const note = $('#demoNote'); if (note) note.textContent = demo.note;
    syncAnatomyForCurrent();
  }
  const LOAD_PRESETS = [1, 5, 10, 15, 20, 30, 40, 50, 60, 80, 100];
  function tapFeedback(ms = 6) { try { navigator.vibrate?.(ms); } catch { /* sem vibração */ } }
  function clearExerciseHistory(exerciseId) {
    if (!exerciseId) return;
    if (state.lastLoads) delete state.lastLoads[exerciseId];
    if (state.lastReps) delete state.lastReps[exerciseId];
    state.clearedHistory = state.clearedHistory || {};
    state.clearedHistory[exerciseId] = true;
    save(); renderExecution(); showToast('Histórico deste exercício apagado.');
  }
  function parseLoadInputValue() {
    const raw = String($('#load')?.value ?? '').trim().replace(',', '.');
    return raw !== '' && /^\d+(?:\.\d{1,2})?$/.test(raw) ? Number(raw) : null;
  }
  function syncLoadChips() {
    const current = parseLoadInputValue();
    $$('#loadChips .load-chip').forEach(btn => {
      const active = current != null && Number(btn.dataset.loadValue) === current;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }
  function renderLoadChips(lastLoad) {
    const entries = [];
    if (lastLoad != null) entries.push({ value: lastLoad, label: `Última · ${fmtKg(lastLoad)} kg` });
    for (const v of LOAD_PRESETS) if (lastLoad == null || Math.abs(v - lastLoad) > 1e-9) entries.push({ value: v, label: `${v} kg` });
    $('#loadChips').innerHTML = entries.map(e => `<button type="button" class="load-chip" data-load-value="${e.value}" aria-pressed="false">${esc(e.label)}</button>`).join('');
    syncLoadChips();
  }
  function renderRepsGrid(selected) {
    $('#repsGrid').innerHTML = Array.from({ length: 30 }, (_, i) => {
      const n = i + 1, on = Number(selected) === n;
      return `<button type="button" class="rep-btn${on ? ' active' : ''}" data-reps="${n}" aria-pressed="${on ? 'true' : 'false'}">${n}</button>`;
    }).join('');
  }
  function selectRepsValue(n) {
    $('#reps').value = n == null || n === '' ? '' : String(n);
    $$('#repsGrid .rep-btn').forEach(btn => {
      const on = Number(btn.dataset.reps) === Number(n);
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function swapAlternatives(session, ex, idx) {
    return engine.alternativesFor(ex.exerciseId, {
      group: ex.group, equipment: state.equipment, level: state.level, limitations: state.limitations,
      excludeIds: new Set(session.exercises.filter((_, i) => i !== idx).map(e => e.exerciseId)), limit: 2,
    });
  }
  function openSwapDialog() {
    const session = activeSession(); if (!session) return;
    const idx = ui.currentExIndex, ex = session.exercises[idx]; if (!ex) return;
    if (ex.setRecords.some(r => r.done)) { showToast('A troca só é possível antes de registrar uma série.'); return; }
    const alts = swapAlternatives(session, ex, idx);
    $('#swapMsg').textContent = alts.length
      ? 'Escolha uma alternativa para o mesmo músculo. Séries, repetições e descanso são mantidos.'
      : 'Nenhuma alternativa compatível com o plano atual e suas restrições.';
    $('#swapList').innerHTML = alts.map(a => `<button type="button" class="ghost swap-option" data-swap-id="${esc(a.id)}"><b>${esc(a.name)}</b><small>${esc(a.equip)}</small></button>`).join('');
    $('#swapDialog').showModal();
  }
  function swapCurrentExercise(newId) {
    const session = activeSession(); if (!session) return;
    const idx = ui.currentExIndex, ex = session.exercises[idx];
    if (!ex || ex.setRecords.some(r => r.done)) return;
    const cand = swapAlternatives(session, ex, idx).find(a => a.id === newId);
    if (!cand) { showToast('Alternativa indisponível para este exercício.'); return; }
    if (ex.swappedFrom?.exerciseId === cand.id) { delete ex.swappedFrom; delete ex.swappedAt; }
    else { ex.swappedFrom = ex.swappedFrom || { exerciseId: ex.exerciseId, name: ex.name }; ex.swappedAt = new Date().toISOString(); }
    ex.exerciseId = cand.id; ex.name = cand.name; ex.index = cand.index;
    ex.setRecords = ex.setRecords.map(() => ({ loadKg: null, reps: null, done: false, completedAt: null, xpAwarded: false }));
    $('#swapDialog').close(); ui.editingSet = null; save(); renderExecution(); showToast('Exercício trocado para ' + cand.name + '.');
  }
  function renderExecution() {
    const session = currentExecutionSession();
    if (!session) { ui.view = 'home'; renderHome(); return; }
    ui.view = 'execution'; syncVisible();
    $('#homeView').hidden = true; $('#executionView').hidden = false;
    const completed = session.status === 'completed';
    const content = $('#execContent'), doneBox = $('#sessionDone');
    $('#execDate').textContent = fmtDateLong(session.date).toUpperCase();
    $('#execTitle').textContent = session.title;
    $('#execGroups').textContent = session.groups.join(' · ');
    $('#execSound').checked = state.sound !== false;
    if (completed) {
      content.hidden = true; doneBox.hidden = false;
      const stats = sessionVolume(session), c = countSets(session);
      const xpEarned = (session.xpAwardedSets || 0) * 10 + (session.xpBonusAwarded ? 20 : 0);
      doneBox.innerHTML = `<em>TREINO CONCLUÍDO</em><h2>${esc(session.title)}</h2><p>${esc(fmtDateLong(session.date))} · ${esc(session.groups.join(' · '))}</p><div class="done-stats"><div><b>${c.done}</b><small>séries registradas</small></div><div><b>${session.exercises.length}</b><small>exercícios</small></div><div><b>${stats.kg > 0 ? fmtKg(Math.round(stats.kg)) + ' kg' : '—'}</b><small>volume em cargas</small></div><div><b>+${xpEarned} XP</b><small>nesta sessão</small></div></div><p class="muted">O calendário foi atualizado automaticamente. Seu histórico de cargas e repetições está preservado.</p><div class="done-actions"><button type="button" class="primary" id="doneBack">Voltar ao calendário</button><button type="button" class="ghost" id="doneProgress">Ver progresso</button></div>`;
      const b = $('#doneBack'); if (b) b.onclick = goHomeAfterExecution;
      const p = $('#doneProgress'); if (p) p.onclick = openProgress;
      $('#sessionDone').scrollIntoView?.({ block: 'nearest' });
      renderHeader();
      return;
    }
    content.hidden = false; doneBox.hidden = true; doneBox.innerHTML = '';
    if (ui.currentExIndex < 0 || ui.currentExIndex >= session.exercises.length) ui.currentExIndex = firstIncompleteExercise(session);
    const idx = ui.currentExIndex, ex = session.exercises[idx], attrs = engine.getAttrs(ex.exerciseId);
    const c = countSets(session);
    $('#exCounter').textContent = `Exercício ${idx + 1} de ${session.exercises.length}`;
    $('#setCounter').textContent = `${c.done} de ${c.total} séries`;
    $('#execProgress').max = c.total; $('#execProgress').value = c.done;
    $('#execCycle').textContent = `Ciclo ${session.cycleIndex + 1} · dia ${session.cycleDay} de 30`;
    $('#execRir').textContent = `RIR alvo ${ex.rir} · descanso ${ex.restSeconds}s`;
    $('#exStep').textContent = `EXERCÍCIO ${idx + 1} DE ${session.exercises.length}`;
    $('#exTag').textContent = `${ex.group} · ${ex.emphasis ? 'ênfase em glúteos' : ex.role}`;
    $('#nameEx').textContent = ex.name;
    $('#muscle').textContent = attrs?.primary?.length ? `Em foco · ${attrs.primary.join(', ')}` : 'Grupo muscular não informado';
    $('#assist').textContent = attrs?.secondary?.length ? `Também trabalham · ${attrs.secondary.join(', ')}` : 'Sem músculos secundários destacados no catálogo.';
    $('#exPrescription').textContent = `${ex.sets} séries · ${ex.repsMin}–${ex.repsMax} repetições · RIR ${ex.rir} (reserve ${ex.rir} repetições) · descanso ${ex.restSeconds}s`;
    const swapBtn = $('#swapExerciseBtn'); if (swapBtn) swapBtn.hidden = ex.setRecords.some(r => r.done);
    // Demo + anatomia
    const demo = demoBoxHtml(ex, attrs); $('#demoBox').innerHTML = demo.html; $('#demoNote').textContent = demo.note;
    syncAnatomyForCurrent();
    // Instruções
    const how = $('#how');
    if (attrs?.instructions?.length) how.innerHTML = `<ol>${attrs.instructions.map(p => `<li>${esc(p)}</li>`).join('')}</ol><small>Tradução automática do catálogo; revisão profissional pendente${attrs.flags?.length ? ' · alertas: ' + esc(attrs.flags.join('; ')) : ''}.</small>`;
    else how.innerHTML = '<small>Instruções ainda não disponíveis para este exercício.</small>';
    // Indicadores de série
    const doneSetIdx = ex.setRecords.findIndex(r => !r.done), activeSet = ui.editingSet != null ? ui.editingSet : (doneSetIdx >= 0 ? doneSetIdx : -1);
    const allDone = exerciseDone(ex);
    const chips = ex.setRecords.map((r, i) => {
      const isCurrent = i === activeSet;
      const cls = ['set-chip', r.done ? 'done' : 'pending', isCurrent ? 'current' : '', ui.editingSet === i ? 'editing' : ''].filter(Boolean).join(' ');
      const sub = r.done ? `✓ ${r.loadKg != null ? fmtKg(r.loadKg) + ' kg · ' : ''}${r.reps} rep.` : isCurrent ? 'Próxima' : 'Aguardando';
      return `<button type="button" class="${cls}" data-set="${i}" ${r.done ? '' : 'disabled'} aria-label="Série ${i + 1}: ${r.done ? 'concluída' : isCurrent ? 'atual' : 'pendente'}" ${ui.editingSet === i ? 'aria-current="true"' : ''}><b>Série ${i + 1}</b><small>${sub}</small></button>`;
    }).join('');
    $('#setIndicators').innerHTML = chips;
    const form = $('#setForm'), editNotice = $('#editNotice'), doneNote = $('#exerciseDoneNote');
    const editing = ui.editingSet != null;
    const lastLoad = lastLoadFor(ex.exerciseId), lastReps = lastRepsFor(ex.exerciseId, session.date), bw = Boolean(attrs?.bodyweight);
    let loadValue, repsValue;
    if (editing) {
      form.hidden = false; editNotice.hidden = false; doneNote.hidden = true;
      $('#editSetLabel').textContent = `Série ${ui.editingSet + 1}`;
      $('#completeSetBtn').textContent = 'Salvar correção';
      const rec = ex.setRecords[ui.editingSet];
      loadValue = rec.loadKg != null ? String(rec.loadKg).replace('.', ',') : '';
      repsValue = rec.reps ?? null;
    } else {
      form.hidden = allDone; editNotice.hidden = true; doneNote.hidden = !allDone;
      $('#completeSetBtn').textContent = 'Concluir série';
      loadValue = lastLoad != null ? String(lastLoad).replace('.', ',') : '';
      repsValue = lastReps;
    }
    $('#load').value = loadValue;
    $('#reps').value = repsValue != null ? String(repsValue) : '';
    renderLoadChips(lastLoad);
    renderRepsGrid(repsValue);
    $('#loadHint').textContent = `${bw ? 'Opcional para peso corporal. ' : ''}${lastLoad != null ? 'Última carga: ' + fmtKg(lastLoad) + ' kg' + (lastReps != null ? ' × ' + lastReps + ' rep.' : '') + ' · toque ou digite.' : 'Digite ou toque em um valor em kg.'}`;
    $('#load').placeholder = bw ? 'Opcional' : 'Ex.: 20';
    $('#load').required = !bw;
    const clearHistBtn = $('#clearExerciseHistoryBtn');
    if (clearHistBtn) clearHistBtn.hidden = editing || (lastLoad == null && lastReps == null);
    $('#setError').textContent = '';
    // Sugestão de progressão baseada no último treino concluído deste exercício (nunca aplicada automaticamente)
    const sgBox = $('#suggestion'); let sg = null;
    if (!editing && !allDone) {
      const prev = lastPerformance(ex.exerciseId, session.date); // sessões anteriores do mesmo ciclo não repetem; âncoras retornam no próximo
      sg = prev ? engine.suggestProgression(prev.exercise.setRecords, ex) : null;
      if (!sg && lastLoad != null) {
        // fallback: registros anteriores do ciclo anterior podem ser do dia da semana; já cobertos acima
      }
    }
    if (sg && !editing) {
      sgBox.hidden = false;
      if (sg.type === 'load') sgBox.innerHTML = `<span><b>Sugestão de progressão:</b> ${fmtKg(sg.loadKg)} kg (${fmtKg(sg.baseLoadKg)} → ${fmtKg(sg.loadKg)} kg, ~5%) porque você atingiu ${sg.repsMax} repetições em todas as séries.</span><button type="button" class="ghost compact" id="applySuggestion">Usar sugestão</button>`;
      else sgBox.innerHTML = `<span><b>Sugestão de progressão:</b> você atingiu o topo da faixa (${sg.repsMax} rep.). Aumente a dificuldade com carga leve ou +1–2 repetições, sem alterar automaticamente os valores.</span>`;
      const apply = $('#applySuggestion'); if (apply) apply.onclick = () => { if (sg?.loadKg != null) { $('#load').value = String(sg.loadKg).replace('.', ','); syncLoadChips(); const target = $('#repsGrid .rep-btn.active') || $('#repsGrid .rep-btn'); target?.focus(); } };
    } else { sgBox.hidden = true; sgBox.innerHTML = ''; }
    // Navegação
    const prev = $('#prevExercise'), next = $('#nextExercise');
    prev.disabled = idx <= 0; next.disabled = !allDone || idx >= session.exercises.length - 1;
    prev.className = 'ghost'; next.className = 'ghost';
    if ($('#saved')) $('#saved').textContent = '';
    $('#execContent').scrollIntoView?.({ block: 'start' });
    renderHeader();
  }
  function render() {
    const auth = state.auth || {};
    if (!auth.signedIn) { renderAuth(); syncVisible(); return; }
    if (!auth.onboarded) { renderOnboarding(); syncVisible(); return; }
    if (ui.view === 'home') renderHome(); else renderExecution();
  }

  // ---------------- Ações de UI da execução ----------------
  function handleSetSubmit(e) {
    e.preventDefault();
    if (ui.busy) return;
    if ($('#restDialog')?.open) return; // clique acidental enquanto o descanso está aberto: não registra outra série
    const session = activeSession(); if (!session) return;
    const exIdx = ui.currentExIndex, ex = session.exercises[exIdx];
    const editing = ui.editingSet != null;
    const setIdx = editing ? ui.editingSet : ex.setRecords.findIndex(r => !r.done);
    $('#setError').textContent = '';
    if (setIdx < 0) { $('#setError').textContent = 'Todas as séries deste exercício já foram registradas.'; return; }
    const loadText = $('#load').value, repsText = $('#reps').value;
    ui.busy = true; const btn = $('#completeSetBtn'); if (btn) btn.disabled = true;
    let res;
    try { res = completeSetAction(exIdx, setIdx, loadText, repsText, editing); } catch (err) { res = { ok: false, error: 'Erro ao salvar a série. Tente novamente.' }; }
    ui.busy = false;
    if (btn) btn.disabled = false;
    if (!res.ok) {
      if (res.duplicate) return; // clique acidental: não duplica nem pontua
      $('#setError').textContent = res.error || 'Não foi possível registrar a série.'; return;
    }
    const wasEditing = editing;
    ui.editingSet = null;
    ui.currentExIndex = res.sessionComplete ? ui.currentExIndex : res.nextExerciseIndex;
    if (res.sessionComplete) ui.completedSessionId = res.sessionId;
    renderExecution();
    if (res.sessionComplete) {
      showToast('Treino concluído! +20 XP', 3200); bellSound();
      return;
    }
    if (!wasEditing) {
      const msg = $('#saved'); if (msg) msg.textContent = '✓ Série registrada · +10 XP';
      const sess = activeSession(); const nextEx = sess?.exercises[res.nextExerciseIndex];
      let nextLabel = '';
      if (sess) {
        const cur = sess.exercises[res.nextExerciseIndex];
        if (res.exerciseComplete && nextEx) nextLabel = `${nextEx.name} · próximo exercício`;
        else { const nextSet = cur?.setRecords.findIndex(r => !r.done); nextLabel = `${cur?.name || ''} · ${nextSet >= 0 ? 'Série ' + (nextSet + 1) : 'próxima série'}`; }
      }
      startRestTimer(ex.restSeconds, nextLabel);
    } else {
      const msg = $('#saved'); if (msg) msg.textContent = '✓ Correção salva';
      showToast('Série corrigida; carga e repetições atualizadas.');
    }
  }
  function bindExecution() {
    $('#execBack').onclick = goHomeAfterExecution;
    $('#execSound').onchange = e => { state.sound = Boolean(e.target.checked); save(); };
    $('#setForm').addEventListener('submit', handleSetSubmit);
    $('#loadChips').addEventListener('click', e => {
      const btn = e.target.closest('[data-load-value]'); if (!btn) return;
      $('#load').value = String(btn.dataset.loadValue).replace('.', ',');
      syncLoadChips(); tapFeedback();
    });
    $('#load').addEventListener('input', syncLoadChips);
    $('#repsGrid').addEventListener('click', e => {
      const btn = e.target.closest('[data-reps]'); if (!btn) return;
      selectRepsValue(btn.dataset.reps); tapFeedback();
    });
    $('#clearExerciseHistoryBtn').onclick = () => {
      const session = activeSession(); const ex = session?.exercises[ui.currentExIndex];
      if (ex) clearExerciseHistory(ex.exerciseId);
    };
    $('#setIndicators').addEventListener('click', e => {
      const chip = e.target.closest('[data-set]'); if (!chip || chip.disabled) return;
      const session = activeSession(); if (!session) return;
      const ex = session.exercises[ui.currentExIndex]; const i = Number(chip.dataset.set);
      if (!ex?.setRecords[i]?.done) return;
      ui.editingSet = ui.editingSet === i ? null : i; renderExecution();
      if (ui.editingSet != null) { const inp = $('#load'); inp?.focus(); }
    });
    $('#cancelEdit').onclick = () => { ui.editingSet = null; renderExecution(); };
    $('#prevExercise').onclick = () => { if (ui.currentExIndex <= 0) return; ui.editingSet = null; ui.currentExIndex--; renderExecution(); };
    $('#nextExercise').onclick = () => {
      const s = activeSession(); if (!s) return; const ex = s.exercises[ui.currentExIndex];
      if (!ex || !exerciseDone(ex) || ui.currentExIndex >= s.exercises.length - 1) return;
      ui.editingSet = null; ui.currentExIndex++; renderExecution();
    };
    $('#swapExerciseBtn').onclick = openSwapDialog;
    $('#swapClose').onclick = () => $('#swapDialog').close();
    $('#swapList').addEventListener('click', e => {
      const btn = e.target.closest('[data-swap-id]'); if (btn) swapCurrentExercise(btn.dataset.swapId);
    });
  }

  // ---------------- Resumo de sessão concluída ----------------
  function openSummary(session) { renderSummary(session); $('#summaryDialog').showModal(); }
  function renderSummary(session) {
    const box = $('#summaryContent'); if (!box) return;
    const stats = sessionVolume(session), c = countSets(session);
    box.innerHTML = `<em>${esc(fmtDateLong(session.date).toUpperCase())}</em><h2>${esc(session.title)}</h2><p class="muted">${esc(session.groups.join(' · '))} · ${c.done} séries${stats.kg > 0 ? ` · volume ${fmtKg(Math.round(stats.kg))} kg` : ''}</p>
      <div class="summary-exercises">${session.exercises.map(ex => { const swapNote = ex.swappedFrom ? `<small class="swap-note">Trocado: ${esc(ex.swappedFrom.name)}</small>` : ''; return `<div class="summary-ex"><b>${esc(ex.name)}</b>${swapNote}<small>${esc(ex.group)} · ${ex.sets} séries · ${ex.repsMin}–${ex.repsMax} rep.</small><ul>${ex.setRecords.map((r, i) => `<li>Série ${i + 1}: ${r.done ? `${r.loadKg != null ? fmtKg(r.loadKg) + ' kg × ' : ''}${r.reps} repeticoes` : 'não registrada'}</li>`).join('')}</ul></div>`; }).join('')}</div>
      <p class="muted">Revisão técnica das fichas e instruções pendente de profissional CREF. Os registros podem ser corrigidos enquanto a sessão está em andamento.</p>`;
  }

  // ---------------- IMC ----------------
  const decimal = s => { const v = String(s ?? '').trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN; };
  function imcClass(x, age) {
    if (age === 'other') return 'A interpretação precisa de avaliação específica.';
    if (age === 'older') return x < 22 ? 'Abaixo da faixa de referência para idosos' : x <= 27 ? 'Na faixa de referência para idosos' : 'Acima da faixa de referência para idosos';
    return x < 18.5 ? 'Baixo peso' : x < 25 ? 'Faixa adequada' : x < 30 ? 'Sobrepeso' : x < 35 ? 'Obesidade grau I' : x < 40 ? 'Obesidade grau II' : 'Obesidade grau III';
  }
  function imcDraw() {
    const history = $('#imcHistory'); if (!history) return; history.replaceChildren();
    for (const r of (state.imc || []).slice().reverse()) {
      const p = document.createElement('p'); p.textContent = `${new Date(r.date).toLocaleDateString('pt-BR')} · ${Number(r.kg).toLocaleString('pt-BR')} kg · ${Number(r.height).toLocaleString('pt-BR')} m · IMC ${Number(r.bmi).toFixed(2).replace('.', ',')}`; history.append(p);
    }
    if (!state.imc?.length) history.textContent = 'Nenhuma medida registrada.';
    const last = state.imc?.at(-1);
    if (last) { $('#imcKg').value = last.kg; $('#imcHeight').value = last.height; $('#imcAge').value = last.age || 'adult'; $('#imcValue').textContent = Number(last.bmi).toFixed(2).replace('.', ','); $('#imcCategory').textContent = imcClass(Number(last.bmi), last.age || 'adult'); $('#imcResult').hidden = false; }
  }
  function openIMC() { $('#imcError').textContent = ''; imcDraw(); $('#imc').showModal(); }
  function submitIMC(e) {
    e.preventDefault();
    let kg = decimal($('#imcKg').value), height = decimal($('#imcHeight').value); const age = $('#imcAge').value || 'adult';
    if (height > 3) height /= 100;
    if (!Number.isFinite(kg) || !Number.isFinite(height) || kg <= 0 || height <= 0 || kg > 500 || height < 0.5 || height > 2.8) { $('#imcError').textContent = 'Informe peso e altura válidos.'; return; }
    $('#imcError').textContent = '';
    state.imc = Array.isArray(state.imc) ? state.imc : [];
    state.imc.push({ kg, height, age, bmi: kg / (height * height), date: new Date().toISOString() }); save(); imcDraw();
  }
  function bindIMC() {
    $('#openIMC').onclick = openIMC;
    $('#imcClose').onclick = () => $('#imc').close();
    $('#imcForm').addEventListener('submit', submitIMC);
  }

  // ---------------- Binding estático e inicialização ----------------
  function bindStatic() {
    $('#brandHome').onclick = () => { if (ui.view === 'execution') goHomeAfterExecution(); else window.scrollTo({ top: 0, behavior: 'smooth' }); };
    $('#logoutBtn').onclick = logout;
    $('#loginForm').addEventListener('submit', handleLogin);
    $('#signupForm').addEventListener('submit', handleSignup);
    $('#onboardingForm').addEventListener('submit', handleOnboarding);
    $('#onboardingForm').addEventListener('change', e => { if (e.target.name === 'onboardGender') syncOnboardingGoalVisibility(); });
    $('#xpChip').onclick = openProgress;
    $('#openProgress')?.addEventListener('click', openProgress);
    $('#progressClose').onclick = () => $('#progressDialog').close();
    $('#progressContent').addEventListener('click', e => {
      const btn = e.target.closest('button'); if (!btn) return;
      if (btn.id === 'clearHistoryBtn') { $('#clearHistoryConfirm').hidden = false; btn.hidden = true; }
      else if (btn.id === 'clearHistoryCancelBtn') { $('#clearHistoryConfirm').hidden = true; $('#clearHistoryBtn').hidden = false; }
      else if (btn.id === 'clearHistoryConfirmBtn') clearTrainingHistory();
    });
    $('#openAnatomy').onclick = openAnatomyGeneric;
    $('#navHome').onclick = () => {
      if (ui.view === 'execution') { goHomeAfterExecution(); return; }
      ui.month = monthKeyOf(todayStr()); ui.selectedDate = today; renderHome(); window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    $('#calPrev').onclick = () => shiftMonth(-1);
    $('#calNext').onclick = () => shiftMonth(1);
    $('#calToday').onclick = () => { ui.month = monthKeyOf(todayStr()); ui.selectedDate = todayStr(); renderHome(); };
    $('#calendarGrid').addEventListener('click', e => { const b = e.target.closest('[data-date]'); if (b) selectDate(b.dataset.date); });
    $('#calendarGrid').addEventListener('mouseover', e => { const b = e.target.closest('[data-date]'); if (b) setCalendarPreview(b.dataset.date); });
    $('#calendarGrid').addEventListener('mouseleave', () => setCalendarPreview(ui.selectedDate));
    $('#calendarGrid').addEventListener('focusin', e => { const b = e.target.closest('[data-date]'); if (b) setCalendarPreview(b.dataset.date); });
    $('#calendarGrid').addEventListener('focusout', () => setCalendarPreview(ui.selectedDate));
    const detailClick = e => {
      const btn = e.target.closest('[data-action]'); if (!btn) return;
      const act = btn.dataset.action;
      if (act === 'continue-session') openActiveSession();
      else if (act === 'start-session') startOrContinueSession(btn.dataset.date || ui.selectedDate);
      else if (act === 'choose-rest-workout') chooseRestWorkout(btn.dataset.date || ui.selectedDate, Number(btn.dataset.weekday));
      else if (act === 'clear-rest-choice') clearRestChoice(btn.dataset.date || ui.selectedDate);
      else if (act === 'summary') { const s = state.sessions.find(x => x.id === btn.dataset.session); if (s) openSummary(s); }
    };
    $('#dayDetails').addEventListener('click', detailClick);
    $('#activeBanner').addEventListener('click', detailClick);
    $('#nextWorkouts').addEventListener('click', e => { const b = e.target.closest('[data-date]'); if (b) selectDate(b.dataset.date); });
    $('#openPlan').onclick = openPlanDialog;
    $('#planClose').onclick = () => $('#planDialog').close();
    $('#planCancel').onclick = () => $('#planDialog').close();
    $('#planForm').addEventListener('submit', savePlanForm);
    $$('input[name="planTemplate"]').forEach(r => r.addEventListener('change', () => {
      const female = $('input[name="planTemplate"]:checked')?.value === 'female';
      $('#planEmphasis').checked = female ? true : false; updatePlanFormUI();
    }));
    $('#summaryClose').onclick = () => $('#summaryDialog').close();
    bindIMC();
    bindExecution();
    bindRestDialog();
  }

  function init() {
    // Recalcula o dia local a cada carregamento; dados antigos são migrados no loadState().
    today = todayStr();
    ui.month = monthKeyOf(today); ui.selectedDate = today;
    if (state.activeSessionId) { const s = activeSession(); if (!s) state.activeSessionId = null; }
    if (state.auth.signedIn && state.auth.onboarded) ensureCycles(today);
    bindStatic();
    render();
    window.KrateusApp = { getState: () => state, engine, today: () => todayStr(), ui };
  }
  init();
})();
