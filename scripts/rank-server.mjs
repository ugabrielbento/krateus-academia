// KRATEUS FIT v21 — API local de perfil, ranking e títulos (sem dependências externas).
// Uso: node scripts/rank-server.mjs  ->  http://127.0.0.1:8770/
// Segurança: CPF nunca é gravado nem devolvido; guarda-se HMAC-SHA256 com segredo do servidor.
// Senhas usam scrypt + salt; sessões usam token aleatório (somente hash no banco).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';

const ROOT_DEFAULT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DECAY_PER_DAY = 20;
const MAX_BODY = 64 * 1024;
const MAX_XP = 10_000_000;
const MAX_EVENTS = 200;
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const AUTH_RATE_LIMIT = 60;
const SYNC_RATE_LIMIT = 120;
const AUTH_RATE_WINDOW_MS = 60_000;
const LOGIN_FAIL_LIMIT = 8;
const LOGIN_LOCK_MS = 10 * 60_000;
const CHEST_EVENT_XP = { 'chest:w1': 50, 'chest:w2': 75, 'chest:w3': 100, 'chest:w4': 150 };
const scryptAsync = promisify(crypto.scrypt);
const faviconTypes = {
  '/favicon.ico': ['favicon.ico', 'image/x-icon'],
  '/favicon.svg': ['favicon.svg', 'image/svg+xml'],
  '/favicon-32.png': ['favicon-32.png', 'image/png'],
  '/favicon-192.png': ['favicon-192.png', 'image/png'],
  '/apple-touch-icon.png': ['apple-touch-icon.png', 'image/png'],
};

const localDateStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseDay = s => { const [y, m, d] = String(s).split('-').map(Number); return Date.UTC(y, m - 1, d); };
const diffDays = (from, to) => Math.round((parseDay(to) - parseDay(from)) / 86400000);
const todayFrom = provider => {
  const value = typeof provider === 'function' ? provider() : localDateStr(new Date());
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? String(value) : localDateStr(new Date());
};
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const cleanName = raw => String(raw ?? '').trim().replace(/\s+/g, ' ');
const validName = raw => {
  const v = cleanName(raw);
  return v.length >= 2 && v.length <= 40 && /^[\p{L}][\p{L}\s'.-]*$/u.test(v) ? v : null;
};
const onlyDigits = v => String(v ?? '').replace(/\D/g, '');
function isValidCpf(cpf) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const check = len => { let sum = 0; for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i); const r = (sum * 10) % 11; return r === 10 ? 0 : r; };
  return check(9) === Number(cpf[9]) && check(10) === Number(cpf[10]);
}

function loadTitles(rootDir) {
  const file = path.join(rootDir, 'src/v21/titles.js');
  const ctx = { globalThis: {} };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), ctx, { filename: 'titles.js' });
  const ns = ctx.globalThis.KrateusTitles;
  if (!ns || !Array.isArray(ns.TITLES)) throw new Error('Catálogo de títulos inválido.');
  return ns;
}

function readSecret(rootDir, explicit, dataDir = null) {
  if (explicit) return String(explicit);
  if (process.env.KRATEUS_RANK_SECRET) return String(process.env.KRATEUS_RANK_SECRET);
  const file = path.join(dataDir || process.env.DATA_DIR || path.join(rootDir, 'data'), 'rank-server.secret');
  try { const existing = fs.readFileSync(file, 'utf8').trim(); if (existing.length >= 32) return existing; } catch { /* cria abaixo */ }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, generated, { encoding: 'utf8', mode: 0o600 });
  return generated;
}

async function hashPassword(password, salt) {
  return (await scryptAsync(String(password), salt, 64)).toString('hex');
}
function passwordRegistrationError(raw) {
  const password = String(raw ?? '');
  if (password.length < 8 || password.length > 128) return 'A senha precisa ter entre 8 e 128 caracteres.';
  if (/[\u0000-\u001f\u007f]/.test(password)) return 'A senha não pode conter caracteres de controle.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'A senha precisa ter pelo menos uma letra e um número.';
  return null;
}
function adminPasswordOk(raw) {
  const password = String(raw ?? '');
  return password.length >= 8 && password.length <= 128 && !/[\u0000-\u001f\u007f]/.test(password);
}
function validateXpEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id : '';
  const xp = Number(raw.xp);
  if (!Number.isInteger(xp) || !/^[A-Za-z0-9:._-]{3,160}$/.test(id)) return null;
  if (Object.prototype.hasOwnProperty.call(CHEST_EVENT_XP, id)) return CHEST_EVENT_XP[id] === xp ? { id, xp } : null;
  if (id.startsWith('chest:')) return null;
  if (id.startsWith('set:')) return xp === 10 && /^set:s[A-Za-z0-9_-]+:\d+:\d+$/.test(id) ? { id, xp } : null;
  if (id.startsWith('bonus:')) return xp === 20 && /^bonus:s[A-Za-z0-9_-]+$/.test(id) ? { id, xp } : null;
  return null;
}

export async function startRankServer({ port = 8770, host = '127.0.0.1', dbPath = null, secret = null, dateProvider = null, rootDir = ROOT_DEFAULT, dataDir = null, adminLogin = null, adminPassword = null, adminName = null, adminSurname = null, tokenTtlMs = TOKEN_TTL_MS, authRateLimit = AUTH_RATE_LIMIT } = {}) {
  const root = path.resolve(rootDir);
  const dataDirectory = dataDir || process.env.DATA_DIR || path.join(root, 'data');
  const titles = loadTitles(root);
  const secretKey = readSecret(root, secret, dataDirectory);
  const cpfHash = cpf => crypto.createHmac('sha256', secretKey).update('cpf:' + cpf).digest('hex');
  const adminHmac = login => crypto.createHmac('sha256', secretKey).update('admin:' + login).digest('hex');
  const dbFile = dbPath || process.env.KRATEUS_DB_PATH || path.join(dataDirectory, 'krateus-rank.sqlite');
  if (dbFile !== ':memory:') fs.mkdirSync(path.dirname(dbFile), { recursive: true });
  const db = new DatabaseSync(dbFile);
  db.exec(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cpf_hash TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    surname TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    token_hash TEXT,
    token_expires_at TEXT,
    xp INTEGER NOT NULL DEFAULT 0,
    rank_score INTEGER NOT NULL DEFAULT 0,
    streak INTEGER NOT NULL DEFAULT 0,
    equipped_title TEXT,
    last_active_date TEXT,
    role TEXT NOT NULL DEFAULT 'student',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS xp_events (
    user_id INTEGER NOT NULL,
    event_id TEXT NOT NULL,
    xp INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, event_id)
  )`);
  const userCols = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols.some(c => c.name === 'role')) db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'student'");
  if (!userCols.some(c => c.name === 'token_expires_at')) db.exec('ALTER TABLE users ADD COLUMN token_expires_at TEXT');
  const q = {
    byCpf: db.prepare('SELECT * FROM users WHERE cpf_hash = ?'),
    byToken: db.prepare('SELECT * FROM users WHERE token_hash = ?'),
    byId: db.prepare('SELECT * FROM users WHERE id = ?'),
    all: db.prepare('SELECT * FROM users'),
    insert: db.prepare(`INSERT INTO users (cpf_hash, name, surname, password_hash, password_salt, token_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    token: db.prepare('UPDATE users SET token_hash = ?, token_expires_at = ?, updated_at = ? WHERE id = ?'),
    logout: db.prepare('UPDATE users SET token_hash = NULL, token_expires_at = NULL, updated_at = ? WHERE id = ?'),
    sync: db.prepare('UPDATE users SET name = ?, surname = ?, xp = ?, rank_score = ?, streak = ?, equipped_title = ?, last_active_date = ?, updated_at = ? WHERE id = ?'),
    reset: db.prepare('UPDATE users SET name = ?, surname = ?, xp = 0, rank_score = 0, streak = 0, equipped_title = NULL, last_active_date = NULL, updated_at = ? WHERE id = ?'),
    setRole: db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?'),
    setPassword: db.prepare('UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?'),
    demoteAdmins: db.prepare("UPDATE users SET role = 'student', token_hash = NULL, token_expires_at = NULL, updated_at = ? WHERE role = 'admin' AND cpf_hash <> ?"),
    demoteAllAdmins: db.prepare("UPDATE users SET role = 'student', token_hash = NULL, token_expires_at = NULL, updated_at = ? WHERE role = 'admin'"),
    insertEvent: db.prepare('INSERT OR IGNORE INTO xp_events (user_id, event_id, xp, created_at) VALUES (?, ?, ?, ?)'),
    clearEvents: db.prepare('DELETE FROM xp_events WHERE user_id = ?'),
  };

  // Conta staff/administrador configurada por ambiente (ou opções de teste). Nunca há CPF em texto puro.
  const envAdminLogin = adminLogin ?? process.env.KRATEUS_ADMIN_LOGIN ?? '';
  const envAdminPass = adminPassword ?? process.env.KRATEUS_ADMIN_PASSWORD ?? '';
  const adminLoginClean = String(envAdminLogin || '').trim();
  const adminDigits = onlyDigits(adminLoginClean);
  const adminIsCpf = adminLoginClean.length > 0 && isValidCpf(adminDigits);
  const adminHash = adminLoginClean ? (adminIsCpf ? cpfHash(adminDigits) : adminHmac(adminLoginClean.toLowerCase())) : null;
  if (adminLoginClean && adminPasswordOk(envAdminPass)) {
    const aName = validName(adminName ?? process.env.KRATEUS_ADMIN_NAME ?? 'Administrador') || 'Administrador';
    const aSurname = validName(adminSurname ?? process.env.KRATEUS_ADMIN_SURNAME ?? 'Krateus') || 'Krateus';
    const now = new Date().toISOString(); const salt = crypto.randomBytes(16).toString('hex');
    const adminPasswordHash = await hashPassword(envAdminPass, salt);
    const existingAdmin = q.byCpf.get(adminHash);
    if (!existingAdmin) q.insert.run(adminHash, aName, aSurname, adminPasswordHash, salt, null, 'admin', now, now);
    else { q.setRole.run('admin', now, existingAdmin.id); q.setPassword.run(adminPasswordHash, salt, now, existingAdmin.id); }
    q.demoteAdmins.run(now, adminHash);
  } else {
    q.demoteAllAdmins.run(new Date().toISOString());
  }

  function effective(user, today) {
    let missed = 0;
    if (user.last_active_date) missed = Math.max(0, diffDays(user.last_active_date, today) - 1);
    const decayed = Math.max(0, Number(user.rank_score || 0) - missed * DECAY_PER_DAY);
    return { score: decayed, missedDays: missed };
  }
  function sortedRanking(today, meId = null) {
    return q.all.all().map(user => {
      const eff = effective(user, today);
      const title = user.equipped_title ? titles.titleById(user.equipped_title) : null;
      return { user, score: eff.score, missedDays: eff.missedDays, title };
    }).sort((a, b) => b.score - a.score || b.user.xp - a.user.xp || b.user.streak - a.user.streak || a.user.id - b.user.id)
      .map((row, i) => ({ ...row, rank: i + 1, me: meId != null && row.user.id === meId }));
  }
  function publicProfile(user, today, ranked = null) {
    const rows = ranked || sortedRanking(today, user.id);
    const mine = rows.find(r => r.user.id === user.id) || { rank: null, score: effective(user, today).score };
    return {
      name: user.name, surname: user.surname, xp: user.xp, streak: user.streak, role: user.role || 'student',
      rank: mine.rank, score: mine.score,
      equippedTitle: user.equipped_title || null,
      titleLabel: mine.title ? mine.title.name : null, titleTier: mine.title ? mine.title.tier : null,
      titleCount: titles.unlockedTitles(user.xp).length,
      lastActiveDate: user.last_active_date || null,
    };
  }
  function bearer(req) { const h = String(req.headers.authorization || ''); const m = /^Bearer\s+([a-f0-9]{32,128})$/i.exec(h); return m ? m[1] : null; }
  function authUser(req) {
    const token = bearer(req); if (!token) return null;
    const user = q.byToken.get(sha256(token));
    if (!user || !user.token_expires_at || Date.parse(user.token_expires_at) <= Date.now()) return null;
    return user;
  }
  function issueToken(user) {
    const token = crypto.randomBytes(32).toString('hex');
    const nowMs = Date.now();
    q.token.run(sha256(token), new Date(nowMs + tokenTtlMs).toISOString(), new Date(nowMs).toISOString(), user.id);
    return token;
  }
  const authBuckets = new Map();
  function authAllowed(req, scope, limit = authRateLimit) {
    if (authRateLimit <= 0) return true;
    const ip = req.socket?.remoteAddress || 'local';
    const key = scope + '|' + ip;
    const now = Date.now();
    let bucket = authBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) { bucket = { count: 0, resetAt: now + AUTH_RATE_WINDOW_MS }; authBuckets.set(key, bucket); }
    bucket.count++;
    if (authBuckets.size > 2000) { for (const [k, v] of authBuckets) if (v.resetAt <= now) authBuckets.delete(k); }
    return bucket.count <= limit;
  }
  function authLimited(res, req, scope, limit = authRateLimit) {
    if (authAllowed(req, scope, limit)) return false;
    send(res, 429, { error: 'Muitas tentativas. Aguarde um minuto e tente novamente.' }, { 'Retry-After': '60' });
    return true;
  }
  const loginFails = new Map();
  function loginLocked(key) {
    const record = loginFails.get(key); if (!record) return false;
    if (record.lockedUntil > Date.now()) return true;
    if (record.resetAt <= Date.now()) loginFails.delete(key);
    return false;
  }
  function registerLoginFailure(key) {
    const now = Date.now(); let record = loginFails.get(key);
    if (!record || record.resetAt <= now) record = { count: 0, lockedUntil: 0, resetAt: now + LOGIN_LOCK_MS };
    record.count++;
    if (record.count >= LOGIN_FAIL_LIMIT) record.lockedUntil = now + LOGIN_LOCK_MS;
    loginFails.set(key, record);
    if (loginFails.size > 2000) { for (const [k, v] of loginFails) if (v.resetAt <= now && !(v.lockedUntil > now)) loginFails.delete(k); }
  }
  function clearLoginFailures(key) { loginFails.delete(key); }
  function sendLoginLocked(res) { send(res, 429, { error: 'Muitas tentativas de senha. Aguarde alguns minutos e tente novamente.' }, { 'Retry-After': String(Math.ceil(LOGIN_LOCK_MS / 1000)) }); }
  function send(res, status, data, extra = {}) {
    const body = JSON.stringify(data);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', ...extra });
    res.end(body);
  }
  function readJson(req) {
    return new Promise((resolve, reject) => {
      let size = 0; const chunks = [];
      req.on('data', c => { size += c.length; if (size > MAX_BODY) { reject(Object.assign(new Error('Corpo grande demais.'), { status: 413 })); req.destroy(); } else chunks.push(c); });
      req.on('end', () => { if (!chunks.length) return resolve({}); try { const obj = JSON.parse(Buffer.concat(chunks).toString('utf8')); resolve(obj && typeof obj === 'object' ? obj : {}); } catch { reject(Object.assign(new Error('JSON inválido.'), { status: 400 })); } });
      req.on('error', reject);
    });
  }
  function validateRegistration(body) {
    const cpf = onlyDigits(body.cpf); if (!isValidCpf(cpf)) return { error: 'CPF inválido.' };
    const name = validName(body.name); if (!name) return { error: 'Informe um nome válido (2 a 40 letras).' };
    const surname = validName(body.surname); if (!surname) return { error: 'Informe um sobrenome válido (2 a 40 letras).' };
    const password = String(body.password ?? '');
    const passwordError = passwordRegistrationError(password); if (passwordError) return { error: passwordError };
    return { cpf, name, surname, password };
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/api/health') {
        return send(res, 200, { ok: true, date: todayFrom(dateProvider), decayPerDay: DECAY_PER_DAY });
      }
      if (url.pathname === '/api/register' && req.method === 'POST') {
        if (authLimited(res, req, 'register')) return;
        const body = await readJson(req); const v = validateRegistration(body); if (v.error) return send(res, 400, { error: v.error });
        const hash = cpfHash(v.cpf);
        if (q.byCpf.get(hash)) return send(res, 409, { error: 'Já existe uma conta com este CPF. Entre com CPF e senha.' });
        const salt = crypto.randomBytes(16).toString('hex'); const now = new Date().toISOString();
        const token = crypto.randomBytes(32).toString('hex');
        const passwordHash = await hashPassword(v.password, salt);
        const info = q.insert.run(hash, v.name, v.surname, passwordHash, salt, sha256(token), 'student', now, now);
        const user = q.byId.get(Number(info.lastInsertRowid));
        q.token.run(sha256(token), new Date(Date.now() + tokenTtlMs).toISOString(), now, user.id);
        return send(res, 201, { token, profile: publicProfile(user, todayFrom(dateProvider)) });
      }
      if (url.pathname === '/api/login' && req.method === 'POST') {
        if (authLimited(res, req, 'login')) return;
        const body = await readJson(req); const cpf = onlyDigits(body.cpf); const password = String(body.password ?? '');
        if (!isValidCpf(cpf) || !password) return send(res, 401, { error: 'CPF ou senha inválidos.' });
        const failKey = 'cpf:' + cpfHash(cpf);
        if (loginLocked(failKey)) return sendLoginLocked(res);
        const user = q.byCpf.get(cpfHash(cpf));
        const expected = user ? Buffer.from(user.password_hash, 'hex') : Buffer.alloc(64);
        const actual = Buffer.from(await hashPassword(password, user ? user.password_salt : '00000000000000000000000000000000'), 'hex');
        if (!user || expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) { registerLoginFailure(failKey); return send(res, 401, { error: 'CPF ou senha inválidos.' }); }
        clearLoginFailures(failKey);
        const token = issueToken(user);
        return send(res, 200, { token, profile: publicProfile(user, todayFrom(dateProvider)) });
      }
      if (url.pathname === '/api/admin/login' && req.method === 'POST') {
        if (!adminHash) return send(res, 401, { error: 'Login administrativo não configurado.' });
        if (authLimited(res, req, 'admin-login')) return;
        const body = await readJson(req); const loginRaw = String(body.login ?? '').trim(); const password = String(body.password ?? '');
        let candidateHash = null;
        if (adminIsCpf) { const d = onlyDigits(loginRaw); if (isValidCpf(d)) candidateHash = cpfHash(d); }
        else if (loginRaw) candidateHash = adminHmac(loginRaw.toLowerCase());
        const failKey = 'admin:' + (candidateHash || sha256(loginRaw.toLowerCase()));
        if (loginLocked(failKey)) return sendLoginLocked(res);
        const user = candidateHash === adminHash ? q.byCpf.get(adminHash) : null;
        const expected = user ? Buffer.from(user.password_hash, 'hex') : Buffer.alloc(64);
        const actual = Buffer.from(await hashPassword(password, user ? user.password_salt : '00000000000000000000000000000000'), 'hex');
        if (!user || (user.role || 'student') !== 'admin' || expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) { registerLoginFailure(failKey); return send(res, 401, { error: 'Login ou senha administrativa inválidos.' }); }
        clearLoginFailures(failKey);
        const token = issueToken(user);
        return send(res, 200, { token, profile: publicProfile(user, todayFrom(dateProvider)) });
      }
      if (url.pathname === '/api/logout' && req.method === 'POST') {
        const me = authUser(req);
        if (me) q.logout.run(new Date().toISOString(), me.id);
        return send(res, 200, { ok: true });
      }
      if (url.pathname.startsWith('/api/admin/')) {
        const me = authUser(req); if (!me) return send(res, 401, { error: 'Sessão expirada. Entre novamente com a conta administrativa.' });
        if ((me.role || 'student') !== 'admin') return send(res, 403, { error: 'Acesso restrito ao administrador/staff.' });
        if (url.pathname === '/api/admin/users' && req.method === 'GET') {
          const today = todayFrom(dateProvider); const roleOrder = { admin: 0, teacher: 1, student: 2 };
          const users = q.all.all().map(u => ({ id: u.id, name: u.name, surname: u.surname, role: u.role || 'student', xp: Number(u.xp || 0), score: effective(u, today).score, me: u.id === me.id }))
            .sort((a, b) => (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9) || a.name.localeCompare(b.name, 'pt-BR') || a.id - b.id);
          return send(res, 200, { users });
        }
        if (url.pathname === '/api/admin/role' && req.method === 'POST') {
          const body = await readJson(req); const userId = Number(body.userId); const role = String(body.role || '');
          if (!Number.isInteger(userId) || !['teacher', 'student'].includes(role)) return send(res, 400, { error: 'Papel inválido. Use teacher ou student.' });
          const target = q.byId.get(userId); if (!target) return send(res, 404, { error: 'Usuário não encontrado.' });
          if ((target.role || 'student') === 'admin') return send(res, 400, { error: 'O papel de administrador/staff não pode ser alterado por esta tela.' });
          const now = new Date().toISOString(); q.setRole.run(role, now, userId);
          const updated = q.byId.get(userId); const today = todayFrom(dateProvider);
          return send(res, 200, { user: { id: updated.id, name: updated.name, surname: updated.surname, role: updated.role, xp: Number(updated.xp || 0), score: effective(updated, today).score, me: updated.id === me.id } });
        }
        return send(res, 404, { error: 'Rota administrativa não encontrada.' });
      }
      if (url.pathname === '/api/sync' && req.method === 'POST') {
        if (authLimited(res, req, 'sync', SYNC_RATE_LIMIT)) return;
        const user = authUser(req); if (!user) return send(res, 401, { error: 'Sessão expirada. Entre novamente com CPF e senha.' });
        const body = await readJson(req);
        const name = validName(body.name); const surname = validName(body.surname);
        if (!name || !surname) return send(res, 400, { error: 'Nome e sobrenome precisam ter de 2 a 40 letras.' });
        const incomingStreak = Number(body.streak);
        if (!Number.isInteger(incomingStreak) || incomingStreak < 0 || incomingStreak > 10000) return send(res, 400, { error: 'Ofensiva inválida.' });
        const rawEvents = body.events == null ? [] : body.events;
        if (!Array.isArray(rawEvents) || rawEvents.length > MAX_EVENTS) return send(res, 400, { error: 'Lista de eventos de XP inválida.' });
        const events = [];
        for (const raw of rawEvents) {
          const ev = validateXpEvent(raw);
          if (!ev) return send(res, 400, { error: 'Evento de XP inválido.' });
          events.push(ev);
        }
        const today = todayFrom(dateProvider);
        const nowIso = new Date().toISOString();
        // “Apagar histórico” zera o XP local; o servidor zera ranking, ofensiva, título e eventos de XP.
        if (body.reset === true) {
          db.exec('BEGIN IMMEDIATE');
          try {
            q.reset.run(name, surname, nowIso, user.id);
            q.clearEvents.run(user.id);
            db.exec('COMMIT');
          } catch (err) {
            try { db.exec('ROLLBACK'); } catch { /* sem transação ativa */ }
            throw err;
          }
          const zeroed = q.byId.get(user.id);
          return send(res, 200, { profile: publicProfile(zeroed, today), appliedEvents: [] });
        }
        let equipped = body.equippedTitle == null || body.equippedTitle === '' ? null : String(body.equippedTitle);
        let delta = 0;
        let xp = Number(user.xp || 0), score = Number(user.rank_score || 0), last = user.last_active_date || null;
        db.exec('BEGIN IMMEDIATE');
        try {
          for (const ev of events) {
            const info = q.insertEvent.run(user.id, ev.id, ev.xp, nowIso);
            if (info.changes) delta += ev.xp;
          }
          const nextXp = xp + delta;
          if (nextXp > MAX_XP) { db.exec('ROLLBACK'); return send(res, 400, { error: 'XP inválido.' }); }
          if (equipped) {
            const title = titles.titleById(equipped);
            if (!title || nextXp < title.xpMin) { db.exec('ROLLBACK'); return send(res, 400, { error: 'Título ainda não desbloqueado.' }); }
          }
          if (delta > 0) {
            if (last) score = Math.max(0, score - Math.max(0, diffDays(last, today) - 1) * DECAY_PER_DAY);
            score += delta; xp = nextXp; last = today;
          }
          q.sync.run(name, surname, xp, score, incomingStreak, equipped, last, nowIso, user.id);
          db.exec('COMMIT');
        } catch (err) {
          try { db.exec('ROLLBACK'); } catch { /* sem transação ativa */ }
          throw err;
        }
        const updated = q.byId.get(user.id);
        return send(res, 200, { profile: publicProfile(updated, today), appliedEvents: events.map(e => e.id) });
      }
      if (url.pathname === '/api/ranking' && req.method === 'GET') {
        const me = authUser(req); const today = todayFrom(dateProvider);
        const rows = sortedRanking(today, me ? me.id : null);
        const ranking = rows.slice(0, 50).map(r => ({ rank: r.rank, name: r.user.name, surname: r.user.surname, score: r.score, streak: r.user.streak, titleLabel: r.title ? r.title.name : null, titleTier: r.title ? r.title.tier : null, me: r.me }));
        return send(res, 200, { date: today, decayPerDay: DECAY_PER_DAY, total: rows.length, ranking });
      }
      if (url.pathname.startsWith('/api/')) return send(res, 404, { error: 'Rota não encontrada.' });
      if (req.method === 'GET' && faviconTypes[url.pathname]) {
        const [name, type] = faviconTypes[url.pathname];
        const file = [path.join(root, 'dist', name), path.join(root, 'assets/brand', name)].find(f => fs.existsSync(f));
        if (!file) return send(res, 404, { error: 'Favicon ausente. Rode node scripts/make-favicon.mjs.' });
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
        return fs.createReadStream(file).pipe(res);
      }
      if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html' || url.pathname === '/dist/KRATEUS-FIT-v21.html')) {
        const file = [path.join(root, 'dist/KRATEUS-FIT-v21.html'), path.join(root, 'index.html')].find(f => fs.existsSync(f));
        if (!file) return send(res, 404, { error: 'Build ausente. Rode node scripts/build-v21.mjs.' });
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
        return fs.createReadStream(file).pipe(res);
      }
      if (req.method === 'GET' && (url.pathname === '/social-card.jpg' || url.pathname === '/og-image.jpg')) {
        const file = [path.join(root, 'dist/social-card.jpg'), path.join(root, 'assets/brand/social-card.jpg')].find(f => fs.existsSync(f));
        if (!file) return send(res, 404, { error: 'Card social ausente. Rode node scripts/make-social-card.mjs.' });
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
        return fs.createReadStream(file).pipe(res);
      }
      return send(res, 404, { error: 'Não encontrado.' });
    } catch (err) {
      if (err?.status) return send(res, err.status, { error: err.message });
      return send(res, 500, { error: 'Erro interno do servidor.' });
    }
  });

  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, () => resolve()); });
  const actualPort = server.address().port;
  return {
    server, port: actualPort, url: `http://${host}:${actualPort}/`, decayPerDay: DECAY_PER_DAY, dbPath: dbFile,
    close: () => new Promise(resolve => { server.close(() => { try { db.close(); } catch { /* já fechado */ } resolve(); }); }),
  };
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  const port = Number(process.env.PORT || 8770);
  const host = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
  const dbPath = process.env.KRATEUS_DB_PATH || (process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'krateus-rank.sqlite') : null);
  const inst = await startRankServer({ port, host, dbPath });
  console.log(`KRATEUS FIT — servidor de perfil e ranking em ${inst.url}`);
  console.log(`Abra ${inst.url} no navegador. API: /api/health, /api/register, /api/login, /api/sync, /api/ranking`);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { try { await inst.close(); } finally { process.exit(0); } });
}
