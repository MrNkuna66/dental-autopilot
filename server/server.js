/* Dental autopilot note server.
   POST /api/transcribe  audio (multipart field "audio") -> { text }   via ElevenLabs Speech to Text
   POST /api/notes       { transcript, context }      -> note JSON  via the Claude API
   GET  /api/health      which features are configured
   It also serves the demo page, so `npm start` gives you the whole thing on one address.
   Audio is held in memory for the length of the request and never written to disk. */

import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import fs from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addAudit,
  authenticate,
  createAppointment,
  createPatient,
  createSession,
  deleteSession,
  getPatient,
  getPatientFile,
  getSession,
  hasUsers,
  listAppointments,
  listAudit,
  listPatients,
  removePatientFile,
  storePatientFile,
  updateAppointmentStatus
} from './db.js';
import { NOTE_RULES, parseNote } from './prompt.js';

const {
  ANTHROPIC_API_KEY = '',
  ELEVENLABS_API_KEY = '',
  CLAUDE_MODEL = 'claude-sonnet-5-5',
  STT_MODEL = 'scribe_v1',
  STT_LANGUAGE = '',
  ALLOWED_ORIGIN = '',
  FILE_STORAGE = 'off',
  STORAGE_DIR = '',
  HOST = '127.0.0.1',
  PORT = 8787
} = process.env;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILES_DIR = STORAGE_DIR ? path.resolve(STORAGE_DIR) : path.join(ROOT, 'server', 'storage');
const FILES_ON = FILE_STORAGE === 'local';
const SESSION_COOKIE = 'clinic_session';
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LIMIT = 5;
const loginAttempts = new Map();
const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

app.disable('x-powered-by');
app.disable('etag');
app.use(express.json({ limit: '200kb' }));
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'no-referrer');
  res.set('X-Frame-Options', 'DENY');
  next();
});

/* CORS: only needed when the page is hosted elsewhere, such as GitHub Pages. */
app.use((req, res, next) => {
  const origin = req.get('Origin');
  const expectedOrigin = ALLOWED_ORIGIN || `${req.protocol}://${req.get('host')}`;
  if (origin && origin !== expectedOrigin) return res.sendStatus(403);
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !origin) return res.sendStatus(403);
  if (ALLOWED_ORIGIN) {
    res.set('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Headers', 'content-type');
    res.set('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/api/health', (req, res) => {
  res.set('Cache-Control', 'no-store').json({
    ok: true,
    setupRequired: !hasUsers(),
    transcription: Boolean(ELEVENLABS_API_KEY),
    notes: Boolean(ANTHROPIC_API_KEY),
    files: FILES_ON
  });
});

function cookieValue(req, name) {
  const prefix = `${name}=`;
  const raw = req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(prefix));
  if (!raw) return '';
  try { return decodeURIComponent(raw.slice(prefix.length)); } catch { return ''; }
}

function requireAuth(req, res, next) {
  const user = getSession(cookieValue(req, SESSION_COOKIE));
  if (!user) return res.status(401).json({ error: 'Sign in to continue.' });
  req.user = user;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Your staff role does not allow this action.' });
    next();
  };
}

function audit(req, action, entity, id) {
  addAudit(req.user.id, action, entity, id);
}

function limitLoginAttempts(req, res, next) {
  const key = req.ip;
  const now = Date.now();
  const current = loginAttempts.get(key);
  if (!current || current.resetAt <= now) {
    loginAttempts.set(key, { count: 0, resetAt: now + LOGIN_WINDOW_MS });
  }
  const attempts = loginAttempts.get(key);
  if (attempts.count >= LOGIN_LIMIT) {
    res.set('Retry-After', String(Math.ceil((attempts.resetAt - now) / 1000)));
    return res.status(429).json({ error: 'Too many sign-in attempts. Try again later.' });
  }
  req.loginAttempts = attempts;
  next();
}

const publicUser = user => ({ id: user.id, email: user.email, name: user.name, role: user.role });
const secureCookie = process.env.NODE_ENV === 'production' ? '; Secure' : '';

app.post('/api/auth/login', limitLoginAttempts, (req, res) => {
  const email = String(req.body?.email || '').trim();
  const password = String(req.body?.password || '');
  if (email.length > 254 || password.length > 256) {
    req.loginAttempts.count += 1;
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }
  const user = authenticate(email, password);
  if (!user) {
    req.loginAttempts.count += 1;
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }
  loginAttempts.delete(req.ip);
  const session = createSession(user.id);
  addAudit(user.id, 'auth.login', 'session', session.tokenHash);
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${encodeURIComponent(session.token)}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=43200${secureCookie}`);
  res.set('Cache-Control', 'no-store').json({ user: publicUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.set('Cache-Control', 'no-store').json({ user: publicUser(req.user) });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  const token = cookieValue(req, SESSION_COOKIE);
  deleteSession(token);
  audit(req, 'auth.logout', 'session', 'current');
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0${secureCookie}`);
  res.sendStatus(204);
});

app.get('/api/patients', requireAuth, (req, res) => {
  audit(req, 'patient.list', 'patient', 'all');
  res.set('Cache-Control', 'no-store').json({ patients: listPatients() });
});

app.post('/api/patients', requireAuth, (req, res) => {
  const fields = ['first_name', 'surname', 'phone', 'email'];
  const patient = Object.fromEntries(fields.map(field => [field, String(req.body?.[field] || '').trim()]));
  if (!patient.first_name || !patient.surname || !patient.phone) {
    return res.status(400).json({ error: 'First name, surname and phone number are required.' });
  }
  if (patient.first_name.length > 100 || patient.surname.length > 100 || patient.phone.length > 40 || patient.email.length > 254) {
    return res.status(400).json({ error: 'One or more patient fields are too long.' });
  }
  if (patient.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patient.email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  patient.id = `PT-${randomBytes(8).toString('hex')}`;
  patient.created_by = req.user.id;
  createPatient(patient);
  audit(req, 'patient.create', 'patient', patient.id);
  res.status(201).set('Cache-Control', 'no-store').json({
    patient: { id: patient.id, first_name: patient.first_name, surname: patient.surname, phone: patient.phone, email: patient.email }
  });
});

app.get('/api/appointments', requireAuth, (req, res) => {
  const from = String(req.query.from || '');
  const to = String(req.query.to || '');
  const start = Date.parse(from);
  const end = Date.parse(to);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end || end - start > 31 * 86400000) {
    return res.status(400).json({ error: 'Provide a valid date range no longer than 31 days.' });
  }
  audit(req, 'appointment.list', 'appointment', 'range');
  res.set('Cache-Control', 'no-store').json({ appointments: listAppointments(from, to) });
});

app.post('/api/appointments', requireAuth, (req, res) => {
  const patientId = String(req.body?.patient_id || '');
  const startsAt = String(req.body?.starts_at || '');
  const duration = Number(req.body?.duration_minutes);
  const service = String(req.body?.service || '').trim();
  const dentist = String(req.body?.dentist || '').trim();
  const notes = String(req.body?.notes || '').trim();
  const startTime = Date.parse(startsAt);
  if (!getPatient(patientId)) return res.status(400).json({ error: 'Choose a patient from the patient list.' });
  if (!Number.isFinite(startTime) || !/[zZ]|[+-]\d{2}:\d{2}$/.test(startsAt)) {
    return res.status(400).json({ error: 'Appointment time must include a valid time zone.' });
  }
  if (!Number.isInteger(duration) || duration < 10 || duration > 240) {
    return res.status(400).json({ error: 'Appointment duration must be between 10 and 240 minutes.' });
  }
  if (!service || service.length > 120 || !dentist || dentist.length > 120 || notes.length > 1000) {
    return res.status(400).json({ error: 'Check the appointment details and try again.' });
  }
  const id = `AP-${randomBytes(8).toString('hex')}`;
  const result = createAppointment({
    id,
    patient_id: patientId,
    starts_at: new Date(startTime).toISOString(),
    duration_minutes: duration,
    service,
    dentist,
    notes,
    created_by: req.user.id
  });
  if (result === 'overlap') return res.status(409).json({ error: 'That dentist already has an appointment during this time.' });
  if (result !== 'created') return res.status(400).json({ error: 'The appointment time is invalid.' });
  audit(req, 'appointment.create', 'appointment', id);
  res.status(201).set('Cache-Control', 'no-store').json({ id });
});

app.patch('/api/appointments/:id/status', requireAuth, (req, res) => {
  const status = String(req.body?.status || '');
  if (!['arrived', 'completed', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Choose arrived, completed or cancelled.' });
  }
  const result = updateAppointmentStatus(req.params.id, status);
  if (result === 'missing') return res.status(404).json({ error: 'Appointment not found.' });
  if (result === 'conflict') return res.status(409).json({ error: 'A completed or cancelled appointment cannot be changed.' });
  audit(req, `appointment.${status}`, 'appointment', req.params.id);
  res.sendStatus(204);
});

app.get('/api/audit', requireAuth, requireRole('admin'), (req, res) => {
  res.set('Cache-Control', 'no-store').json({ events: listAudit(Number(req.query.limit) || 100) });
});

app.post('/api/files', requireAuth, requireRole('admin', 'dentist'), upload.single('file'), async (req, res) => {
  if (!FILES_ON) return res.status(503).json({ error: 'File storage is off. Set FILE_STORAGE=local in server/.env.' });
  const file = req.file;
  if (!file || !file.size) return res.status(400).json({ error: 'No file was received.' });
  const patientId = String(req.body?.patient_id || '');
  if (!getPatient(patientId)) return res.status(400).json({ error: 'Choose a valid patient for this file.' });
  if (file.mimetype !== 'application/pdf' || file.buffer.subarray(0, 4).toString() !== '%PDF') {
    return res.status(415).json({ error: 'Only PDF patient files can be stored.' });
  }
  if (file.size > 10 * 1024 * 1024) return res.status(413).json({ error: 'The file is larger than 10 MB.' });

  try {
    await fs.mkdir(FILES_DIR, { recursive: true });
    const id = randomBytes(24).toString('hex');
    const storedPath = path.join(FILES_DIR, `${id}.pdf`);
    await fs.writeFile(storedPath, file.buffer, { flag: 'wx', mode: 0o600 });
    try {
      storePatientFile(id, patientId, req.user.id);
      audit(req, 'patient_file.create', 'patient_file', id);
    } catch (error) {
      await fs.unlink(storedPath).catch(() => {});
      throw error;
    }
    res.status(201).json({ id, url: `/api/files/${id}` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'The file could not be stored.' });
  }
});

app.get('/api/files/:id', requireAuth, requireRole('admin', 'dentist'), async (req, res) => {
  const { id } = req.params;
  if (!FILES_ON || !/^[a-f0-9]{48}$/.test(id)) return res.sendStatus(404);
  const record = getPatientFile(id);
  if (!record) return res.sendStatus(404);
  try {
    const file = await fs.readFile(path.join(FILES_DIR, `${id}.pdf`));
    audit(req, 'patient_file.read', 'patient_file', id);
    res.set('Cache-Control', 'no-store');
    res.type('application/pdf').send(file);
  } catch (error) {
    if (error.code === 'ENOENT') return res.sendStatus(404);
    throw error;
  }
});

app.post('/api/transcribe', requireAuth, requireRole('admin', 'dentist'), upload.single('audio'), async (req, res) => {
  if (!ELEVENLABS_API_KEY) return res.status(503).json({ error: 'Transcription is not set up. Add ELEVENLABS_API_KEY to server/.env.' });
  if (req.body?.dictation_consent !== 'true') return res.status(403).json({ error: 'Recorded dictation requires patient consent.' });
  if (!req.file || !req.file.size) return res.status(400).json({ error: 'No audio was received.' });
  try {
    const form = new FormData();
    form.append('model_id', STT_MODEL);
    if (STT_LANGUAGE) form.append('language_code', STT_LANGUAGE);
    form.append('file', new Blob([req.file.buffer], { type: req.file.mimetype || 'audio/webm' }), 'dictation.webm');
    const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST',
      headers: { 'xi-api-key': ELEVENLABS_API_KEY },
      body: form
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error('ElevenLabs error', r.status, j);
      return res.status(502).json({ error: 'Transcription failed. Check the ElevenLabs key and model in server/.env.' });
    }
    res.json({ text: String(j.text || '').trim() });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'Could not reach the transcription service.' });
  }
});

app.post('/api/notes', requireAuth, requireRole('admin', 'dentist'), async (req, res) => {
  if (!ANTHROPIC_API_KEY) return res.status(503).json({ error: 'Note writing is not set up. Add ANTHROPIC_API_KEY to server/.env.' });
  const transcript = String(req.body?.transcript || '').trim().slice(0, 8000);
  if (!transcript) return res.status(400).json({ error: 'The dictation is empty.' });
  const context = req.body?.context && typeof req.body.context === 'object' ? req.body.context : {};
  if (context.dictation_consent !== true) return res.status(403).json({ error: 'AI note writing requires patient dictation consent.' });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 1500,
        system: NOTE_RULES,
        messages: [{
          role: 'user',
          content: `Check-in context:\n${JSON.stringify(context).slice(0, 6000)}\n\nDictation:\n"""${transcript}"""`
        }]
      })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error('Claude API error', r.status, j?.error?.message);
      return res.status(502).json({ error: 'The AI service returned an error. Check the Anthropic key and model in server/.env.' });
    }
    const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    res.json(parseNote(text));
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: e.message === 'no-json' ? 'The AI reply was not a note. Try again.' : 'Could not reach the AI service.' });
  }
});

/* Serve only the demo's public files, never this folder (it holds .env). */
app.get('/', async (req, res) => {
  res.type('html').send(await fs.readFile(path.join(ROOT, 'index.html'), 'utf8'));
});
app.get('/staff', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.set('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  res.type('html').send(await fs.readFile(path.join(ROOT, 'staff.html'), 'utf8'));
});
app.use('/css', express.static(path.join(ROOT, 'css')));
app.use('/js', express.static(path.join(ROOT, 'js')));
app.use('/staff-assets', express.static(path.join(ROOT, 'staff-assets')));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof multer.MulterError) {
    return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: 'The upload could not be accepted.' });
  }
  console.error(error);
  res.status(500).json({ error: 'The request could not be completed.' });
});

app.listen(PORT, HOST, () => {
  console.log(`Dental autopilot running at http://localhost:${PORT}`);
  console.log(`Transcription: ${ELEVENLABS_API_KEY ? 'on' : 'off (no ELEVENLABS_API_KEY)'} · Note writing: ${ANTHROPIC_API_KEY ? 'on' : 'off (no ANTHROPIC_API_KEY)'} · Patient files: ${FILES_ON ? `stored in ${FILES_DIR}` : 'off'}`);
});
