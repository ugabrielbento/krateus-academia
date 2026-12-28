/* KRATEUS FIT v21 — aplicativo de hipertrofia (offline, DOM puro).
   Depende de: catalog, MEDIA_GIFS, MASCOTS (dados gerados), KrateusEngine, KrateusAnatomy, KrateusLibrary. */
(() => {
  'use strict';
  const EngineNS = globalThis.KrateusEngine;
  const TitlesNS = globalThis.KrateusTitles;
  const API_AVAILABLE = typeof location !== 'undefined' && /^https?:$/.test(location.protocol);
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
  const AUTH_MIN_PASSWORD = 8;
  const cleanName = raw => String(raw ?? '').trim().replace(/\s+/g, ' ');
  const validNamePart = v => v.length >= 2 && v.length <= 40 && /^[\p{L}][\p{L}\s'.-]*$/u.test(v);
  const accountPublicLabel = account => {
    if (!account) return 'Conta local';
    const full = [cleanName(account.name), cleanName(account.surname)].filter(Boolean).join(' ');
    if (full) return full;
    return account.login && account.loginType !== 'cpf' ? account.login : 'Conta local protegida';
  };
  function freshOnline() {
    return { token: null, rank: null, score: null, titleCount: 0, syncedAt: null, lastError: '', rankingAt: null, rankingError: '' };
  }
  function isValidCpf(cpf) {
    if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
    const check = len => {
      let sum = 0; for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
      const r = (sum * 10) % 11; return r === 10 ? 0 : r;
    };
    return check(9) === Number(cpf[9]) && check(10) === Number(cpf[10]);
  }
  function passwordProblem(raw) {
    const password = String(raw ?? '');
    if (password.length < AUTH_MIN_PASSWORD) return `A senha precisa ter pelo menos ${AUTH_MIN_PASSWORD} caracteres.`;
    if (password.length > 128) return 'A senha pode ter no máximo 128 caracteres.';
    if (/[\u0000-\u001f\u007f]/.test(password)) return 'A senha não pode conter caracteres de controle.';
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'A senha precisa ter pelo menos uma letra e um número.';
    return '';
  }
  function normalizeLogin(raw) {
    const value = String(raw ?? '').trim();
    if (!value) return { error: 'Informe CPF, usuário ou e-mail.' };
    if (value.includes('@')) {
      const login = value.toLowerCase();
      if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(login)) return { error: 'E-mail inválido. Confira o endereço.' };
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
  function freshTeacherData() { return { xp: 0, classes: 0, students: [], photo: null }; }

  const STORAGE_KEY = 'kfsetsV8';
  const LEGACY_BACKUP_KEY = 'kfsetsV8:pre-v21';
  const SCHEMA = 21;
  const FLAGS = { Peito: true };

  // ---------------- Estado e migração ----------------
  function freshState() {
    return {
      schema: SCHEMA, anatomyModel: 'male', trainingTemplate: 'male', level: 'intermediate', equipment: 'academy',
      limitations: [], lowerEmphasis: false, nextCycleSettings: null, programStart: null, cycles: [], sessions: [],
      activeSessionId: null, xp: 0, pendingXpEvents: [], pendingServerReset: false, lastLoads: {}, lastReps: {}, clearedHistory: {}, chests: {}, imc: [], sound: true, legacyLog: [], legacyMarks: {},
      restChoices: {}, auth: freshAuth(), profile: null, equippedTitle: null, online: freshOnline(), ranking: [],
      teachers: [], teacherData: freshTeacherData(),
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
      st.chests = st.chests && typeof st.chests === 'object' && !Array.isArray(st.chests) ? st.chests : {};
      st.pendingXpEvents = Array.isArray(raw.pendingXpEvents)
        ? raw.pendingXpEvents.filter(e => e && typeof e.id === 'string' && Number.isInteger(Number(e.xp)) && Number(e.xp) > 0).map(e => ({ id: e.id, xp: Number(e.xp) }))
        : [];
      st.pendingServerReset = Boolean(raw.pendingServerReset);
      st.equippedTitle = typeof st.equippedTitle === 'string' ? st.equippedTitle : null;
      const rawOnline = raw.online && typeof raw.online === 'object' ? raw.online : {};
      st.online = { ...freshOnline(), ...rawOnline, rank: Number.isFinite(rawOnline.rank) ? rawOnline.rank : null, score: Number.isFinite(rawOnline.score) ? rawOnline.score : null, titleCount: Number.isFinite(rawOnline.titleCount) ? rawOnline.titleCount : 0 };
      st.ranking = Array.isArray(raw.ranking) ? raw.ranking : [];
      st.teachers = Array.isArray(raw.teachers) ? raw.teachers : [];
      const rawTd = raw.teacherData && typeof raw.teacherData === 'object' ? raw.teacherData : {};
      st.teacherData = { ...freshTeacherData(), ...rawTd, xp: Number.isFinite(rawTd.xp) ? rawTd.xp : 0, classes: Number.isFinite(rawTd.classes) ? rawTd.classes : 0, students: Array.isArray(rawTd.students) ? rawTd.students : [] };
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
          account: acc && (acc.login || acc.loginHash) && acc.passwordHash && acc.salt
            ? {
              login: acc.login ? String(acc.login) : null, loginType: ['email', 'cpf', 'username'].includes(acc.loginType) ? acc.loginType : 'username',
              loginHash: acc.loginHash ? String(acc.loginHash) : null,
              name: cleanName(acc.name), surname: cleanName(acc.surname), role: ['student', 'teacher', 'admin'].includes(acc.role) ? acc.role : 'student',
              salt: String(acc.salt), passwordHash: String(acc.passwordHash), createdAt: acc.createdAt || null,
            }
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
  const ui = { view: 'home', authMode: 'login', month: monthKeyOf(today), selectedDate: today, currentExIndex: 0, editingSet: null, completedSessionId: null, busy: false, planDirty: false, titleFilter: 'all', titleQuery: '' };
  let adminUsersCache = []; let adminLoading = false; let adminError = '';

  function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { toast('Não foi possível salvar neste navegador.'); } }
  function awardXp(amount, eventId) {
    const xp = Math.floor(Number(amount) || 0);
    if (xp <= 0 || !eventId) return;
    if (!Array.isArray(state.pendingXpEvents)) state.pendingXpEvents = [];
    if (!state.pendingXpEvents.some(e => e.id === eventId)) state.pendingXpEvents.push({ id: String(eventId), xp });
    state.xp = (Number(state.xp) || 0) + xp;
  }
  function clearBusy(btn) { if (!btn) return; btn.disabled = false; if (btn.dataset.idleLabel) { btn.textContent = btn.dataset.idleLabel; delete btn.dataset.idleLabel; } btn.removeAttribute('aria-busy'); }
  function setBusy(btn, text) { if (!btn) return; btn.dataset.idleLabel = btn.textContent; btn.textContent = text; btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
  function showToast(msg, ms = 2200) {
    const el = $('#cheer'); if (!el) return; el.textContent = msg; el.hidden = false; el.className = 'pop';
    clearTimeout(showToast._t); showToast._t = setTimeout(() => { el.hidden = true; }, ms);
  }
  const toast = showToast;

  // ---------------- Ranking online (API local opcional) ----------------
  function profileIdentity() {
    const acc = state.auth?.account || {};
    const name = cleanName(acc.name) || 'Atleta';
    const surname = cleanName(acc.surname);
    return { name, surname, full: [name, surname].filter(Boolean).join(' ') };
  }
  function setOnlineToken(token) {
    state.online = { ...freshOnline(), ...(state.online || {}), token: token || null, lastError: '' };
  }
  function applyOnlineProfile(profile) {
    if (!profile) return;
    state.online = { ...freshOnline(), ...(state.online || {}) };
    if (Number.isFinite(profile.rank)) state.online.rank = profile.rank;
    if (Number.isFinite(profile.score)) state.online.score = profile.score;
    if (Number.isFinite(profile.titleCount)) state.online.titleCount = profile.titleCount;
    if (profile.name && state.auth?.account) { state.auth.account.name = cleanName(profile.name); state.auth.account.surname = cleanName(profile.surname || ''); }
    if (profile.role && ['student', 'teacher', 'admin'].includes(profile.role) && state.auth?.account) {
      const previousRole = state.auth.account.role || 'student';
      state.auth.account.role = profile.role;
      if (profile.role === 'admin' && !state.auth.onboarded) {
        state.auth.onboarded = true;
        state.profile = state.profile || { gender: 'male', goal: 'admin', goalLabel: 'Administrador(a)', level: 'intermediate', equipment: 'academy' };
      }
      if (profile.role === 'teacher') { ensureTeacherData(); syncPublicTeacherProfile(); }
      else if (previousRole === 'teacher' && state.teachers) {
        state.teachers = state.teachers.filter(t => t.id !== (state.auth.account.login || state.auth.account.loginHash || state.auth.account.name));
      }
      if (previousRole !== profile.role) { try { syncVisible(); } catch { /* render inicial */ } }
    }
    if (!state.pendingServerReset && Number.isFinite(profile.xp) && profile.xp > (Number(state.xp) || 0)) state.xp = profile.xp;
    const normalized = TitlesNS.normalizeEquipped(profile.equippedTitle, state.xp);
    if (normalized) state.equippedTitle = normalized;
    else if (profile.equippedTitle === null) state.equippedTitle = TitlesNS.normalizeEquipped(state.equippedTitle, state.xp);
    state.online.syncedAt = new Date().toISOString();
    state.online.lastError = '';
  }
  async function apiRequest(path, { method = 'GET', body = null, token = null } = {}) {
    if (!API_AVAILABLE) return { ok: false, offline: true, error: 'Ranking online disponível somente quando o app é aberto pelo servidor.' };
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const headers = {};
      if (body) headers['Content-Type'] = 'application/json';
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctrl.signal });
      let data = null; try { data = await res.json(); } catch { /* resposta sem JSON */ }
      if (!res.ok) return { ok: false, status: res.status, error: (data && data.error) || `Falha no servidor (${res.status}).` };
      return { ok: true, ...(data || {}) };
    } catch { return { ok: false, offline: true, error: 'Ranking online indisponível. Verifique se o servidor de ranking está ligado.' }; }
    finally { clearTimeout(timer); }
  }
  async function activateRankingAccount(cpf, password, name, surname) {
    let res = await apiRequest('/api/register', { method: 'POST', body: { cpf, name, surname, password } });
    if (!res.ok && res.status === 409) res = await apiRequest('/api/login', { method: 'POST', body: { cpf, password } });
    if (res.ok && res.token) { setOnlineToken(res.token); applyOnlineProfile(res.profile); return { ok: true }; }
    state.online = { ...freshOnline(), ...(state.online || {}), lastError: res.error || 'Não foi possível ativar o ranking.' };
    return { ok: false, error: res.error || 'Não foi possível ativar o ranking.' };
  }
  async function serverLoginAccount(cpf, password) {
    const res = await apiRequest('/api/login', { method: 'POST', body: { cpf, password } });
    if (res.ok && res.token) { setOnlineToken(res.token); applyOnlineProfile(res.profile); return { ok: true }; }
    return { ok: false, error: res.error || '', offline: Boolean(res.offline) };
  }
  async function serverAdminLogin(login, password) {
    if (!login) return { ok: false };
    const res = await apiRequest('/api/admin/login', { method: 'POST', body: { login, password } });
    if (res.ok && res.token) { setOnlineToken(res.token); applyOnlineProfile(res.profile); return { ok: true }; }
    return { ok: false, error: res.error || '', offline: Boolean(res.offline) };
  }
  async function syncOnlineProfile({ reset = false } = {}) {
    if (!API_AVAILABLE) return { ok: false, offline: true, error: 'Ranking online disponível somente pelo servidor.' };
    const token = state.online?.token;
    if (!token) return { ok: false, error: 'Perfil do ranking ainda não ativado.' };
    const who = profileIdentity();
    const shouldReset = Boolean(reset) || Boolean(state.pendingServerReset);
    const pending = shouldReset ? [] : (Array.isArray(state.pendingXpEvents) ? state.pendingXpEvents.slice(0, 200) : []);
    const res = await apiRequest('/api/sync', {
      method: 'POST', token,
      body: {
        name: who.name, surname: who.surname,
        streak: shouldReset ? 0 : computeStreak(), equippedTitle: shouldReset ? null : TitlesNS.normalizeEquipped(state.equippedTitle, state.xp),
        reset: shouldReset, events: pending, today: todayStr(),
      },
    });
    if (res.ok) {
      if (shouldReset) { state.pendingServerReset = false; state.pendingXpEvents = []; }
      else if (pending.length) {
        const sent = new Set(pending.map(e => e.id));
        state.pendingXpEvents = (Array.isArray(state.pendingXpEvents) ? state.pendingXpEvents : []).filter(e => !sent.has(e.id));
      }
      applyOnlineProfile(res.profile); save(); if ($('#profileDialog')?.open) renderProfile(); return { ok: true };
    }
    state.online = { ...freshOnline(), ...(state.online || {}) };
    if (res.status === 401) { state.online.token = null; state.online.lastError = 'Sessão do ranking expirada. Entre novamente com CPF ou reative abaixo.'; }
    else state.online.lastError = res.error || 'Ranking online indisponível.';
    save(); if ($('#profileDialog')?.open) renderProfile();
    return res;
  }
  async function refreshRanking() {
    if (!API_AVAILABLE) return { ok: false, offline: true, error: 'Ranking online disponível somente pelo servidor.' };
    const res = await apiRequest(`/api/ranking?date=${encodeURIComponent(todayStr())}`, { token: state.online?.token || null });
    state.online = { ...freshOnline(), ...(state.online || {}) };
    if (res.ok) { state.ranking = Array.isArray(res.ranking) ? res.ranking : []; state.online.rankingAt = new Date().toISOString(); state.online.rankingError = ''; }
    else state.online.rankingError = res.error || 'Ranking indisponível.';
    save(); if ($('#profileDialog')?.open) renderProfile();
    return res;
  }

  // ---------------- Login, cadastro e onboarding ----------------
  function resetPasswordToggles() {
    for (const btn of $$('.toggle-pass')) {
      const input = $('#' + btn.dataset.togglePass); if (input) input.type = 'password';
      btn.textContent = 'Mostrar'; btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-label', 'Mostrar senha');
    }
  }
  function togglePassword(btn) {
    const input = $('#' + btn.dataset.togglePass); if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? 'Ocultar' : 'Mostrar';
    btn.setAttribute('aria-pressed', String(show));
    btn.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
    input.focus();
  }
  function renderAuth() {
    const hasAccount = Boolean(state.auth.account);
    const mode = hasAccount ? 'login' : (ui.authMode === 'signup' ? 'signup' : 'login');
    ui.authMode = mode;
    const signup = mode === 'signup';
    $('#authTitle').textContent = signup ? 'Criar sua conta' : 'Entrar na sua conta';
    $('#authLead').textContent = signup
      ? 'Crie sua conta com nome, sobrenome e CPF, usuário ou e-mail + senha para montar seu treino e seu perfil.'
      : (hasAccount ? 'Use o CPF, usuário ou e-mail cadastrado neste dispositivo e sua senha para continuar de onde parou.' : 'Entre com CPF, usuário ou e-mail e senha. Se ainda não tem conta, escolha criar uma quando quiser.');
    $('#loginForm').hidden = signup;
    $('#signupForm').hidden = !signup;
    const showSignup = $('#showSignupBtn'), showLogin = $('#showLoginBtn');
    if (showSignup) showSignup.hidden = hasAccount || signup;
    if (showLogin) showLogin.hidden = !signup;
    $('#loginError').textContent = '';
    $('#signupError').textContent = '';
    const hint = $('#loginAccountHint');
    if (hint) hint.textContent = hasAccount ? `Conta neste dispositivo: ${accountPublicLabel(state.auth.account)}` : '';
    resetPasswordToggles();
    renderPublicTeachers();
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
    today = todayStr(); ui.view = isTeacherAccount() ? 'teacher' : isAdminAccount() ? 'admin' : 'home'; ui.month = monthKeyOf(today); ui.selectedDate = today;
    ui.currentExIndex = 0; ui.editingSet = null; ui.completedSessionId = null; ui.busy = false;
    ensureCycles(today);
    if (ui.view === 'admin') { renderAdmin(); loadAdminUsers(); return; }
    if (ui.view === 'teacher') { renderTeacher(); return; }
    renderHome();
  }
  async function handleSignup(e) {
    e.preventDefault();
    const err = $('#signupError'); err.textContent = '';
    if (state.auth.account) { err.textContent = 'Já existe uma conta local neste dispositivo. Entre com ela.'; renderAuth(); return; }
    const name = cleanName($('#signupName').value), surname = cleanName($('#signupSurname').value);
    if (!validNamePart(name)) { err.textContent = 'Informe seu nome (de 2 a 40 letras).'; $('#signupName').focus(); return; }
    if (!validNamePart(surname)) { err.textContent = 'Informe seu sobrenome (de 2 a 40 letras).'; $('#signupSurname').focus(); return; }
    const id = normalizeLogin($('#signupId').value); if (id.error) { err.textContent = id.error; return; }
    const pass = $('#signupPass').value, pass2 = $('#signupPass2').value;
    const problem = passwordProblem(pass);
    if (problem) { err.textContent = problem; return; }
    if (pass !== pass2) { err.textContent = 'As senhas não coincidem. Repita a mesma senha.'; return; }
    const btn = $('#signupForm button[type=submit]'); setBusy(btn, 'Criando conta…');
    try {
      const salt = randomSalt(); const passwordHash = await hashPassword(pass, salt);
      const isCpf = id.type === 'cpf';
      const loginHash = isCpf ? await hashPassword('cpf:' + id.login, salt) : null;
      if (!passwordHash || (isCpf && !loginHash)) { err.textContent = 'Não foi possível proteger a senha neste navegador. Use Chrome ou Edge atualizado.'; return; }
      const hadPlan = hasExistingData(state);
      // Todo cadastro começa como aluno; só o administrador/staff define quem é professor.
      state.auth.account = {
        login: isCpf ? null : id.login, loginType: id.type, loginHash,
        name, surname, salt, passwordHash, createdAt: new Date().toISOString(), role: 'student',
      };
      state.auth.signedIn = true; state.auth.legacy = false;
      state.auth.onboarded = Boolean(state.auth.onboarded || hadPlan);
      state.online = freshOnline(); state.ranking = []; state.equippedTitle = null;
      save();
      // Conta por CPF entra automaticamente no ranking online quando o servidor está disponível.
      if (isCpf && API_AVAILABLE) { await activateRankingAccount(id.login, pass, name, surname); save(); }
      // Usuário/email configurado como staff no servidor entra como administrador; usuários normais recebem 401 e seguem alunos.
      else if (!isCpf && API_AVAILABLE) { await serverAdminLogin(id.login, pass); save(); }
      if (state.auth.account.role === 'admin') {
        state.auth.onboarded = true;
        state.profile = state.profile || { gender: 'male', goal: 'admin', goalLabel: 'Administrador(a)', level: 'intermediate', equipment: 'academy' };
        save();
      }
      e.target.reset();
      if (state.auth.onboarded) goToHomeAfterAuth(); else render();
    } catch { err.textContent = 'Não foi possível criar a conta. Tente novamente.'; }
    finally { clearBusy(btn); }
  }
  async function handleLogin(e) {
    e.preventDefault();
    const err = $('#loginError'); err.textContent = '';
    const id = normalizeLogin($('#loginId').value); if (id.error) { err.textContent = 'CPF, usuário, e-mail ou senha inválidos.'; return; }
    const pass = $('#loginPass').value; if (!pass) { err.textContent = 'Informe sua senha.'; return; }
    const acc = state.auth.account;
    const btn = $('#loginForm button[type=submit]'); setBusy(btn, 'Entrando…');
    try {
      // Navegador sem conta local: valida no servidor (CPF ou conta staff/admin) e cria a conta local a partir do perfil.
      if (!acc) {
        if (!API_AVAILABLE) { err.textContent = 'CPF, usuário, e-mail ou senha inválidos.'; return; }
        let serverRes = null; let serverStatus = 0;
        if (id.type === 'cpf') { const r = await apiRequest('/api/login', { method: 'POST', body: { cpf: id.login, password: pass } }); if (r.status) serverStatus = r.status; if (r.ok && r.token) serverRes = r; }
        if (!serverRes) { const r = await apiRequest('/api/admin/login', { method: 'POST', body: { login: id.login, password: pass } }); if (r.status) serverStatus = r.status; if (r.ok && r.token) serverRes = r; }
        if (!serverRes) {
          err.textContent = serverStatus === 404 || serverStatus === 405
            ? 'Este endereço é a versão estática (sem servidor). Use “Criar conta” para criar uma conta local neste navegador; o login staff/admin funciona pelo servidor local.'
            : 'CPF, usuário, e-mail ou senha inválidos.';
          return;
        }
        const salt = randomSalt(); const passwordHash = await hashPassword(pass, salt); const isCpf = id.type === 'cpf';
        const loginHash = isCpf ? await hashPassword('cpf:' + id.login, salt) : null;
        if (!passwordHash || (isCpf && !loginHash)) { err.textContent = 'Não foi possível proteger a senha neste navegador. Use Chrome ou Edge atualizado.'; return; }
        const prof = serverRes.profile || {}; const role = ['student', 'teacher', 'admin'].includes(prof.role) ? prof.role : 'student';
        state.auth.account = {
          login: isCpf ? null : id.login, loginType: id.type, loginHash, name: cleanName(prof.name) || id.login, surname: cleanName(prof.surname) || '',
          salt, passwordHash, createdAt: new Date().toISOString(), role,
        };
        state.auth.signedIn = true; state.auth.legacy = false;
        state.auth.onboarded = role === 'admin' || role === 'teacher';
        if (state.auth.onboarded) state.profile = { gender: 'male', goal: role === 'admin' ? 'admin' : 'teacher', goalLabel: role === 'admin' ? 'Administrador(a)' : 'Professor(a)', level: 'intermediate', equipment: 'academy' };
        state.online = freshOnline(); state.ranking = []; state.equippedTitle = null;
        setOnlineToken(serverRes.token); applyOnlineProfile(prof);
        if (state.auth.account.role === 'admin') state.auth.onboarded = true;
        save(); e.target.reset();
        if (state.auth.onboarded) goToHomeAfterAuth(); else { ui.authMode = 'login'; renderOnboarding(); syncVisible(); }
        return;
      }
      const passwordHash = await hashPassword(pass, acc.salt);
      let loginOk = false;
      if (acc.loginType === 'cpf') {
        if (id.type === 'cpf') {
          if (acc.loginHash) loginOk = (await hashPassword('cpf:' + id.login, acc.salt)) === acc.loginHash;
          else if (acc.login && /^\d{11}$/.test(acc.login)) loginOk = id.login === acc.login;
        }
      } else loginOk = id.login === acc.login;
      if (!loginOk || !passwordHash) { err.textContent = 'CPF, usuário, e-mail ou senha inválidos.'; return; }
      // A conta local pode guardar uma senha antiga depois de a senha ser trocada no servidor (ex.: staff/admin).
      // Confirma a senha nova no servidor usando o mesmo login da conta local; nunca mistura duas contas.
      if (passwordHash !== acc.passwordHash) {
        const serverRes = API_AVAILABLE ? (id.type === 'cpf' ? await serverLoginAccount(id.login, pass) : await serverAdminLogin(id.login, pass)) : { ok: false };
        const newSalt = serverRes.ok ? randomSalt() : null;
        const newPasswordHash = newSalt ? await hashPassword(pass, newSalt) : null;
        const newLoginHash = newSalt && id.type === 'cpf' ? await hashPassword('cpf:' + id.login, newSalt) : null;
        if (serverRes.ok && newPasswordHash && (id.type !== 'cpf' || newLoginHash)) {
          acc.salt = newSalt; acc.passwordHash = newPasswordHash;
          if (id.type === 'cpf') { acc.loginType = 'cpf'; acc.loginHash = newLoginHash; acc.login = null; }
          state.auth.signedIn = true; save(); e.target.reset(); goToHomeAfterAuth(); return;
        }
        err.textContent = 'CPF, usuário, e-mail ou senha inválidos.'; return;
      }
      // Contas antigas com CPF em texto puro migram para hash local no primeiro login.
      if (acc.loginType === 'cpf' && !acc.loginHash && id.type === 'cpf') {
        const lh = await hashPassword('cpf:' + id.login, acc.salt);
        if (lh) { acc.loginHash = lh; acc.login = null; }
      }
      state.auth.signedIn = true; save();
      if (id.type === 'cpf' && API_AVAILABLE) {
        const serverRes = await serverLoginAccount(id.login, pass);
        if (acc.role === 'admin' && !serverRes.ok) {
          state.auth.signedIn = false; state.online = freshOnline(); save();
          err.textContent = serverRes.offline ? 'Servidor local indisponível. Ligue o servidor e tente novamente.' : 'A senha da conta staff foi alterada no servidor. Use a senha atual.';
          return;
        }
        if (serverRes.ok && state.pendingServerReset) await syncOnlineProfile({ reset: true });
        save();
      } else if (API_AVAILABLE) {
        const adminRes = await serverAdminLogin(id.login, pass);
        if (acc.role === 'admin' && !adminRes.ok) {
          state.auth.signedIn = false; state.online = freshOnline(); save();
          err.textContent = adminRes.offline ? 'Servidor local indisponível. Ligue o servidor e tente novamente.' : 'A senha da conta staff foi alterada no servidor. Use a senha atual.';
          return;
        }
        if (!adminRes.ok && state.online?.token) { await syncOnlineProfile(); save(); }
      }
      e.target.reset(); goToHomeAfterAuth();
    } catch { err.textContent = 'Não foi possível entrar. Tente novamente.'; }
    finally { clearBusy(btn); }
  }
  function logout() {
    stopRestTimer();
    for (const d of $$('dialog[open]')) { try { d.close(); } catch { /* diálogo já fechado */ } }
    const token = state.online?.token;
    if (API_AVAILABLE && token) {
      try { fetch('/api/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, keepalive: true }).catch(() => {}); } catch { /* sem rede */ }
    }
    state.online = freshOnline();
    state.auth.signedIn = false; save();
    ui.authMode = 'login'; ui.view = 'home'; adminUsersCache = []; adminLoading = false; adminError = '';
    render();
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

  // ---------------- Ala do professor e administração ----------------
  function isTeacherAccount() { return state.auth?.account?.role === 'teacher'; }
  function isAdminAccount() { return state.auth?.account?.role === 'admin'; }
  function ensureTeacherData() {
    if (!state.teacherData || typeof state.teacherData !== 'object') state.teacherData = freshTeacherData();
    const td = state.teacherData;
    td.xp = Number.isFinite(td.xp) ? td.xp : 0; td.classes = Number.isFinite(td.classes) ? td.classes : 0;
    if (!Array.isArray(td.students)) td.students = [];
    return td;
  }
  function teacherDisplayName(acc = state.auth?.account) { return [cleanName(acc?.name), cleanName(acc?.surname)].filter(Boolean).join(' ') || 'Professor(a)'; }
  function teacherTitleFor(xp) {
    const tiers = [['Professor Iniciante', 0], ['Professor Motivador', 50], ['Professor Estrategista', 150], ['Professor Referência', 300], ['Professor Mestre', 600]];
    let title = tiers[0][0]; for (const [name, min] of tiers) if (xp >= min) title = name; return title;
  }
  function teacherBadgesFor(td) {
    const n = td.students.length;
    return [
      { id: 'first-plan', label: 'Primeira aula montada', ok: td.classes >= 1, hint: 'Monte um treino para um aluno.' },
      { id: 'three-plans', label: '3 aulas montadas', ok: td.classes >= 3, hint: 'Monte 3 treinos.' },
      { id: 'first-student', label: 'Primeiro aluno', ok: n >= 1, hint: 'Cadastre um aluno.' },
      { id: 'three-students', label: 'Turma com 3 alunos', ok: n >= 3, hint: 'Cadastre 3 alunos.' },
      { id: 'xp100', label: '100 XP de professor', ok: td.xp >= 100, hint: 'Acumule 100 XP como professor.' },
      { id: 'xp300', label: 'Professor Mestre', ok: td.xp >= 300, hint: 'Alcance 300 XP de professor.' },
    ];
  }
  function syncPublicTeacherProfile() {
    if (!isTeacherAccount()) return null;
    const acc = state.auth.account, td = ensureTeacherData();
    if (!Array.isArray(state.teachers)) state.teachers = [];
    const id = acc.login || acc.loginHash || acc.name || 'professor';
    const profile = { id, name: teacherDisplayName(acc), photo: td.photo || null, title: teacherTitleFor(td.xp), xp: td.xp, classes: td.classes, studentsCount: td.students.length, badges: teacherBadgesFor(td).filter(b => b.ok).map(b => b.label), createdAt: acc.createdAt || new Date().toISOString() };
    const idx = state.teachers.findIndex(t => t.id === id);
    if (idx >= 0) state.teachers[idx] = { ...state.teachers[idx], ...profile }; else state.teachers.push(profile);
    return profile;
  }
  function avatarHtml(name, photo, cls = 'avatar') {
    if (photo) return `<img class="${cls}" src="${esc(photo)}" alt="${esc(name)}">`;
    const initials = String(name || 'P').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'P';
    return `<span class="${cls} avatar-initials" aria-hidden="true">${esc(initials)}</span>`;
  }
  function publicTeachersHtml() {
    const list = Array.isArray(state.teachers) ? state.teachers : [];
    if (!list.length) return '';
    return `<div class="teachers-head"><h2>Professores</h2><small class="mini-muted">Toque em um professor para abrir o perfil</small></div><div class="teacher-cards">${list.map(t => `<button type="button" class="teacher-card" data-teacher-id="${esc(t.id)}">${avatarHtml(t.name, t.photo)}<span><b>${esc(t.name)}</b><small class="teacher-title">${esc(t.title || 'Professor')} · ${Number(t.xp) || 0} XP</small><small>${esc((t.badges || []).slice(0, 2).join(' · ') || 'Sem emblemas ainda')}</small></span></button>`).join('')}</div>`;
  }
  function renderPublicTeachers() {
    const html = publicTeachersHtml();
    for (const id of ['authTeachers', 'homeTeachers']) { const el = $('#' + id); if (!el) continue; el.innerHTML = html; el.hidden = !html; }
  }
  function openTeacherProfile(id) {
    const t = (state.teachers || []).find(x => x.id === id); if (!t) return;
    const box = $('#teacherProfileContent'); if (!box) return;
    box.innerHTML = `<div class="teacher-public-head">${avatarHtml(t.name, t.photo, 'avatar avatar-lg')}<div><span class="chip subtle teacher-role-chip">PROFESSOR</span><h3>${esc(t.name)}</h3><p class="plan-meta">${esc(t.title || 'Professor')} · ${Number(t.xp) || 0} XP de professor · ${Number(t.classes) || 0} aula(s) montada(s) · ${Number(t.studentsCount) || 0} aluno(s)</p></div></div>
      <div class="teacher-badges">${(t.badges || []).length ? (t.badges || []).map(b => `<span class="teacher-badge unlocked">✓ ${esc(b)}</span>`).join('') : '<p class="muted">Ainda sem emblemas. Monte aulas para ganhar XP e títulos.</p>'}</div>
      <p class="muted">Professor cadastrado na plataforma KRATEUS FIT. Os treinos montados por ele aparecem para o aluno escolhido com o nome "${esc(t.name)}".</p>`;
    $('#teacherProfileTitle').textContent = t.name || 'Perfil do professor';
    $('#teacherProfileDialog').showModal();
  }
  function handleAddStudent(e) {
    e.preventDefault();
    const err = $('#teacherStudentError'); if (err) err.textContent = '';
    const name = cleanName($('#studentName').value);
    if (!validNamePart(name)) { if (err) err.textContent = 'Informe o nome do aluno (2 a 40 letras).'; $('#studentName').focus(); return; }
    const td = ensureTeacherData();
    const gender = $('#studentGender').value === 'female' ? 'female' : 'male';
    const goalRaw = $('#studentGoal').value;
    const goal = gender === 'female' && goalRaw === 'glutes' ? 'glutes' : (goalRaw === 'fat_loss' ? 'fat_loss' : 'muscle');
    td.students.push({ id: 'st' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, login: cleanName($('#studentLogin').value), gender, goal, level: $('#studentLevel').value, equipment: $('#studentEquipment').value, limitations: [], createdAt: new Date().toISOString(), plan: null });
    syncPublicTeacherProfile(); save(); renderTeacher(); showToast('Aluno adicionado.');
  }
  function buildStudentPlan(studentId, settings = {}) {
    const td = ensureTeacherData(); const st = td.students.find(x => x.id === studentId); if (!st) return;
    const cfg = normalizeSettings({ template: st.gender === 'female' ? 'female' : 'male', level: settings.level || st.level, equipment: settings.equipment || st.equipment, limitations: settings.limitations || [], lowerEmphasis: st.gender === 'female' && Boolean(settings.lowerEmphasis ?? st.goal === 'glutes') });
    const cycle = engine.buildCycle({ ...cfg, cycleIndex: 0 });
    st.level = cfg.level; st.equipment = cfg.equipment; st.limitations = cfg.limitations; st.lowerEmphasis = cfg.lowerEmphasis;
    st.plan = { teacherId: state.auth.account.login || state.auth.account.name || 'professor', teacherName: teacherDisplayName(), teacherTitle: teacherTitleFor(td.xp), title: `Treino do professor ${teacherDisplayName()}`, settings: cfg, days: cycle.days, totalSets: Object.values(cycle.days).reduce((n, d) => n + (d?.totalSets || 0), 0), createdAt: new Date().toISOString() };
    td.classes += 1; td.xp += 20;
    syncPublicTeacherProfile(); save();
  }
  function openStudentBuilder(studentId) {
    const td = ensureTeacherData(); const st = td.students.find(x => x.id === studentId); if (!st) return;
    const box = $('#teacherStudentContent'); if (!box) return;
    $('#teacherStudentTitle').textContent = `Montar treino · ${st.name}`;
    const lims = st.limitations || [];
    box.innerHTML = `<p class="muted">Aluno: <b>${esc(st.name)}</b> · ${st.gender === 'female' ? 'Feminino' : 'Masculino'} · ${esc(st.goal === 'glutes' ? 'Glúteos e pernas' : st.goal === 'fat_loss' ? 'Emagrecer com saúde' : 'Ganhar massa muscular')}</p>
      <form id="teacherPlanForm" class="plan-form" novalidate>
        <fieldset><legend>Nível</legend><select id="tpLevel" class="plan-select"><option value="beginner"${(st.level==='beginner'?' selected':'')}>Iniciante</option><option value="intermediate"${(st.level==='intermediate'?' selected':'')}>Intermediário</option><option value="advanced"${(st.level==='advanced'?' selected':'')}>Avançado</option></select></fieldset>
        <fieldset><legend>Equipamentos</legend><select id="tpEquipment" class="plan-select"><option value="academy"${(st.equipment==='academy'?' selected':'')}>Academia completa</option><option value="home"${(st.equipment==='home'?' selected':'')}>Em casa</option></select></fieldset>
        <fieldset><legend>Limitações (opcional)</legend><div class="checks">
          <label><input type="checkbox" class="tp-limit" value="shoulder"${lims.includes('shoulder')?' checked':''}> <span>Ombro sensível</span></label>
          <label><input type="checkbox" class="tp-limit" value="knee"${lims.includes('knee')?' checked':''}> <span>Joelho sensível</span></label>
          <label><input type="checkbox" class="tp-limit" value="lowerBack"${lims.includes('lowerBack')?' checked':''}> <span>Coluna/lombar sensível</span></label>
        </div></fieldset>
        ${st.gender === 'female' ? `<label class="check-line"><input type="checkbox" id="tpEmphasis"${st.lowerEmphasis ? ' checked' : ''}> <span>Ênfase extra em glúteos e membros inferiores</span></label>` : ''}
        <p class="plan-help">Ao salvar, o treino é gerado pelo motor de hipertrofia para este aluno e aparece com o título “Treino do professor ${esc(teacherDisplayName())}”. Cada treino montado vale +20 XP de professor.</p>
        <div class="plan-actions"><button type="button" class="ghost" id="teacherPlanCancel">Cancelar</button><button type="submit" class="primary">Montar treino do professor</button></div>
      </form>`;
    $('#teacherPlanForm').addEventListener('submit', e => {
      e.preventDefault();
      buildStudentPlan(st.id, { level: $('#tpLevel').value, equipment: $('#tpEquipment').value, limitations: $$('.tp-limit').filter(c => c.checked).map(c => c.value), lowerEmphasis: Boolean($('#tpEmphasis')?.checked) });
      $('#teacherStudentDialog').close(); renderTeacher(); showToast(`Treino montado para ${st.name}. +20 XP de professor.`, 3200);
    });
    $('#teacherPlanCancel').onclick = () => $('#teacherStudentDialog').close();
    $('#teacherStudentDialog').showModal();
  }
  function openStudentPreview(studentId) {
    const td = ensureTeacherData(); const st = td.students.find(x => x.id === studentId); if (!st || !st.plan) return;
    const plan = st.plan, box = $('#teacherStudentContent'); if (!box) return;
    $('#teacherStudentTitle').textContent = `Visão do aluno · ${st.name}`;
    const weekdayNames = ['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'];
    box.innerHTML = `<h3>Olá, ${esc(st.name)}!</h3><p class="muted">Na sua tela de plano aparece a opção de escolher o treino específico montado para você pelo seu professor:</p>
      <label class="teacher-plan-option"><input type="radio" name="studentPlanChoice" value="teacher" checked><span><b>Treino do professor ${esc(plan.teacherName)}</b><small>${esc(plan.title)} · ${Object.values(plan.days).filter(Boolean).length} dias/semana · ${plan.totalSets} séries · montado só para ${esc(st.name)}</small></span></label>
      <label class="teacher-plan-option"><input type="radio" name="studentPlanChoice" value="auto"><span><b>Treino automático do app</b><small>Plano padrão gerado pelas respostas do cadastro</small></span></label>
      <div class="student-plan-days">${Object.entries(plan.days).filter(([, d]) => d).map(([wd, d]) => `<p><b>${weekdayNames[wd] || ('Dia ' + wd)}</b> · ${esc(d.title)}<small>${esc(d.exercises.map(e => e.name).join(' · '))}</small></p>`).join('')}</div>`;
    $('#teacherStudentDialog').showModal();
  }
  function renderTeacher() {
    const view = $('#teacherView'); if (!view) return;
    if (!isTeacherAccount()) { ui.view = 'home'; renderHome(); return; }
    ui.view = 'teacher';
    const acc = state.auth.account, td = ensureTeacherData(), name = teacherDisplayName(acc), title = teacherTitleFor(td.xp), badges = teacherBadgesFor(td);
    const students = td.students;
    view.innerHTML = `<section class="card teacher-profile-card" aria-label="Perfil do professor">
      <div class="teacher-profile-head">${avatarHtml(name, td.photo, 'avatar avatar-lg')}<div><span class="chip subtle teacher-role-chip">PROFESSOR</span><h1 id="teacherName">${esc(name)}</h1><p class="plan-meta" id="teacherStats">${esc(title)} · ${td.xp} XP de professor · ${td.classes} aula(s) montada(s) · ${students.length} aluno(s)</p></div><button type="button" class="ghost compact" id="teacherPhotoBtn">Alterar foto</button><input type="file" id="teacherPhotoInput" accept="image/*" hidden></div>
      <div class="teacher-badges" id="teacherBadges">${badges.map(b => `<span class="teacher-badge${b.ok ? ' unlocked' : ''}">${b.ok ? '✓' : '○'} ${esc(b.label)}</span>`).join('')}</div>
      <div class="teacher-tools"><button type="button" class="ghost compact" id="teacherOpenLib">Biblioteca</button><button type="button" class="ghost compact" id="teacherOpenAnatomy">Anatomia 3D</button><button type="button" class="ghost compact" id="teacherOpenIMC">IMC</button><button type="button" class="ghost compact" id="teacherOpenHome">Meu calendário</button></div>
    </section>
    <section class="card teacher-students-card" aria-label="Alunos do professor"><div class="between"><h2>Meus alunos</h2><span class="chip subtle">${students.length} aluno${students.length === 1 ? '' : 's'}</span></div>
      <form id="teacherAddStudentForm" class="teacher-add-form" novalidate>
        <div class="input-grid"><label for="studentName">Nome do aluno<input id="studentName" type="text" maxlength="40" placeholder="Ex.: Ana Costa"></label><label for="studentLogin">Login do aluno (opcional)<input id="studentLogin" type="text" maxlength="60" placeholder="Ex.: ana@email.com"></label></div>
        <div class="input-grid"><label for="studentGender">Perfil<select id="studentGender"><option value="male">Masculino</option><option value="female">Feminino</option></select></label><label for="studentGoal">Objetivo<select id="studentGoal"><option value="muscle">Ganhar massa muscular</option><option value="fat_loss">Emagrecer com saúde</option><option value="glutes">Glúteos e pernas em destaque</option></select></label></div>
        <div class="input-grid"><label for="studentLevel">Nível<select id="studentLevel"><option value="beginner">Iniciante</option><option value="intermediate" selected>Intermediário</option><option value="advanced">Avançado</option></select></label><label for="studentEquipment">Local<select id="studentEquipment"><option value="academy">Academia completa</option><option value="home">Em casa</option></select></label></div>
        <p id="teacherStudentError" class="form-error" role="alert"></p>
        <button type="submit" class="primary">Adicionar aluno</button>
      </form>
      <div id="teacherStudentsList">${students.length ? students.map(st => {
        const plan = st.plan;
        const planHtml = plan ? `<div class="student-plan"><b>Treino do professor ${esc(name)}</b><small>${esc(plan.title)} · ${Object.values(plan.days).filter(Boolean).length} dias · ${plan.totalSets} séries · específico para ${esc(st.name)}</small></div>` : '<small class="muted">Ainda sem treino montado.</small>';
        const goalText = st.goal === 'glutes' ? 'Glúteos e pernas' : st.goal === 'fat_loss' ? 'Emagrecer com saúde' : 'Ganhar massa muscular';
        return `<article class="student-card"><div><b>${esc(st.name)}</b><small>${st.gender === 'female' ? 'Feminino' : 'Masculino'} · ${esc(goalText)} · ${esc(EngineNS.LEVEL_LABEL[st.level] || 'Intermediário')} · ${st.equipment === 'home' ? 'Em casa' : 'Academia completa'}</small>${st.login ? `<small>Login: ${esc(st.login)}</small>` : ''}${planHtml}</div><div class="student-actions"><button type="button" class="ghost compact" data-action="build-student" data-id="${esc(st.id)}">${plan ? 'Reestruturar treino' : 'Montar treino'}</button>${plan ? `<button type="button" class="ghost compact" data-action="preview-student" data-id="${esc(st.id)}">Ver como aluno</button>` : ''}</div></article>`;
      }).join('') : '<p class="muted">Nenhum aluno cadastrado ainda. Adicione um aluno para montar o treino dele.</p>'}</div>
    </section>`;
    $('#teacherPhotoBtn').onclick = () => $('#teacherPhotoInput').click();
    $('#teacherPhotoInput').onchange = e => {
      const file = e.target.files?.[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { td.photo = String(reader.result || ''); syncPublicTeacherProfile(); save(); renderTeacher(); showToast('Foto do professor atualizada.'); };
      reader.readAsDataURL(file);
    };
    $('#teacherAddStudentForm').onsubmit = handleAddStudent;
    $('#teacherOpenLib').onclick = () => $('#openlib').click();
    $('#teacherOpenAnatomy').onclick = () => openAnatomyGeneric();
    $('#teacherOpenIMC').onclick = () => openIMC();
    $('#teacherOpenHome').onclick = () => { ui.view = 'home'; renderHome(); };
    syncPublicTeacherProfile(); renderPublicTeachers(); renderHeader(); syncVisible();
    $('#dock')?.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.id === 'navTeacher'));
  }

  // ---------------- Administração (staff): somente admin define professores ----------------
  function adminRoleLabel(role) { return role === 'admin' ? 'Administrador (staff)' : role === 'teacher' ? 'Professor(a)' : 'Aluno'; }
  function renderAdmin() {
    const view = $('#adminView'); if (!view) return;
    if (!isAdminAccount()) { ui.view = 'home'; renderHome(); return; }
    ui.view = 'admin';
    const acc = state.auth.account;
    const hasSession = Boolean(API_AVAILABLE && state.online?.token);
    let bodyHtml;
    if (!API_AVAILABLE) bodyHtml = '<p class="rank-offline" id="adminOfflineNote">Painel administrativo online indisponível no modo offline. Abra o app pelo servidor local (<code>node scripts/rank-server.mjs</code>) com a conta staff configurada no servidor.</p>';
    else if (!state.online?.token) bodyHtml = '<p class="rank-offline" id="adminNoSessionNote">Conta staff sem sessão no servidor. Entre novamente com a conta de administrador configurada no servidor (KRATEUS_ADMIN_LOGIN/KRATEUS_ADMIN_PASSWORD).</p>';
    else if (adminLoading) bodyHtml = '<p class="muted" id="adminLoading">Carregando usuários do ranking…</p>';
    else if (adminUsersCache.length) bodyHtml = `<div class="admin-user-list" id="adminUserList">${adminUsersCache.map(u => {
      const role = u.role === 'admin' ? 'admin' : u.role === 'teacher' ? 'teacher' : 'student';
      const chipClass = role === 'teacher' ? 'st-chip-done' : role === 'admin' ? 'st-chip-running' : 'subtle';
      const action = role === 'admin' ? '<span class="chip subtle" title="Papel staff protegido">Staff protegido</span>' : role === 'teacher'
        ? `<button type="button" class="ghost compact" data-admin-action="set-role" data-user-id="${u.id}" data-role="student">Remover professor</button>`
        : `<button type="button" class="primary compact" data-admin-action="set-role" data-user-id="${u.id}" data-role="teacher">Tornar professor</button>`;
      return `<article class="admin-user" data-user-id="${u.id}"><div class="admin-user-who"><b>${esc(u.name)} ${esc(u.surname)}</b><small>${fmtNum(u.xp)} XP · ${fmtNum(u.score)} pts${u.me ? ' · você' : ''}</small></div><span class="chip ${chipClass} admin-role-chip">${adminRoleLabel(role)}</span>${action}</article>`;
    }).join('')}</div>`;
    else bodyHtml = `<p class="muted" id="adminEmpty">Nenhum usuário cadastrado no ranking online ainda.</p>`;
    view.innerHTML = `<section class="card admin-card" aria-label="Painel administrativo">
      <div class="between"><div><em>STAFF · ADMINISTRAÇÃO</em><h1 id="adminTitle">Painel administrativo</h1><small class="mini-muted">${esc(accountPublicLabel(acc))} · papel ${adminRoleLabel(acc.role)}</small></div><span class="chip st-chip-running">ADMIN</span></div>
      <p class="plan-meta">Somente você, como administrador/staff, define quem é professor. Promova ou remova a função de professor dos usuários cadastrados no ranking online (por CPF). O usuário promovido recebe o papel ao entrar novamente no app.</p>
      <div class="admin-actions"><button type="button" class="ghost compact" id="adminRefreshBtn">Atualizar usuários</button><button type="button" class="ghost compact" id="adminHomeBtn">Voltar ao início</button></div>
      ${adminError ? `<p class="form-error" role="alert" id="adminError">${esc(adminError)}</p>` : ''}
      ${bodyHtml}
    </section>`;
    renderHeader(); syncVisible();
    $('#dock')?.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.id === 'navAdmin'));
  }
  async function loadAdminUsers() {
    if (!isAdminAccount()) return;
    adminError = '';
    if (!API_AVAILABLE || !state.online?.token) { adminLoading = false; if (ui.view === 'admin') renderAdmin(); return; }
    adminLoading = true; if (ui.view === 'admin') renderAdmin();
    const res = await apiRequest('/api/admin/users', { token: state.online.token });
    adminLoading = false;
    if (res.ok) { adminUsersCache = Array.isArray(res.users) ? res.users : []; adminError = ''; }
    else {
      adminError = res.status === 401 ? 'Sessão staff expirada. Entre novamente com a conta administrativa.' : (res.error || 'Não foi possível carregar os usuários.');
      if (res.status === 401) { state.online.token = null; save(); }
    }
    if (ui.view === 'admin') renderAdmin();
  }
  async function setAdminUserRole(userId, role) {
    if (!isAdminAccount() || !API_AVAILABLE || !state.online?.token) return;
    const res = await apiRequest('/api/admin/role', { method: 'POST', token: state.online.token, body: { userId: Number(userId), role } });
    if (res.ok) { showToast(role === 'teacher' ? 'Usuário promovido a professor.' : 'Função de professor removida.', 3000); await loadAdminUsers(); }
    else { adminError = res.error || 'Não foi possível alterar o papel.'; renderAdmin(); }
  }
  function openAdminView() {
    if (!isAdminAccount()) return;
    adminError = ''; renderAdmin(); loadAdminUsers(); window.scrollTo?.({ top: 0, behavior: 'smooth' });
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
    return list.find(s => s.status === 'in_progress') || list.find(s => s.status === 'completed') || list.find(s => s.status === 'cancelled') || null;
  }
  function statusFor(date) {
    const active = activeSession();
    const session = sessionOnDate(date);
    if (session && session.status === 'completed') return 'done';
    if (active && active.date === date) return 'running';
    if (session && session.status === 'in_progress') return 'running';
    if (session && session.status === 'cancelled') return date <= today ? 'missed' : 'planned';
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
    box.innerHTML = `<div><b>Treino em andamento</b><span>${esc(fmtDateMedium(s.date))} · ${esc(s.title)} · ${c.done} de ${c.total} séries</span></div><span class="active-banner-actions"><button type="button" class="ghost compact" data-action="cancel-session">Cancelar treino</button><button type="button" class="primary compact" data-action="continue-session">Continuar treino</button></span>`;
  }
  function exercisePreviewHtml(day) {
    if (!day) return '';
    return `<ol class="session-preview">${day.exercises.map(ex => `<li data-ex-id="${esc(ex.id || ex.exerciseId || '')}" tabindex="0"><span><b>${esc(ex.name)}</b><small>${esc(ex.group)}${ex.emphasis ? ' · ênfase em glúteos' : ''} · ${ex.sets}×${ex.repsMin}–${ex.repsMax}</small></span></li>`).join('')}</ol>`;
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
        } else if (session && session.status === 'cancelled') {
          note = 'Treino cancelado e não concluído — registrado como falta nesta data.';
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
      ${action ? `<div class="day-actions">${action}</div>` : ''}
      ${listHtml}
      ${note ? `<p class="day-note">${esc(note)}</p>` : ''}`;
  }
  let exerciseHoverTimer = null, exerciseHoverCurrent = null;
  function hideExercisePreview() {
    clearTimeout(exerciseHoverTimer); exerciseHoverTimer = null; exerciseHoverCurrent = null;
    const p = $('#exerciseHoverPreview'); if (p) p.hidden = true;
    const img = $('#exerciseHoverImg'); if (img) img.removeAttribute('src');
  }
  function showExercisePreview(li) {
    const id = li.dataset.exId; if (!id) return;
    const attrs = engine.getAttrs(id), gif = gifFor(id, state.anatomyModel);
    const p = $('#exerciseHoverPreview'), img = $('#exerciseHoverImg'), label = $('#exerciseHoverName');
    if (!attrs || !gif || !p || !img || !label) return;
    img.src = gif; img.alt = attrs.name; label.textContent = attrs.name;
    p.hidden = false;
    const r = li.getBoundingClientRect(), pw = 202, ph = p.offsetHeight || 230;
    let left = r.right + 10; if (left + pw > window.innerWidth - 8) left = Math.max(8, r.left - pw - 10);
    const top = Math.max(8, Math.min(window.innerHeight - ph - 8, r.top));
    p.style.left = left + 'px'; p.style.top = top + 'px';
  }
  function scheduleExercisePreview(li) {
    const id = li?.dataset.exId; if (!id) { hideExercisePreview(); return; }
    if (exerciseHoverCurrent === id && !$('#exerciseHoverPreview')?.hidden) return;
    clearTimeout(exerciseHoverTimer); exerciseHoverCurrent = null;
    exerciseHoverTimer = setTimeout(() => {
      if (!li.isConnected) return;
      exerciseHoverCurrent = id; showExercisePreview(li);
    }, 1000);
  }
  function renderDayDetails(date) {
    const box = $('#dayDetails'); if (!box) return;
    hideExercisePreview();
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
    renderPublicTeachers();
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
    const home = $('#homeView'), exec = $('#executionView'), teacher = $('#teacherView'), admin = $('#adminView');
    if (!home || !exec) return;
    home.hidden = !ready || ui.view !== 'home'; exec.hidden = !ready || ui.view !== 'execution';
    if (teacher) teacher.hidden = !ready || ui.view !== 'teacher';
    if (admin) admin.hidden = !ready || ui.view !== 'admin';
    const dock = $('#dock'); if (dock) dock.hidden = !ready || !['home', 'teacher', 'admin'].includes(ui.view);
    const navTeacher = $('#navTeacher'); if (navTeacher) navTeacher.hidden = !isTeacherAccount();
    const navAdmin = $('#navAdmin'); if (navAdmin) navAdmin.hidden = !isAdminAccount();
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
  const TRAIL_TOTAL = 20;
  const TRAIL_WEEKS = [
    { id: 'w1', label: 'Semana 1', title: 'Primeiro passo', subtitle: 'Comece e crie o hábito.', goal: 5, reward: 50, nodes: [
      { id: 'w1n1', kind: 'workout', workouts: 1, title: '1º treino' },
      { id: 'w1n2', kind: 'workout', workouts: 3, title: '3 treinos' },
      { id: 'w1c', kind: 'chest', workouts: 5, title: 'Baú da Semana 1' },
    ] },
    { id: 'w2', label: 'Semana 2', title: 'Pegando o ritmo', subtitle: 'A consistência começa a aparecer.', goal: 10, reward: 75, nodes: [
      { id: 'w2n1', kind: 'workout', workouts: 6, title: '6 treinos' },
      { id: 'w2n2', kind: 'workout', workouts: 8, title: '8 treinos' },
      { id: 'w2c', kind: 'chest', workouts: 10, title: 'Baú da Semana 2' },
    ] },
    { id: 'w3', label: 'Semana 3', title: 'Constância', subtitle: 'Treinar já faz parte da rotina.', goal: 15, reward: 100, nodes: [
      { id: 'w3n1', kind: 'workout', workouts: 11, title: '11 treinos' },
      { id: 'w3n2', kind: 'workout', workouts: 13, title: '13 treinos' },
      { id: 'w3c', kind: 'chest', workouts: 15, title: 'Baú da Semana 3' },
    ] },
    { id: 'w4', label: 'Semana 4', title: 'Virada de ciclo', subtitle: 'Feche o primeiro mês com força.', goal: 20, reward: 150, nodes: [
      { id: 'w4n1', kind: 'workout', workouts: 16, title: '16 treinos' },
      { id: 'w4n2', kind: 'workout', workouts: 18, title: '18 treinos' },
      { id: 'w4c', kind: 'chest', workouts: 20, title: 'Baú da Semana 4' },
    ] },
  ];
  function completedWorkoutCount() {
    const completed = state.sessions.filter(s => s.status === 'completed');
    const sessionDates = new Set(completed.map(s => s.date));
    const legacyDates = new Set(Object.keys(state.legacyMarks || {}).filter(d => state.legacyMarks[d]));
    for (const entry of state.legacyLog || []) {
      const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(entry?.d || ''));
      if (m) legacyDates.add(`${m[3]}-${m[2]}-${m[1]}`);
    }
    let count = completed.length;
    for (const d of legacyDates) if (!sessionDates.has(d)) count++;
    return count;
  }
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
  function trailState() {
    const total = completedWorkoutCount();
    const progress = Math.min(total, TRAIL_TOTAL);
    let firstPending = null;
    const weeks = TRAIL_WEEKS.map(raw => {
      const claimed = Boolean(state.chests && state.chests[raw.id]);
      const nodes = raw.nodes.map(node => {
        const reached = progress >= node.workouts;
        let status;
        if (node.kind === 'chest') status = reached ? (claimed ? 'claimed' : 'claimable') : 'pending';
        else status = reached ? 'done' : 'pending';
        if (status === 'pending') { if (!firstPending) { firstPending = node.id; status = 'current'; } else status = 'locked'; }
        return { ...node, status };
      });
      return { ...raw, nodes, complete: progress >= raw.goal, weekProgress: Math.max(0, Math.min(progress, raw.goal) - (raw.goal - 5)) };
    });
    const nextWeek = weeks.find(w => !w.complete) || null;
    const currentWeek = nextWeek || weeks[weeks.length - 1];
    const claimable = [];
    for (const w of weeks) for (const n of w.nodes) if (n.status === 'claimable') claimable.push({ week: w, node: n });
    let nextText;
    if (claimable.length) { const c = claimable[0]; nextText = `Baú da ${c.week.label} liberado: resgate +${c.week.reward} XP!`; }
    else if (nextWeek) { const rem = nextWeek.goal - progress; nextText = `Faltam ${rem} treino${rem === 1 ? '' : 's'} para o Baú da ${nextWeek.label}`; }
    else nextText = 'Estrada completa! Continue somando XP e mantendo a ofensiva.';
    return { total, progress, weeks, nextWeek, currentWeek, claimable, nextText };
  }
  function trailNodeHtml(node, week, trail) {
    const isChest = node.kind === 'chest';
    const dot = isChest ? '🎁' : node.status === 'done' ? '✓' : node.status === 'current' ? '★' : '🔒';
    const left = node.workouts - trail.progress;
    const leftText = `${left} treino${left === 1 ? '' : 's'}`;
    let sub;
    if (isChest) {
      if (node.status === 'claimed') sub = `<small class="trail-claimed">Resgatado · +${week.reward} XP</small>`;
      else if (node.status === 'claimable') sub = `<small class="trail-reward">+${week.reward} XP liberado</small><button type="button" class="primary trail-claim" data-claim-chest="${week.id}">Resgatar +${week.reward} XP</button>`;
      else if (node.status === 'current') sub = `<small>Faltam ${leftText} · +${week.reward} XP</small>`;
      else sub = `<small>+${week.reward} XP ao concluir</small>`;
    } else if (node.status === 'done') sub = '<small>Concluído</small>';
    else if (node.status === 'current') sub = `<small>Faltam ${leftText}</small>`;
    else sub = '<small>Bloqueado</small>';
    return `<li class="trail-node is-${node.status}${isChest ? ' is-chest' : ''}" data-node="${node.id}"${node.status === 'current' ? ' aria-current="step"' : ''}><span class="trail-dot" aria-hidden="true">${dot}</span><div class="trail-card"><b>${esc(node.title)}</b>${sub}</div></li>`;
  }
  function trailWeekHtml(week, trail) {
    const classes = `trail-week${week.complete ? ' is-done' : ''}${week === trail.nextWeek ? ' is-current' : ''}`;
    const nodes = week.nodes.map(n => trailNodeHtml(n, week, trail)).join('');
    return `<section class="${classes}" data-week="${week.id}" aria-label="${esc(week.label)} — ${esc(week.title)}"><div class="trail-week-head"><span class="trail-week-tag">${esc(week.label)}</span><div><b>${esc(week.title)}</b><small>${esc(week.subtitle)}</small></div><span class="trail-week-count" aria-label="${week.weekProgress} de 5 treinos nesta semana">${week.weekProgress}/5</span></div><ol class="trail-path">${nodes}</ol></section>`;
  }
  function trailHtml(trail) {
    const weeks = trail.weeks.map(w => trailWeekHtml(w, trail)).join('');
    return `<section class="trail" id="trail" aria-label="Estrada de Conquistas">
      <div class="trail-head"><div><em>ESTRADA DE CONQUISTAS</em><h4 id="trailTitle">${esc(trail.currentWeek.label)} de ${TRAIL_WEEKS.length} · ${esc(trail.currentWeek.title)}</h4></div><span class="chip subtle" id="trailProgressChip">${trail.progress} de ${TRAIL_TOTAL} treinos</span></div>
      <p class="trail-next" id="trailNext">${esc(trail.nextText)}</p>
      <progress class="trail-bar" id="trailProgress" max="${TRAIL_TOTAL}" value="${trail.progress}" aria-label="Progresso na Estrada de Conquistas"></progress>
      <div class="trail-weeks">${weeks}</div>
      <p class="trail-legend">A estrada avança a cada treino concluído. Os dias de descanso não quebram a ofensiva.</p>
    </section>`;
  }
  function claimChest(weekId) {
    const trail = trailState(); const week = trail.weeks.find(w => w.id === weekId); if (!week) return;
    const chest = week.nodes.find(n => n.kind === 'chest'); if (!chest || chest.status !== 'claimable') return;
    state.chests = state.chests && typeof state.chests === 'object' ? state.chests : {};
    if (state.chests[week.id]) return;
    state.chests[week.id] = new Date().toISOString();
    awardXp(week.reward, 'chest:' + week.id);
    save();
    showToast(`🎁 Baú da ${week.label} resgatado: +${week.reward} XP!`, 3200);
    renderHeader();
    renderProgress();
    if (API_AVAILABLE && state.online?.token) { (async () => { const r = await syncOnlineProfile(); if (r.ok) await refreshRanking(); })(); }
  }
  function renderHeader() {
    const xp = $('#xpText');
    const isTeacher = isTeacherAccount(), td = isTeacher ? ensureTeacherData() : null;
    if (xp) xp.textContent = isTeacher ? `PROFESSOR · ${fmtNum(td.xp)} XP` : `${fmtNum(state.xp)} XP`;
    const chip = $('#xpChip');
    const streak = state.programStart ? computeStreak() : 0;
    const streakEl = $('#streakText');
    if (streakEl) { streakEl.hidden = isTeacher || streak <= 0; streakEl.textContent = streak > 0 ? `🔥 ${streak}` : ''; }
    if (chip) {
      chip.classList.toggle('has-streak', !isTeacher && streak > 0);
      chip.setAttribute('aria-label', isTeacher ? `Professor: ${fmtNum(td.xp)} XP de professor · ${td.classes} aula(s) montada(s)` : `Progresso e gamificação: ${fmtNum(state.xp)} XP${streak > 0 ? ` · ofensiva de ${streak} treino${streak === 1 ? '' : 's'} seguido${streak === 1 ? '' : 's'}` : ''}`);
    }
  }
  function renderProgress() {
    const box = $('#progressContent'); if (!box) return;
    if (isTeacherAccount()) {
      const acc = state.auth.account, td = ensureTeacherData(), name = teacherDisplayName(acc), title = teacherTitleFor(td.xp), badges = teacherBadgesFor(td);
      box.innerHTML = `<div class="teacher-rank-banner"><span class="chip st-chip-done">PROFESSOR</span><h3>${esc(name)} · ${esc(title)}</h3><p class="plan-meta">${fmtNum(td.xp)} XP de professor · ${td.classes} aula(s) montada(s) · ${td.students.length} aluno(s) · ${esc(accountPublicLabel(acc))}</p></div>
        <h4>Emblemas do professor</h4><div class="teacher-badges">${badges.map(b => `<span class="teacher-badge${b.ok ? ' unlocked' : ''}">${b.ok ? '✓' : '○'} ${esc(b.label)}</span>`).join('')}</div>
        <p class="muted">No ranking do sistema este perfil aparece com o título <b>Professor</b>. Cada treino montado para um aluno vale +20 XP de professor; os títulos evoluem com o XP acumulado.</p>`;
      return;
    }
    const level = Math.floor(state.xp / 100) + 1, into = state.xp % 100;
    const streak = computeStreak();
    const trail = trailState();
    const streakLine = streak > 0
      ? `🔥 Ofensiva: ${streak} treino${streak === 1 ? '' : 's'} seguido${streak === 1 ? '' : 's'} · dias de descanso não quebram`
      : '🔥 Ofensiva: 0 · conclua um treino para começar';
    const mascot = MASCOTS?.[state.anatomyModel] || MASCOTS?.male || '';
    const completed = state.sessions.filter(s => s.status === 'completed').sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));
    const loads = Object.entries(state.lastLoads).filter(([, v]) => Number.isFinite(v)).map(([id, v]) => ({ name: engine.getAttrs(id)?.name || id, kg: v })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    const historyHtml = completed.length ? completed.slice(0, 8).map(s => {
      const v = sessionVolume(s); const c = countSets(s);
      return `<li><b>${esc(fmtDateShort(s.date))} · ${esc(s.title)}</b><small>${c.done} séries${v.kg > 0 ? ` · volume ${fmtKg(Math.round(v.kg))} kg` : ''} · ${esc(EngineNS.TEMPLATES[s.template]?.label || s.template)}</small></li>`;
    }).join('') : '<li class="muted">Nenhum treino concluído neste dispositivo ainda.</li>';
    const legacyHtml = state.legacyLog.length ? `<p class="muted">Registros anteriores preservados: ${state.legacyLog.length} série(s) de cargas/repetições das versões v15–v20.</p>` : '';
    const loadsHtml = loads.length ? `<div class="chip-row">${loads.slice(0, 12).map(x => `<span class="chip subtle">${esc(x.name)} · ${fmtKg(x.kg)} kg</span>`).join('')}</div>` : '<p class="muted">Ainda sem cargas registradas. A carga é opcional em exercícios com peso corporal.</p>';
    box.innerHTML = `<div class="gamify-head"><img id="progressMascot" class="gamify-mascot" src="${mascot}" alt="Mascote KRATEUS FIT ${state.anatomyModel === 'female' ? 'feminino' : 'masculino'}"><div><h3>Nível ${level} · ${fmtNum(state.xp)} XP</h3><progress max="100" value="${into}" aria-label="Progresso para o próximo nível"></progress><small>${100 - into} XP para o nível ${level + 1}</small><small class="streak-line">${streakLine}</small></div></div>
      <p class="muted">Mascotes aparecem somente nesta área de gamificação. O modelo anatômico acompanha o perfil do seu cadastro e não muda sua ficha de treino.</p>
      ${trailHtml(trail)}
      <h4>Histórico de treinos</h4><ul class="history-list">${historyHtml}</ul>${legacyHtml}
      <h4>Últimas cargas registradas</h4>${loadsHtml}
      <section class="history-clear" aria-label="Apagar histórico">
        <h4>Apagar histórico</h4>
        <p class="muted">Remove treinos, cargas, repetições, XP e baús resgatados deste dispositivo. Conta, IMC e ajustes do plano continuam.</p>
        <button type="button" id="clearHistoryBtn" class="ghost compact">Apagar histórico</button>
        <div id="clearHistoryConfirm" hidden>
          <p><b>Tem certeza?</b> Essa ação não pode ser desfeita.</p>
          <div class="row"><button type="button" id="clearHistoryCancelBtn" class="ghost compact">Cancelar</button><button type="button" id="clearHistoryConfirmBtn" class="ghost compact danger">Sim, apagar histórico</button></div>
        </div>
      </section>`;
  }
  function openProgress() { renderProgress(); $('#progressDialog').showModal(); }
  function fmtNum(v) { return Number(v || 0).toLocaleString('pt-BR'); }
  function renderProfile() {
    const box = $('#profileContent'); if (!box) return;
    const who = profileIdentity();
    const acc = state.auth?.account || {};
    const equipped = TitlesNS.titleById(TitlesNS.normalizeEquipped(state.equippedTitle, state.xp));
    const unlocked = TitlesNS.unlockedTitles(state.xp);
    const next = TitlesNS.nextTitle(state.xp);
    const streak = computeStreak();
    const initials = who.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || 'K';
    const online = { ...freshOnline(), ...(state.online || {}) };
    const onlineActive = Boolean(online.token);
    const accountHint = acc.loginType === 'cpf' ? 'Conta local protegida' : (acc.login ? `Conta: ${acc.login}` : 'Conta local');
    let onlineHtml;
    if (!API_AVAILABLE) {
      onlineHtml = `<p class="rank-offline" id="rankOfflineNote">Ranking online indisponível neste modo offline. Para entrar no ranking, abra o app pelo servidor local (<code>node scripts/rank-server.mjs</code>) e acesse <code>http://127.0.0.1:8770/</code>. Seus títulos, XP e ofensiva continuam salvos neste dispositivo.</p>`;
    } else if (onlineActive) {
      onlineHtml = `<div class="rank-me"><span class="chip st-chip-planned" id="rankPosition">#${Number.isFinite(online.rank) ? online.rank : '—'} no ranking</span><span class="chip subtle" id="rankScoreChip">${fmtNum(online.score || 0)} pts</span></div>
        <p class="plan-help">Seu CPF não aparece no ranking; só nome, sobrenome e título equipado. A cada dia sem treino, o ranking desconta pontos.</p>
        ${online.lastError ? `<p class="form-error" role="alert">${esc(online.lastError)}</p>` : ''}
        <div class="rank-actions"><button type="button" id="refreshRankBtn" class="ghost compact">Atualizar ranking</button></div>`;
    } else {
      onlineHtml = `<p class="plan-help">Você ainda não está no ranking online. Ative com nome, sobrenome e CPF (validado e guardado apenas como hash, sem aparecer no perfil nem no ranking).</p>
        <div class="rank-activate" id="rankActivateForm">
          <label>Nome<input id="rankName" type="text" maxlength="40" value="${esc(cleanName(acc.name))}" placeholder="Seu nome"></label>
          <label>Sobrenome<input id="rankSurname" type="text" maxlength="40" value="${esc(cleanName(acc.surname))}" placeholder="Seu sobrenome"></label>
          <label class="full">CPF (usado só para ativar)<input id="rankCpf" type="text" inputmode="numeric" value="" autocomplete="off" placeholder="000.000.000-00"></label>
          <label class="full">Senha da conta<input id="rankPass" type="password" autocomplete="current-password" placeholder="Sua senha"></label>
        </div>
        <p id="rankActivateMsg" class="form-error" role="alert"></p>
        <div class="rank-actions"><button type="button" id="activateRankBtn" class="primary compact">Ativar ranking</button><button type="button" id="refreshRankBtn" class="ghost compact">Ver ranking</button></div>`;
    }
    const rows = Array.isArray(state.ranking) ? state.ranking : [];
    const rankingHtml = rows.length
      ? `<ol class="rank-list" id="rankList">${rows.slice(0, 25).map(row => `<li class="${row.me ? 'is-me' : ''}"><span class="rank-pos">${Number(row.rank) || 0}</span><span class="rank-who"><b>${esc(row.name || '')} ${esc(row.surname || '')}</b>${row.titleLabel ? `<small class="title-chip tier-${esc(row.titleTier || 'bronze')}">${esc(row.titleLabel)}</small>` : '<small class="muted">Sem título equipado</small>'}</span><b class="rank-score">${fmtNum(row.score)} pts</b></li>`).join('')}</ol>`
      : API_AVAILABLE ? `<p class="muted" id="rankListEmpty">${esc(online.rankingError || 'Atualize o ranking para ver a classificação.')}</p>` : '';
    const rankingNote = online.rankingError && rows.length ? `<p class="form-error" role="status">${esc(online.rankingError)}</p>` : '';
    const nextHtml = next
      ? `<p class="profile-next" id="profileNextTitle">Próximo título: <b>${esc(next.name)}</b> <span class="title-chip tier-${next.tier}">${esc(TitlesNS.TIERS[next.tier].label)}</span> · faltam <b>${fmtNum(next.xpMin - state.xp)} XP</b></p>`
      : '<p class="profile-next" id="profileNextTitle">Todos os 100 títulos desbloqueados. Lenda absoluta!</p>';
    const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const titleFilter = ['all', 'unlocked', 'locked'].includes(ui.titleFilter) ? ui.titleFilter : 'all';
    const titleQuery = String(ui.titleQuery || '').trim();
    const visibleTitles = TitlesNS.TITLES.filter(t => {
      const isUnlocked = state.xp >= t.xpMin;
      if (titleFilter === 'unlocked' && !isUnlocked) return false;
      if (titleFilter === 'locked' && isUnlocked) return false;
      if (!titleQuery) return true;
      return fold(`${t.name} ${t.tier} ${TitlesNS.TIERS[t.tier].label}`).includes(fold(titleQuery));
    });
    const titlesHtml = visibleTitles.length ? visibleTitles.map(t => {
      const isUnlocked = state.xp >= t.xpMin; const isEquipped = Boolean(equipped && equipped.id === t.id);
      const action = isEquipped ? '<button type="button" class="ghost compact title-action" disabled>Em uso</button>' : isUnlocked ? `<button type="button" class="ghost compact title-action" data-equip-title="${t.id}">Equipar</button>` : '';
      return `<li class="title-card tier-${t.tier} ${isUnlocked ? 'unlocked' : 'locked'}${isEquipped ? ' equipped' : ''}" data-title="${t.id}"><span class="title-tier">${esc(TitlesNS.TIERS[t.tier].label)}</span><b>${esc(t.name)}</b><small>${isUnlocked ? (isEquipped ? 'Em uso no perfil e no ranking' : 'Desbloqueado') : `Faltam ${fmtNum(t.xpMin - state.xp)} XP`}</small>${action}</li>`;
    }).join('') : '<li class="title-empty">Nenhum título encontrado com esse filtro.</li>';
    const titleToolsHtml = `<div class="title-tools"><input id="titleSearch" type="search" maxlength="60" autocomplete="off" placeholder="Buscar título…" aria-label="Buscar título" value="${esc(ui.titleQuery || '')}"><div class="title-filters" role="group" aria-label="Filtrar títulos">${[['all', `Todos (${TitlesNS.TITLES.length})`], ['unlocked', `Desbloqueados (${unlocked.length})`], ['locked', `Bloqueados (${TitlesNS.TITLES.length - unlocked.length})`]].map(([key, label]) => `<button type="button" class="title-filter${titleFilter === key ? ' active' : ''}" data-title-filter="${key}" aria-pressed="${titleFilter === key}">${label}</button>`).join('')}</div><small id="titleShown" class="mini-muted">Mostrando ${visibleTitles.length} de ${TitlesNS.TITLES.length}</small></div>`;
    box.innerHTML = `<div class="profile-hero"><span class="profile-avatar" aria-hidden="true">${esc(initials)}</span><div><h3 id="profileName">${esc(who.full)}</h3><p class="profile-title">${equipped ? `<span class="title-chip tier-${equipped.tier}" id="equippedTitleChip">${esc(equipped.name)}</span>` : '<span class="muted" id="equippedTitleNone">Sem título equipado</span>'}</p><small>${esc(accountHint)}</small></div></div>
      <div class="profile-stats"><div><b>${fmtNum(state.xp)}</b><small>XP total</small></div><div><b>${streak}</b><small>ofensiva</small></div><div><b>${unlocked.length}/100</b><small>títulos</small></div><div><b>${onlineActive && Number.isFinite(online.rank) ? '#' + online.rank : '—'}</b><small>ranking online</small></div></div>
      <section class="profile-section" aria-label="Ranking da academia"><h4>Ranking da academia</h4>${onlineHtml}${rankingNote}${rankingHtml}</section>
      <section class="profile-section" aria-label="Títulos do perfil"><h4>Títulos do perfil <span class="chip subtle" id="titleCount">${unlocked.length} de 100</span></h4>${nextHtml}<div class="title-progress"><progress max="${TitlesNS.TITLES.length}" value="${unlocked.length}" aria-label="Títulos desbloqueados"></progress><small class="muted">${unlocked.length}/100 desbloqueados</small></div><p class="plan-help">Os títulos desbloqueiam pelo XP acumulado e não gastam seu XP. Toque em “Equipar” para exibir no perfil e no ranking.</p>${titleToolsHtml}<ul class="title-list" id="titleList">${titlesHtml}</ul></section>`;
  }
  function openProfile() {
    ui.titleFilter = 'all'; ui.titleQuery = '';
    renderProfile(); const dlg = $('#profileDialog'); if (dlg && !dlg.open) dlg.showModal();
    if (API_AVAILABLE) {
      (async () => { if (state.online?.token) await syncOnlineProfile(); await refreshRanking(); })();
    }
  }
  function equipTitle(titleId) {
    const t = TitlesNS.titleById(titleId); if (!t || state.xp < t.xpMin) return;
    state.equippedTitle = t.id; save(); renderProfile();
    showToast(`Título equipado: ${t.name}`, 2800);
    if (API_AVAILABLE && state.online?.token) { (async () => { const r = await syncOnlineProfile(); if (r.ok) await refreshRanking(); })(); }
  }
  async function activateFromProfile() {
    const msg = $('#rankActivateMsg'); if (msg) msg.textContent = '';
    const name = cleanName($('#rankName')?.value), surname = cleanName($('#rankSurname')?.value);
    const pass = $('#rankPass')?.value || '';
    if (!validNamePart(name)) { if (msg) msg.textContent = 'Informe seu nome (de 2 a 40 letras).'; return; }
    if (!validNamePart(surname)) { if (msg) msg.textContent = 'Informe seu sobrenome (de 2 a 40 letras).'; return; }
    const id = normalizeLogin($('#rankCpf')?.value);
    if (id.error || id.type !== 'cpf') { if (msg) msg.textContent = id.error && /CPF/.test(id.error) ? id.error : 'Informe um CPF válido com 11 dígitos.'; return; }
    if (!pass) { if (msg) msg.textContent = 'Informe sua senha.'; return; }
    const btn = $('#activateRankBtn'); setBusy(btn, 'Ativando…');
    const res = await activateRankingAccount(id.login, pass, name, surname);
    clearBusy(btn);
    if (!res.ok) { if (msg) msg.textContent = res.error || 'Não foi possível ativar o ranking.'; return; }
    if (state.auth?.account) { state.auth.account.name = name; state.auth.account.surname = surname; }
    save();
    const sync = await syncOnlineProfile(); await refreshRanking();
    if ($('#profileDialog')?.open) renderProfile();
    showToast(sync.ok ? 'Perfil ativado no ranking.' : 'Ranking ativado, mas a sincronização falhou. Toque em Atualizar ranking.', 3600);
  }
  function clearTrainingHistory() {
    state.sessions = []; state.cycles = []; state.programStart = null; state.nextCycleSettings = null; state.activeSessionId = null;
    state.xp = 0; state.pendingXpEvents = []; state.pendingServerReset = Boolean(API_AVAILABLE && state.online?.token); state.lastLoads = {}; state.lastReps = {}; state.clearedHistory = {}; state.chests = {}; state.equippedTitle = null; state.legacyLog = []; state.legacyMarks = {}; state.restChoices = {};
    if (state.online) state.online = { ...freshOnline(), token: state.online.token || null };
    save();
    ui.view = 'home'; ui.completedSessionId = null; ui.editingSet = null; ui.currentExIndex = 0; ui.selectedDate = todayStr(); ui.month = monthKeyOf(todayStr());
    $('#progressDialog').close();
    render();
    showToast('Histórico de treinos apagado.');
    // XP zerado também zera ranking/título no servidor e bloqueia os títulos de novo; se falhar, a flag pendingServerReset mantém o reset para a próxima sincronização.
    if (API_AVAILABLE && state.online?.token) { (async () => { const r = await syncOnlineProfile({ reset: true }); if (r.ok) await refreshRanking(); else if (API_AVAILABLE) showToast('Histórico apagado aqui. O ranking online será zerado quando o servidor voltar.', 3600); })(); }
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
  function cancelActiveSession() {
    const s = activeSession(); if (!s) return;
    s.status = 'cancelled'; s.cancelledAt = new Date().toISOString(); s.currentExerciseIndex = ui.currentExIndex;
    state.activeSessionId = null; stopRestTimer();
    const rest = $('#restDialog'); if (rest?.open) rest.close();
    ui.view = 'home'; ui.completedSessionId = null; ui.editingSet = null; ui.currentExIndex = 0;
    save(); render();
    showToast('Treino cancelado e marcado como falta/incompleto.');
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
      session.xpAwardedSets = (session.xpAwardedSets || 0) + 1; awardXp(10, 'set:' + session.id + ':' + exerciseIdx + ':' + si);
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
        if (!session.xpBonusAwarded) { session.xpBonusAwarded = true; awardXp(20, 'bonus:' + session.id); }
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
  const DEFAULT_REPS_QUICK = [8, 10, 12, 15];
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
    if (lastLoad != null) entries.push({ value: lastLoad, label: `Última · ${fmtKg(lastLoad)} kg`, primary: true });
    for (const v of LOAD_PRESETS) if (lastLoad == null || Math.abs(v - lastLoad) > 1e-9) entries.push({ value: v, label: `${v} kg`, primary: v <= 20 });
    const chip = e => `<button type="button" class="load-chip" data-load-value="${e.value}" aria-pressed="false">${esc(e.label)}</button>`;
    const primary = entries.filter(e => e.primary), more = entries.filter(e => !e.primary);
    $('#loadChips').innerHTML = primary.map(chip).join('') + (more.length ? `<details class="load-more"><summary>Mais cargas</summary><div class="load-more-list">${more.map(chip).join('')}</div></details>` : '');
    syncLoadChips();
  }
  function repUsageOrder() {
    const counts = new Map(DEFAULT_REPS_QUICK.map(n => [n, 0]));
    for (const s of Array.isArray(state.sessions) ? state.sessions : []) for (const ex of s.exercises || []) for (const r of ex.setRecords || []) {
      const n = Number(r.reps); if (Number.isInteger(n) && n >= 1 && n <= 999) counts.set(n, (counts.get(n) || 0) + 1);
    }
    for (const v of Object.values(state.lastReps || {})) { const n = Number(v); if (Number.isInteger(n) && n >= 1 && n <= 999) counts.set(n, (counts.get(n) || 0) + 0.25); }
    const order = new Map(DEFAULT_REPS_QUICK.map((n, i) => [n, i]));
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || (order.has(a[0]) ? order.get(a[0]) : 99) - (order.has(b[0]) ? order.get(b[0]) : 99) || a[0] - b[0]).slice(0, 4).map(([n]) => n);
  }
  function renderRepFullGrid(chosen) {
    const grid = $('#repFullGrid'); if (!grid) return;
    const valid = Number.isInteger(Number(chosen)) && Number(chosen) >= 1 && Number(chosen) <= 30 ? Number(chosen) : null;
    grid.innerHTML = Array.from({ length: 30 }, (_, i) => {
      const n = i + 1, on = valid === n;
      return `<button type="button" class="rep-btn${on ? ' active' : ''}" data-reps="${n}" aria-pressed="${on ? 'true' : 'false'}">${n}</button>`;
    }).join('');
  }
  function renderRepsGrid(selected) {
    const chosen = Number(selected); const valid = Number.isInteger(chosen) && chosen >= 1 && chosen <= 999 ? chosen : null;
    const most = repUsageOrder();
    const quick = n => `<button type="button" class="rep-btn rep-quick${valid === n ? ' active' : ''}" data-reps="${n}" aria-pressed="${valid === n ? 'true' : 'false'}">${n}</button>`;
    $('#repsGrid').innerHTML = `<div class="rep-block"><div class="rep-block-head"><b>Mais usados</b><small>de acordo com o seu uso</small></div><div class="rep-quick-row" role="group" aria-label="Repetições mais usadas">${most.map(quick).join('')}</div></div><div class="rep-block"><div class="rep-block-head"><b>Personalizado</b><small>ajuste com − ou +</small></div><div class="rep-stepper"><button type="button" class="rep-step" data-rep-step="-1" aria-label="Diminuir uma repetição">−</button><output id="repCustomValue" class="rep-custom-value" aria-live="polite">${valid != null ? valid : '—'}</output><button type="button" class="rep-step" data-rep-step="1" aria-label="Aumentar uma repetição">+</button><button type="button" class="rep-toggle" id="toggleRepGrid" aria-expanded="false" aria-controls="repFullGrid">Grade 1–30</button></div></div><div id="repFullGrid" class="rep-full-grid" hidden></div>`;
  }
  function selectRepsValue(n) {
    $('#reps').value = n == null || n === '' ? '' : String(n);
    const chosen = Number($('#reps').value); const valid = Number.isInteger(chosen) && chosen >= 1 ? chosen : null;
    $$('#repsGrid .rep-btn').forEach(btn => {
      const on = valid != null && Number(btn.dataset.reps) === valid;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const out = $('#repCustomValue'); if (out) out.textContent = valid != null ? String(valid) : '—';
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
      const unlockedChest = trailState().claimable[0];
      const trailHook = unlockedChest ? `<p class="done-trail-hook">🎁 Baú da ${esc(unlockedChest.week.label)} liberado: resgate +${unlockedChest.week.reward} XP em “Ver progresso”.</p>` : '';
      doneBox.innerHTML = `<em>TREINO CONCLUÍDO</em><h2>${esc(session.title)}</h2><p>${esc(fmtDateLong(session.date))} · ${esc(session.groups.join(' · '))}</p><div class="done-stats"><div><b>${c.done}</b><small>séries registradas</small></div><div><b>${session.exercises.length}</b><small>exercícios</small></div><div><b>${stats.kg > 0 ? fmtKg(Math.round(stats.kg)) + ' kg' : '—'}</b><small>volume em cargas</small></div><div><b>+${xpEarned} XP</b><small>nesta sessão</small></div></div>${trailHook}<p class="muted">O calendário foi atualizado automaticamente. Seu histórico de cargas e repetições está preservado.</p><div class="done-actions"><button type="button" class="primary" id="doneBack">Voltar ao calendário</button><button type="button" class="ghost" id="doneProgress">Ver progresso</button></div>`;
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
    $('#execRir').textContent = `Descanso ${ex.restSeconds}s`;
    $('#exStep').textContent = `EXERCÍCIO ${idx + 1} DE ${session.exercises.length}`;
    $('#exTag').textContent = `${ex.group} · ${ex.emphasis ? 'ênfase em glúteos' : ex.role}`;
    $('#nameEx').textContent = ex.name;
    $('#muscle').textContent = attrs?.primary?.length ? `Em foco · ${attrs.primary.join(', ')}` : 'Grupo muscular não informado';
    $('#assist').textContent = attrs?.secondary?.length ? `Também trabalham · ${attrs.secondary.join(', ')}` : 'Sem músculos secundários destacados no catálogo.';
    $('#exPrescription').textContent = `${ex.sets} séries · ${ex.repsMin}–${ex.repsMax} repetições · RIR ${ex.rir}`;
    const swapBtn = $('#swapExerciseBtn'); if (swapBtn) swapBtn.hidden = ex.setRecords.some(r => r.done);
    // Demo + anatomia
    const demo = demoBoxHtml(ex, attrs); $('#demoBox').innerHTML = demo.html; $('#demoNote').textContent = demo.note;
    syncAnatomyForCurrent();
    // Instruções
    const how = $('#how');
    if (attrs?.instructions?.length) how.innerHTML = `<ol>${attrs.instructions.map(p => `<li>${esc(p)}</li>`).join('')}</ol>${attrs.flags?.length ? `<small>Alertas: ${esc(attrs.flags.join('; '))}.</small>` : ''}`;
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
    window.scrollTo?.(0, 0);
    renderHeader();
  }
  function render() {
    const auth = state.auth || {};
    if (!auth.signedIn) { renderAuth(); syncVisible(); return; }
    if (!auth.onboarded) { renderOnboarding(); syncVisible(); return; }
    if (ui.view === 'teacher' && isTeacherAccount()) renderTeacher();
    else if (ui.view === 'admin' && isAdminAccount()) renderAdmin();
    else if (ui.view === 'home') renderHome();
    else if (ui.view === 'execution') renderExecution();
    else { ui.view = 'home'; renderHome(); }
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
      if (API_AVAILABLE && state.online?.token) { (async () => { const r = await syncOnlineProfile(); if (r.ok) await refreshRanking(); })(); }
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
      const stepBtn = e.target.closest('[data-rep-step]'); if (stepBtn) {
        const cur = Number($('#reps').value) || 0;
        selectRepsValue(Math.max(1, Math.min(999, cur + Number(stepBtn.dataset.repStep)))); tapFeedback(); return;
      }
      const toggle = e.target.closest('#toggleRepGrid'); if (toggle) {
        const grid = $('#repFullGrid'); if (!grid) return;
        if (grid.hidden) { renderRepFullGrid(Number($('#reps').value) || null); grid.hidden = false; toggle.setAttribute('aria-expanded', 'true'); toggle.textContent = 'Fechar grade'; }
        else { grid.innerHTML = ''; grid.hidden = true; toggle.setAttribute('aria-expanded', 'false'); toggle.textContent = 'Grade 1–30'; }
        return;
      }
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
      <p class="muted">Os registros podem ser corrigidos enquanto a sessão está em andamento.</p>`;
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
    $('#showSignupBtn').onclick = () => { if (state.auth.account) return; ui.authMode = 'signup'; renderAuth(); syncVisible(); $('#signupName')?.focus(); };
    $('#showLoginBtn').onclick = () => { ui.authMode = 'login'; renderAuth(); syncVisible(); $('#loginId')?.focus(); };
    const heroStart = $('#heroStartBtn');
    if (heroStart) heroStart.onclick = () => {
      const hasAccount = Boolean(state.auth.account);
      if (!hasAccount && ui.authMode !== 'signup') { ui.authMode = 'signup'; renderAuth(); syncVisible(); }
      const target = hasAccount ? $('#loginId') : $('#signupName');
      $('.gate-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target?.focus({ preventScroll: true });
    };
    for (const btn of $$('.toggle-pass')) btn.onclick = () => togglePassword(btn);
    $('#onboardingForm').addEventListener('submit', handleOnboarding);
    $('#onboardingForm').addEventListener('change', e => { if (e.target.name === 'onboardGender') syncOnboardingGoalVisibility(); });
    $('#xpChip').onclick = openProgress;
    $('#openProgress')?.addEventListener('click', openProgress);
    $('#progressClose').onclick = () => $('#progressDialog').close();
    $('#openProfile').onclick = openProfile;
    $('#profileClose').onclick = () => $('#profileDialog').close();
    $('#authTeachers').addEventListener('click', e => { const b = e.target.closest('[data-teacher-id]'); if (b) openTeacherProfile(b.dataset.teacherId); });
    $('#homeTeachers').addEventListener('click', e => { const b = e.target.closest('[data-teacher-id]'); if (b) openTeacherProfile(b.dataset.teacherId); });
    $('#teacherProfileClose').onclick = () => $('#teacherProfileDialog').close();
    $('#teacherStudentClose').onclick = () => $('#teacherStudentDialog').close();
    $('#teacherView').addEventListener('click', e => {
      const b = e.target.closest('[data-action]'); if (!b) return;
      if (b.dataset.action === 'build-student') openStudentBuilder(b.dataset.id);
      else if (b.dataset.action === 'preview-student') openStudentPreview(b.dataset.id);
    });
    $('#navTeacher').onclick = () => { if (!isTeacherAccount()) return; ui.view = 'teacher'; renderTeacher(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    $('#navAdmin').onclick = openAdminView;
    $('#adminView').addEventListener('click', async e => {
      const btn = e.target.closest('button'); if (!btn) return;
      if (btn.id === 'adminRefreshBtn') await loadAdminUsers();
      else if (btn.id === 'adminHomeBtn') { ui.view = 'home'; renderHome(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      else if (btn.dataset.adminAction === 'set-role') await setAdminUserRole(btn.dataset.userId, btn.dataset.role);
    });
    $('#profileContent').addEventListener('click', async e => {
      const filterBtn = e.target.closest('[data-title-filter]');
      if (filterBtn) { ui.titleFilter = filterBtn.dataset.titleFilter; renderProfile(); return; }
      const equipBtn = e.target.closest('[data-equip-title]');
      if (equipBtn) { equipTitle(equipBtn.dataset.equipTitle); return; }
      const btn = e.target.closest('button'); if (!btn) return;
      if (btn.id === 'refreshRankBtn') {
        const label = btn.textContent; btn.disabled = true; btn.textContent = 'Atualizando…'; btn.setAttribute('aria-busy', 'true');
        try { if (state.online?.token) await syncOnlineProfile(); await refreshRanking(); }
        finally { btn.disabled = false; btn.textContent = label; btn.removeAttribute('aria-busy'); }
      }
      else if (btn.id === 'activateRankBtn') { await activateFromProfile(); }
    });
    $('#profileContent').addEventListener('input', e => {
      if (e.target?.id !== 'titleSearch') return;
      const pos = typeof e.target.selectionStart === 'number' ? e.target.selectionStart : e.target.value.length;
      ui.titleQuery = e.target.value;
      renderProfile();
      const input = $('#titleSearch'); if (input) { input.focus(); try { input.setSelectionRange(pos, pos); } catch { /* tipo de input sem seleção */ } }
    });
    $('#progressContent').addEventListener('click', e => {
      const btn = e.target.closest('button'); if (!btn) return;
      if (btn.dataset.claimChest) claimChest(btn.dataset.claimChest);
      else if (btn.id === 'clearHistoryBtn') { $('#clearHistoryConfirm').hidden = false; btn.hidden = true; }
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
      else if (act === 'cancel-session') { const dlg = $('#cancelSessionDialog'); if (dlg) dlg.showModal(); }
      else if (act === 'start-session') startOrContinueSession(btn.dataset.date || ui.selectedDate);
      else if (act === 'choose-rest-workout') chooseRestWorkout(btn.dataset.date || ui.selectedDate, Number(btn.dataset.weekday));
      else if (act === 'clear-rest-choice') clearRestChoice(btn.dataset.date || ui.selectedDate);
      else if (act === 'summary') { const s = state.sessions.find(x => x.id === btn.dataset.session); if (s) openSummary(s); }
    };
    $('#dayDetails').addEventListener('click', detailClick);
    $('#dayDetails').addEventListener('mouseover', e => {
      const li = e.target.closest('.session-preview li[data-ex-id]'); if (li) scheduleExercisePreview(li);
    });
    $('#dayDetails').addEventListener('mouseout', e => {
      const li = e.target.closest('.session-preview li[data-ex-id]'); if (!li) return;
      if (e.relatedTarget && li.contains(e.relatedTarget)) return;
      hideExercisePreview();
    });
    $('#dayDetails').addEventListener('focusin', e => {
      const li = e.target.closest('.session-preview li[data-ex-id]'); if (li) scheduleExercisePreview(li);
    });
    $('#dayDetails').addEventListener('focusout', () => hideExercisePreview());
    window.addEventListener('scroll', hideExercisePreview, { passive: true });
    $('#activeBanner').addEventListener('click', detailClick);
    $('#cancelSessionKeep').onclick = () => $('#cancelSessionDialog').close();
    $('#cancelSessionClose').onclick = () => $('#cancelSessionDialog').close();
    $('#cancelSessionConfirm').onclick = () => { $('#cancelSessionDialog').close(); cancelActiveSession(); };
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
    if (window.matchMedia?.('(max-width:730px)').matches) $('#nextCard').open = false;
  }

  function dismissSplash() {
    const splash = $('#splash'); if (!splash) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const minShow = reduce ? 0 : 650;
    const leave = () => setTimeout(() => {
      splash.classList.add('is-leaving');
      setTimeout(() => { splash.hidden = true; }, reduce ? 0 : 520);
    }, Math.max(0, minShow - performance.now()));
    if (document.readyState === 'complete') leave(); else window.addEventListener('load', leave, { once: true });
  }

  function init() {
    // Recalcula o dia local a cada carregamento; dados antigos são migrados no loadState().
    today = todayStr();
    ui.month = monthKeyOf(today); ui.selectedDate = today;
    if (state.activeSessionId) { const s = activeSession(); if (!s) state.activeSessionId = null; }
    if (state.auth.signedIn && state.auth.onboarded) ensureCycles(today);
    bindStatic();
    render();
    dismissSplash();
    window.KrateusApp = { getState: () => state, engine, today: () => todayStr(), ui };
  }
  init();
})();
