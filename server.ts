import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import express, { type NextFunction, type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Ephemeral in-memory fallback for signing Bearer tokens if ADMIN_SESSION_SECRET is not set
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.trim().length >= 16
    ? process.env.ADMIN_SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const revokedTokenIds = new Set<string>();

// Simple in-memory brute-force rate limiter for login attempts
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILURES = 10;
const loginFailures = new Map<string, { count: number; resetAt: number }>();

function resolveWritableDbPath(): string {
  const candidates = [
    path.resolve(__dirname, 'data'),
    path.join(os.tmpdir(), 'gest-registrations-data'),
  ];

  for (const dir of candidates) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const probeFile = path.join(dir, '.write-probe');
      fs.writeFileSync(probeFile, 'ok');
      fs.unlinkSync(probeFile);

      const candidateDb = path.join(dir, 'gest.db');
      if (fs.existsSync(candidateDb)) {
        fs.accessSync(candidateDb, fs.constants.R_OK | fs.constants.W_OK);
      }
      return candidateDb;
    } catch {
      // Try next writable directory
    }
  }

  return ':memory:';
}

// Database initialization (Node built-in SQLite)
const DB_PATH = resolveWritableDbPath();
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS admin_credentials (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    login_id TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    doc_id TEXT NOT NULL UNIQUE,
    reference_id TEXT NOT NULL UNIQUE,
    student_name TEXT NOT NULL,
    parent_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    current_school TEXT NOT NULL,
    current_class TEXT NOT NULL,
    applying_class TEXT NOT NULL,
    exam_mode TEXT NOT NULL,
    exam_format TEXT NOT NULL,
    subjects_json TEXT NOT NULL,
    submission_device TEXT NOT NULL DEFAULT 'Direct',
    photo_data_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
`);

// Safe migration for existing SQLite databases created before photo_data_url existed
const tableColumns = db.prepare('PRAGMA table_info(registrations)').all() as Array<{ name: string }>;
if (!tableColumns.some((col) => col.name === 'photo_data_url')) {
  db.exec(`ALTER TABLE registrations ADD COLUMN photo_data_url TEXT NOT NULL DEFAULT '';`);
}

// Schema validation constants mirroring firebase-blueprint.json verbatim
const CURRENT_CLASS_SET = new Set([
  'Class VIII (Pursuing)',
  'Class VIII (Passed)',
  'Class IX (Pursuing)',
]);
const EXAM_MODE_SET = new Set(['Online', 'Offline']);
const REQUIRED_SUBJECTS = ['Mathematics', 'Science', 'English', 'Social Science'];

const PATTERNS = {
  docId: /^[a-zA-Z0-9_-]{8,128}$/,
  referenceId: /^GEST-2026-[A-Z0-9]{6}$/,
  personName: /^[A-Za-z][A-Za-z .'-]{1,79}$/,
  email: /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/,
  phone: /^[6-9][0-9]{9}$/,
  currentSchool: /^[A-Za-z0-9][A-Za-z0-9 .,'&()\-/]{1,119}$/,
  loginId: /^[A-Za-z0-9._@-]{3,64}$/,
  photoDataUrl: /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/,
};

const MAX_PHOTO_DATA_URL_LENGTH = 150_000;

interface ValidatedRegistrationPayload {
  docId: string;
  referenceId: string;
  studentName: string;
  parentName: string;
  email: string;
  phone: string;
  currentSchool: string;
  currentClass: string;
  applyingClass: string;
  examMode: string;
  examFormat: string;
  subjects: string[];
  photoDataUrl: string;
}

interface AdminCredentialRow {
  login_id: string;
  password_salt: string;
  password_hash: string;
}

interface RegistrationRow {
  id: number;
  doc_id: string;
  reference_id: string;
  student_name: string;
  parent_name: string;
  email: string;
  phone: string;
  current_school: string;
  current_class: string;
  applying_class: string;
  exam_mode: string;
  exam_format: string;
  subjects_json: string;
  photo_data_url: string;
  created_at: string;
}

function validateRegistrationBody(body: unknown): {
  ok: true;
  data: ValidatedRegistrationPayload;
} | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Invalid registration payload.' };
  }

  const record = body as Record<string, unknown>;
  const str = (key: string): string =>
    typeof record[key] === 'string' ? (record[key] as string).trim() : '';

  const docId = str('docId');
  const referenceId = str('referenceId');
  const studentName = str('studentName').replace(/\s+/g, ' ');
  const parentName = str('parentName').replace(/\s+/g, ' ');
  const email = str('email').toLowerCase();
  const phone = str('phone');
  const currentSchool = str('currentSchool').replace(/\s+/g, ' ');
  const currentClass = str('currentClass');
  const applyingClass = str('applyingClass');
  const examMode = str('examMode');
  const examFormat = str('examFormat');
  const photoDataUrl = typeof record.photoDataUrl === 'string' ? record.photoDataUrl.trim() : '';

  if (!PATTERNS.docId.test(docId)) return { ok: false, error: 'Invalid registration identifier.' };
  if (!PATTERNS.referenceId.test(referenceId)) return { ok: false, error: 'Invalid reference ID.' };
  if (studentName.length < 2 || studentName.length > 80 || !PATTERNS.personName.test(studentName)) {
    return { ok: false, error: 'Invalid student name.' };
  }
  if (parentName.length < 2 || parentName.length > 80 || !PATTERNS.personName.test(parentName)) {
    return { ok: false, error: 'Invalid parent or guardian name.' };
  }
  if (email.length < 5 || email.length > 120 || !PATTERNS.email.test(email)) {
    return { ok: false, error: 'Invalid email address.' };
  }
  if (!PATTERNS.phone.test(phone)) {
    return { ok: false, error: 'Invalid 10-digit mobile number.' };
  }
  if (
    currentSchool.length < 2 ||
    currentSchool.length > 120 ||
    !PATTERNS.currentSchool.test(currentSchool)
  ) {
    return { ok: false, error: 'Invalid current school name.' };
  }
  if (!CURRENT_CLASS_SET.has(currentClass)) {
    return { ok: false, error: 'Invalid current class selection.' };
  }
  if (applyingClass !== 'Class IX') {
    return { ok: false, error: 'Applying class must be Class IX.' };
  }
  if (!EXAM_MODE_SET.has(examMode)) {
    return { ok: false, error: 'Exam mode must be Online or Offline.' };
  }
  if (examFormat !== 'MCQ') {
    return { ok: false, error: 'Exam format must be MCQ.' };
  }

  if (!photoDataUrl) {
    return { ok: false, error: 'Please upload a passport-size student photograph.' };
  }
  if (
    photoDataUrl.length > MAX_PHOTO_DATA_URL_LENGTH ||
    !PATTERNS.photoDataUrl.test(photoDataUrl)
  ) {
    return { ok: false, error: 'Uploaded photograph format or size is invalid.' };
  }

  const subjects = record.subjects;
  if (
    !Array.isArray(subjects) ||
    subjects.length !== REQUIRED_SUBJECTS.length ||
    !REQUIRED_SUBJECTS.every((subject) => subjects.includes(subject))
  ) {
    return { ok: false, error: 'Invalid subjects list.' };
  }

  return {
    ok: true,
    data: {
      docId,
      referenceId,
      studentName,
      parentName,
      email,
      phone,
      currentSchool,
      currentClass,
      applyingClass,
      examMode,
      examFormat,
      subjects: [...REQUIRED_SUBJECTS],
      photoDataUrl,
    },
  };
}

function hasEnvAdminConfig(): boolean {
  const envId = (process.env.ADMIN_LOGIN_ID || '').trim();
  const envPass = process.env.ADMIN_PASSWORD || '';
  return envId.length >= 3 && envPass.length >= 6;
}

function getStoredAdminCredential(): AdminCredentialRow | undefined {
  const stmt = db.prepare(
    'SELECT login_id, password_salt, password_hash FROM admin_credentials WHERE id = 1',
  );
  return stmt.get() as AdminCredentialRow | undefined;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function timingSafeStringCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyPasswordHash(password: string, salt: string, expectedHashHex: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

function signAdminToken(loginId: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const jti = crypto.randomBytes(16).toString('hex');
  const payload = Buffer.from(JSON.stringify({ sub: loginId, exp: expiresAt, jti })).toString(
    'base64url',
  );
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${signature}`, expiresAt };
}

function verifyAdminToken(token: string): { sub: string; exp: number; jti: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadPart, signaturePart] = parts;
  if (!payloadPart || !signaturePart) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadPart)
    .digest('base64url');

  const sigBuf = Buffer.from(signaturePart);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8')) as {
      sub?: unknown;
      exp?: unknown;
      jti?: unknown;
    };
    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.exp !== 'number' ||
      typeof decoded.jti !== 'string'
    ) {
      return null;
    }
    if (decoded.exp <= Date.now() || revokedTokenIds.has(decoded.jti)) {
      return null;
    }
    return { sub: decoded.sub, exp: decoded.exp, jti: decoded.jti };
  } catch {
    return null;
  }
}

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function isRateLimited(clientKey: string): boolean {
  const entry = loginFailures.get(clientKey);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    loginFailures.delete(clientKey);
    return false;
  }
  return entry.count >= MAX_LOGIN_FAILURES;
}

function recordLoginFailure(clientKey: string): void {
  const now = Date.now();
  const existing = loginFailures.get(clientKey);
  if (!existing || now > existing.resetAt) {
    loginFailures.set(clientKey, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

interface AuthenticatedRequest extends Request {
  adminUser?: { sub: string; jti: string };
}

function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const verified = verifyAdminToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  req.adminUser = { sub: verified.sub, jti: verified.jti };
  next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // Public student registration intake
  app.post('/api/registrations', (req: Request, res: Response) => {
    const parsed = validateRegistrationBody(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const data = parsed.data;
    const createdAt = new Date().toISOString();

    try {
      const insertStmt = db.prepare(`
        INSERT INTO registrations (
          doc_id,
          reference_id,
          student_name,
          parent_name,
          email,
          phone,
          current_school,
          current_class,
          applying_class,
          exam_mode,
          exam_format,
          subjects_json,
          submission_device,
          photo_data_url,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      insertStmt.run(
        data.docId,
        data.referenceId,
        data.studentName,
        data.parentName,
        data.email,
        data.phone,
        data.currentSchool,
        data.currentClass,
        data.applyingClass,
        data.examMode,
        data.examFormat,
        JSON.stringify(data.subjects),
        'Direct',
        data.photoDataUrl,
        createdAt,
      );

      res.status(201).json({
        referenceId: data.referenceId,
        docId: data.docId,
        createdAt,
      });
    } catch (err) {
      console.error('Failed to store registration:', err);
      res.status(500).json({ error: 'Could not save registration right now. Please try again.' });
    }
  });

  // Admin setup status (exposes no secrets or login IDs)
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    if (hasEnvAdminConfig()) {
      res.json({ configured: true, source: 'env' });
      return;
    }
    const stored = getStoredAdminCredential();
    if (stored) {
      res.json({ configured: true, source: 'setup' });
      return;
    }
    res.json({ configured: false, source: 'none' });
  });

  // One-time atomic first-run admin setup
  app.post('/api/admin/setup', (req: Request, res: Response) => {
    if (hasEnvAdminConfig() || getStoredAdminCredential()) {
      res.status(403).json({ error: 'Admin credentials are already configured.' });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    const loginId = typeof body?.loginId === 'string' ? body.loginId.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!PATTERNS.loginId.test(loginId)) {
      res.status(400).json({
        error: 'Login ID must be 3–64 characters using letters, numbers, dots, underscores, @, or hyphens.',
      });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);

    try {
      const insertAdmin = db.prepare(`
        INSERT INTO admin_credentials (id, login_id, password_salt, password_hash, created_at)
        VALUES (1, ?, ?, ?, ?)
      `);
      insertAdmin.run(loginId, salt, passwordHash, new Date().toISOString());

      const { token, expiresAt } = signAdminToken(loginId);
      res.status(201).json({ token, loginId, expiresAt });
    } catch {
      res.status(403).json({ error: 'Admin credentials are already configured.' });
    }
  });

  // Admin login
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({
        error: 'Too many failed login attempts. Please wait 15 minutes before trying again.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    const loginId = typeof body?.loginId === 'string' ? body.loginId.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!loginId || !password || loginId.length > 64 || password.length > 128) {
      res.status(400).json({ error: 'Please enter both Login ID and Password.' });
      return;
    }

    let valid = false;

    if (hasEnvAdminConfig()) {
      const envLoginId = (process.env.ADMIN_LOGIN_ID || '').trim();
      const envPassword = process.env.ADMIN_PASSWORD || '';
      const idMatch = timingSafeStringCompare(loginId, envLoginId);
      const passMatch = timingSafeStringCompare(password, envPassword);
      valid = idMatch && passMatch;
    } else {
      const stored = getStoredAdminCredential();
      if (!stored) {
        res.status(409).json({ error: 'Admin account has not been set up yet.' });
        return;
      }
      const idMatch = timingSafeStringCompare(loginId, stored.login_id);
      const passMatch = verifyPasswordHash(password, stored.password_salt, stored.password_hash);
      valid = idMatch && passMatch;
    }

    if (!valid) {
      recordLoginFailure(clientKey);
      res.status(401).json({ error: 'Invalid Login ID or Password.' });
      return;
    }

    loginFailures.delete(clientKey);
    const { token, expiresAt } = signAdminToken(loginId);
    res.json({ token, loginId, expiresAt });
  });

  // Admin logout
  app.post('/api/admin/logout', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.adminUser?.jti) {
      revokedTokenIds.add(req.adminUser.jti);
    }
    res.json({ ok: true });
  });

  // Protected admin registrations list with safe parameterized filtering
  app.get('/api/admin/registrations', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
    const modeParam = typeof req.query.mode === 'string' ? req.query.mode : 'All';
    const searchParam =
      typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 80) : '';

    const conditions: string[] = [];
    const params: string[] = [];

    if (modeParam === 'Online' || modeParam === 'Offline') {
      conditions.push('exam_mode = ?');
      params.push(modeParam);
    }
    if (searchParam.length > 0) {
      const pattern = `%${searchParam}%`;
      conditions.push(
        '(student_name LIKE ? OR parent_name LIKE ? OR reference_id LIKE ? OR current_school LIKE ? OR phone LIKE ? OR email LIKE ?)',
      );
      params.push(pattern, pattern, pattern, pattern, pattern, pattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const querySql = `
      SELECT
        id, doc_id, reference_id, student_name, parent_name, email, phone,
        current_school, current_class, applying_class, exam_mode, exam_format,
        subjects_json, photo_data_url, created_at
      FROM registrations
      ${whereClause}
      ORDER BY id DESC
      LIMIT 500
    `;

    const rows = db.prepare(querySql).all(...params) as unknown as RegistrationRow[];

    const totalsRow = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN exam_mode = 'Offline' THEN 1 ELSE 0 END) AS offlineCount,
          SUM(CASE WHEN exam_mode = 'Online' THEN 1 ELSE 0 END) AS onlineCount
        FROM registrations
      `,
      )
      .get() as {
      total: number;
      offlineCount: number | null;
      onlineCount: number | null;
    };

    const registrations = rows.map((row) => ({
      docId: row.doc_id,
      referenceId: row.reference_id,
      studentName: row.student_name,
      parentName: row.parent_name,
      email: row.email,
      phone: row.phone,
      currentSchool: row.current_school,
      currentClass: row.current_class,
      applyingClass: row.applying_class,
      examMode: row.exam_mode,
      examFormat: row.exam_format,
      subjects: JSON.parse(row.subjects_json) as string[],
      photoDataUrl: row.photo_data_url || '',
      createdAt: row.created_at,
    }));

    res.json({
      stats: {
        total: totalsRow.total || 0,
        offlineCount: totalsRow.offlineCount || 0,
        onlineCount: totalsRow.onlineCount || 0,
      },
      registrations,
    });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GEST registration server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
