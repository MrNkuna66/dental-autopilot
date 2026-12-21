import Database from 'better-sqlite3';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'storage'));
fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
fs.chmodSync(DATA_DIR, 0o700);

const db = new Database(path.join(DATA_DIR, 'clinic.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');
fs.chmodSync(path.join(DATA_DIR, 'clinic.sqlite'), 0o600);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'dentist', 'reception')),
    salt BLOB NOT NULL,
    password_hash BLOB NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
  CREATE TABLE IF NOT EXISTS patients (
    id TEXT PRIMARY KEY,
    first_name TEXT NOT NULL,
    surname TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER NOT NULL REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    patient_id TEXT NOT NULL REFERENCES patients(id),
    starts_at INTEGER NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 10 AND 240),
    service TEXT NOT NULL,
    dentist TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('booked', 'arrived', 'completed', 'cancelled')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER NOT NULL REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS appointments_starts_at ON appointments(starts_at);
  CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS audit_created_at ON audit_log(created_at);
  CREATE TABLE IF NOT EXISTS patient_files (
    id TEXT PRIMARY KEY,
    patient_id TEXT NOT NULL REFERENCES patients(id),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER NOT NULL REFERENCES users(id)
  );
`);

const statements = {
  hasUsers: db.prepare('SELECT EXISTS(SELECT 1 FROM users WHERE active = 1) AS has_users'),
  findUserByEmail: db.prepare('SELECT * FROM users WHERE email = ? AND active = 1'),
  findUserById: db.prepare('SELECT id, email, name, role FROM users WHERE id = ? AND active = 1'),
  insertUser: db.prepare('INSERT INTO users (email, name, role, salt, password_hash) VALUES (?, ?, ?, ?, ?)'),
  insertSession: db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)'),
  findSession: db.prepare(`SELECT u.id, u.email, u.name, u.role
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`),
  extendSession: db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?'),
  deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
  expireSessions: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
  insertPatient: db.prepare(`INSERT INTO patients (id, first_name, surname, phone, email, created_by)
    VALUES (@id, @first_name, @surname, @phone, @email, @created_by)`),
  listPatients: db.prepare(`SELECT id, first_name, surname, phone, email, created_at
    FROM patients ORDER BY surname COLLATE NOCASE, first_name COLLATE NOCASE`),
  getPatient: db.prepare('SELECT id, first_name, surname FROM patients WHERE id = ?'),
  listAppointments: db.prepare(`SELECT a.id, a.patient_id, p.first_name, p.surname, a.starts_at,
      a.duration_minutes, a.service, a.dentist, a.status, a.notes
    FROM appointments a JOIN patients p ON p.id = a.patient_id
    WHERE a.starts_at >= @from AND a.starts_at < @to AND a.status != 'cancelled'
    ORDER BY a.starts_at`),
  getAppointment: db.prepare('SELECT id, dentist, starts_at, duration_minutes, status FROM appointments WHERE id = ?'),
  insertAppointment: db.prepare(`INSERT INTO appointments
    (id, patient_id, starts_at, duration_minutes, service, dentist, status, notes, created_by)
    VALUES (@id, @patient_id, @starts_at, @duration_minutes, @service, @dentist, 'booked', @notes, @created_by)`),
  setAppointmentStatus: db.prepare("UPDATE appointments SET status = ? WHERE id = ?"),
  checkOverlap: db.prepare(`SELECT EXISTS (
    SELECT 1 FROM appointments
    WHERE dentist = @dentist AND status != 'cancelled'
      AND starts_at < @end AND starts_at + duration_minutes * 60000 > @start
      AND id != @exclude_id
  ) AS overlaps`),
  insertAudit: db.prepare('INSERT INTO audit_log (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)'),
  listAudit: db.prepare(`SELECT a.id, u.name AS actor, u.role, a.action, a.entity, a.entity_id, a.created_at
    FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT ?`),
  insertPatientFile: db.prepare('INSERT INTO patient_files (id, patient_id, created_by) VALUES (?, ?, ?)'),
  getPatientFile: db.prepare('SELECT id, patient_id FROM patient_files WHERE id = ?'),
  deletePatientFile: db.prepare('DELETE FROM patient_files WHERE id = ?')
};

const PASSWORD_BYTES = 64;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const hashToken = token => createHash('sha256').update(token).digest('hex');
const passwordHash = (password, salt) => scryptSync(password, salt, PASSWORD_BYTES);
const safeUser = row => row && ({ id: row.id, email: row.email, name: row.name, role: row.role });
const inTransaction = db.transaction(fn => fn()).immediate;

export function hasUsers() {
  return Boolean(statements.hasUsers.get().has_users);
}

export function createUser({ email, name, role, password }) {
  const salt = randomBytes(16);
  const result = statements.insertUser.run(email.trim().toLowerCase(), name.trim(), role, salt, passwordHash(password, salt));
  return statements.findUserById.get(result.lastInsertRowid);
}

export function authenticate(email, password) {
  const user = statements.findUserByEmail.get(email.trim().toLowerCase());
  if (!user) {
    passwordHash(password, Buffer.alloc(16));
    return null;
  }
  const actual = passwordHash(password, user.salt);
  return timingSafeEqual(user.password_hash, actual) ? safeUser(user) : null;
}

export function createSession(userId) {
  const token = randomBytes(32).toString('base64url');
  const hashed = hashToken(token);
  const now = Date.now();
  statements.expireSessions.run(now);
  statements.insertSession.run(hashed, userId, now + SESSION_TTL_MS);
  return { token, tokenHash: hashed, expiresAt: now + SESSION_TTL_MS };
}

export function getSession(token) {
  if (!token || token.length > 100) return null;
  const hashed = hashToken(token);
  const user = statements.findSession.get(hashed, Date.now());
  if (!user) return null;
  statements.extendSession.run(Date.now() + SESSION_TTL_MS, hashed);
  return safeUser(user);
}

export function deleteSession(token) {
  if (token) statements.deleteSession.run(hashToken(token));
}

export function addAudit(userId, action, entity, entityId) {
  statements.insertAudit.run(userId, action, entity, entityId);
}

export function listAudit(limit = 100) {
  return statements.listAudit.all(Math.max(1, Math.min(500, limit)));
}

export function listPatients() {
  return statements.listPatients.all();
}

export function createPatient(patient) {
  statements.insertPatient.run(patient);
  return patient.id;
}

export function getPatient(id) {
  return statements.getPatient.get(id);
}

export function listAppointments(from, to) {
  return statements.listAppointments.all({ from: Date.parse(from), to: Date.parse(to) })
    .map(appointment => ({ ...appointment, starts_at: new Date(appointment.starts_at).toISOString() }));
}

export function createAppointment(appointment) {
  return inTransaction(() => {
    const startsAt = Date.parse(appointment.starts_at);
    if (!Number.isFinite(startsAt)) return 'invalid';
    const overlap = statements.checkOverlap.get({
      dentist: appointment.dentist,
      start: startsAt,
      end: startsAt + appointment.duration_minutes * 60000,
      exclude_id: ''
    }).overlaps;
    if (overlap) return 'overlap';
    statements.insertAppointment.run({ ...appointment, starts_at: startsAt });
    return 'created';
  });
}

export function updateAppointmentStatus(id, status) {
  return inTransaction(() => {
    const current = statements.getAppointment.get(id);
    if (!current) return 'missing';
    if (current.status === 'completed' || current.status === 'cancelled') return 'conflict';
    statements.setAppointmentStatus.run(status, id);
    return 'updated';
  });
}

export function storePatientFile(id, patientId, userId) {
  statements.insertPatientFile.run(id, patientId, userId);
}

export function getPatientFile(id) {
  return statements.getPatientFile.get(id);
}

export function removePatientFile(id) {
  statements.deletePatientFile.run(id);
}

export const auditRecord = db.transaction(addAudit);
export function closeDatabase() {
  db.close();
}
