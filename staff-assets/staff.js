const $ = selector => document.querySelector(selector);
const workspace = $('#workspace');
const authCard = $('#authCard');
let currentUser = null;
let patients = [];
let currentTab = 'schedule';

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[char]));
}
function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
function api(path, options = {}) {
  return fetch(path, { credentials:'same-origin', cache:'no-store', ...options }).then(async response => {
    if (response.status === 401) showLogin();
    const body = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.error || `Request failed (${response.status}).`);
    return body;
  });
}
function showMessage(message, isError = false) {
  const element = $('#workspaceMessage');
  element.textContent = message;
  element.className = `message visible${isError?' error':''}`;
  setTimeout(() => { element.className = 'message'; }, 4500);
}
function showLogin() {
  currentUser = null;
  workspace.hidden = true;
  $('#staffActions').hidden = true;
  authCard.hidden = false;
}
function showWorkspace(user) {
  currentUser = user;
  authCard.hidden = true;
  workspace.hidden = false;
  $('#staffActions').hidden = false;
  $('#staffIdentity').textContent = `${user.name} · ${user.role}`;
  $('#greeting').textContent = `Welcome, ${user.name}`;
  $('#auditTab').hidden = user.role !== 'admin';
  $('#todayLabel').textContent = new Intl.DateTimeFormat(undefined, { weekday:'long', day:'numeric', month:'long', year:'numeric' }).format(new Date());
  $('#scheduleDate').value = localDate();
  $('#appointmentDate').value = localDate();
  loadPatients().then(loadAppointments).catch(error => showMessage(error.message, true));
}
async function loadPatients() {
  const result = await api('/api/patients');
  patients = result.patients;
  $('#patientCount').textContent = String(patients.length);
  $('#patientRows').innerHTML = patients.map(patient => `<tr>
    <td><strong>${escapeHtml(patient.first_name)} ${escapeHtml(patient.surname)}</strong></td>
    <td>${escapeHtml(patient.phone)}</td><td>${escapeHtml(patient.email || '—')}</td>
    <td>${escapeHtml(new Date(`${patient.created_at.replace(' ','T')}Z`).toLocaleDateString())}</td>
  </tr>`).join('');
  $('#patientsEmpty').hidden = patients.length > 0;
  $('#appointmentPatient').innerHTML = patients.map(patient =>
    `<option value="${escapeHtml(patient.id)}">${escapeHtml(patient.first_name)} ${escapeHtml(patient.surname)}</option>`
  ).join('');
}
async function loadAppointments() {
  const selected = new Date(`${$('#scheduleDate').value || localDate()}T00:00:00`);
  const from = selected.toISOString();
  selected.setDate(selected.getDate() + 1);
  const to = selected.toISOString();
  const result = await api(`/api/appointments?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
  const appointments = result.appointments;
  $('#appointmentCount').textContent = String(appointments.length);
  $('#appointmentRows').innerHTML = appointments.map(appointment => {
    const time = new Intl.DateTimeFormat(undefined, { hour:'2-digit', minute:'2-digit' }).format(new Date(appointment.starts_at));
    const patientName = `${appointment.first_name} ${appointment.surname}`;
    const actions = appointment.status === 'booked'
      ? `<button class="button" data-status="arrived" data-id="${escapeHtml(appointment.id)}">Arrived</button><button class="button" data-status="cancelled" data-id="${escapeHtml(appointment.id)}">Cancel</button>`
      : appointment.status === 'arrived'
        ? `<button class="button" data-status="completed" data-id="${escapeHtml(appointment.id)}">Complete</button>`
        : '—';
    return `<tr>
      <td>${escapeHtml(time)}</td><td><strong>${escapeHtml(patientName)}</strong></td>
      <td>${escapeHtml(appointment.service)}</td><td>${escapeHtml(appointment.dentist)}</td>
      <td><span class="status status-${escapeHtml(appointment.status)}">${escapeHtml(appointment.status)}</span></td>
      <td><div class="row-actions">${actions}</div></td>
    </tr>`;
  }).join('');
  $('#scheduleEmpty').hidden = appointments.length > 0;
}
async function loadAudit() {
  const result = await api('/api/audit?limit=100');
  $('#auditRows').innerHTML = result.events.map(event => `<tr>
    <td>${escapeHtml(new Date(`${event.created_at.replace(' ','T')}Z`).toLocaleString())}</td>
    <td>${escapeHtml(event.actor || 'Removed staff')}</td><td>${escapeHtml(event.action)}</td>
    <td>${escapeHtml(event.entity)}</td><td>${escapeHtml(event.entity_id)}</td>
  </tr>`).join('');
}
function setTab(tab) {
  if (tab === 'audit' && currentUser?.role !== 'admin') return;
  currentTab = tab;
  document.querySelectorAll('.tab').forEach(button => button.classList.toggle('active', button.dataset.tab === tab));
  $('#scheduleView').hidden = tab !== 'schedule';
  $('#patientsView').hidden = tab !== 'patients';
  $('#auditView').hidden = tab !== 'audit';
  if (tab === 'patients') loadPatients().catch(error => showMessage(error.message, true));
  if (tab === 'schedule') Promise.all([loadPatients(), loadAppointments()]).catch(error => showMessage(error.message, true));
  if (tab === 'audit') loadAudit().catch(error => showMessage(error.message, true));
}

$('#loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  $('#loginError').textContent = '';
  const form = new FormData(event.currentTarget);
  try {
    const result = await api('/api/auth/login', {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify({ email:form.get('email'), password:form.get('password') })
    });
    event.currentTarget.reset();
    showWorkspace(result.user);
  } catch (error) {
    $('#loginError').textContent = error.message;
  }
});

$('#signOut').addEventListener('click', async () => {
  try { await api('/api/auth/logout', { method:'POST' }); }
  catch (error) { showMessage(error.message, true); }
  showLogin();
});

document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => setTab(button.dataset.tab)));
$('#scheduleDate').addEventListener('change', () => loadAppointments().catch(error => showMessage(error.message, true)));
$('#refreshSchedule').addEventListener('click', () => Promise.all([loadPatients(), loadAppointments()]).catch(error => showMessage(error.message, true)));
$('#refreshAudit').addEventListener('click', () => loadAudit().catch(error => showMessage(error.message, true)));

$('#showAppointmentForm').addEventListener('click', () => {
  setTab('schedule');
  $('#appointmentForm').hidden = false;
  $('#appointmentForm').scrollIntoView({ behavior:'smooth', block:'start' });
});
document.querySelectorAll('[data-close-form]').forEach(button => button.addEventListener('click', () => {
  $('#appointmentForm').hidden = true;
}));

$('#appointmentService').addEventListener('change', event => {
  $('#appointmentDuration').value = event.target.selectedOptions[0].dataset.duration;
});

$('#patientForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    const result = await api('/api/patients', {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify(Object.fromEntries(form.entries()))
    });
    event.currentTarget.reset();
    showMessage(`Patient ${result.patient.first_name} ${result.patient.surname} added.`);
    await loadPatients();
  } catch (error) { showMessage(error.message, true); }
});

$('#appointmentForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const date = String(form.get('date'));
  const time = String(form.get('time'));
  const localStart = new Date(`${date}T${time}:00`);
  if (Number.isNaN(localStart.getTime())) {
    showMessage('Enter a valid appointment date and time.', true);
    return;
  }
  const appointment = {
    patient_id:form.get('patient_id'),
    starts_at:localStart.toISOString(),
    duration_minutes:Number(form.get('duration_minutes')),
    service:form.get('service'),
    dentist:form.get('dentist'),
    notes:form.get('notes')
  };
  try {
    await api('/api/appointments', {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify(appointment)
    });
    $('#scheduleDate').value = date;
    event.currentTarget.reset();
    $('#appointmentDate').value = date;
    $('#appointmentDuration').value = $('#appointmentService').selectedOptions[0].dataset.duration;
    $('#appointmentForm').hidden = true;
    await loadAppointments();
    showMessage('Appointment saved.');
  } catch (error) { showMessage(error.message, true); }
});

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-status]');
  if (!button) return;
  button.disabled = true;
  try {
    await api(`/api/appointments/${encodeURIComponent(button.dataset.id)}/status`, {
      method:'PATCH',
      headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify({ status:button.dataset.status })
    });
    await loadAppointments();
    showMessage(`Appointment marked ${button.dataset.status}.`);
  } catch (error) { button.disabled = false; showMessage(error.message, true); }
});

async function initialise() {
  try {
    const health = await api('/api/health');
    $('#setupHelp').hidden = !health.setupRequired;
    $('#setupMessage').textContent = health.setupRequired
      ? 'Create the first administrator from the server terminal, then sign in here.'
      : 'Use your staff account to access the practice workspace.';
    const result = await api('/api/auth/me');
    showWorkspace(result.user);
  } catch {
    showLogin();
  }
}
initialise();
