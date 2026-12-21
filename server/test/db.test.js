import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';

const dataDir = await mkdtemp(path.join(tmpdir(), 'dental-clinic-test-'));
process.env.DATA_DIR = dataDir;
const store = await import('../db.js');

after(async () => {
  store.closeDatabase();
  await rm(dataDir, { recursive:true, force:true });
});

test('staff passwords and sessions are verified without storing raw session tokens', () => {
  const admin = store.createUser({
    email:'admin@example.test',
    name:'Clinic Admin',
    role:'admin',
    password:'test-only-password-123'
  });
  assert.equal(admin.role, 'admin');
  assert.equal(store.authenticate('ADMIN@example.test', 'wrong-password'), null);
  const authenticated = store.authenticate('admin@example.test', 'test-only-password-123');
  assert.equal(authenticated.id, admin.id);

  const session = store.createSession(admin.id);
  assert.ok(session.token);
  assert.ok(session.tokenHash);
  assert.deepEqual(store.getSession(session.token), authenticated);
  assert.equal(store.getSession('not-a-session'), null);
  store.deleteSession(session.token);
  assert.equal(store.getSession(session.token), null);
});

test('appointments reject overlapping dentist time and permit the slot after cancellation', () => {
  const admin = store.authenticate('admin@example.test', 'test-only-password-123');
  const patientId = 'PT-test-patient';
  store.createPatient({
    id:patientId,
    first_name:'Sample',
    surname:'Patient',
    phone:'+27000000000',
    email:'',
    created_by:admin.id
  });

  const start = new Date(Date.now() + 2 * 86400000);
  start.setMinutes(0, 0, 0);
  const startsAt = start.toISOString();
  const appointment = {
    id:'AP-first',
    patient_id:patientId,
    starts_at:startsAt,
    duration_minutes:45,
    service:'Check-up',
    dentist:'Dr Example',
    notes:'',
    created_by:admin.id
  };
  assert.equal(store.createAppointment(appointment), 'created');
  assert.equal(store.createAppointment({ ...appointment, id:'AP-overlap', starts_at:new Date(start.getTime()+15*60000).toISOString() }), 'overlap');

  const from = new Date(start.getTime()-60000).toISOString();
  const to = new Date(start.getTime()+86400000).toISOString();
  assert.equal(store.listAppointments(from,to).length, 1);
  assert.equal(store.updateAppointmentStatus('AP-first','cancelled'), 'updated');
  assert.equal(store.createAppointment({ ...appointment, id:'AP-after-cancel' }), 'created');
});
