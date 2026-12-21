# Dental autopilot

An interactive demo of an AI practice assistant for dental clinics. It shows how one system can run a practice's patient communication over WhatsApp, replace paper forms with an iPad check-in, and give the owner a live dashboard.

The **Staff portal** (`/staff`) is an early local MVP with password sign-in, role-based endpoint access, a persistent patient directory and appointment schedule, overlap checks, and an audit log. It does not connect to a real WhatsApp provider, calendar, claims service, or practice-management system. Do not enter real patient information until a clinic has selected and configured managed hosting with encryption at rest, backups, access monitoring, and reviewed POPIA controls.

The demo follows one new patient from an Instagram ad to her first visit, then shows six add-on features. The scene picker is the upper dental arch: each tooth (FDI numbers 16 to 27) is one scene. A patient's phone, the reception iPad, the practice calendar and dashboard update together.

> All patients, prices, schemes and figures in this demo are sample data.

## What it demonstrates

**Core flow**

| # | Tooth | Scene | What happens |
|---|---|---|---|
| 1 | 16 | Lead | An Instagram Click-to-WhatsApp lead gets an instant reply, the consultation price and a POPIA consent request |
| 2 | 15 | Booking | The patient books herself in; the calendar, patient file and tags update; the intake form is sent |
| 3 | 14 | Reminder | A 48-hour reminder with one-tap confirm, move or cancel |
| 4 | 13 | Cancellation | A cancelled slot is offered to the waitlist and refilled; the owner is alerted |
| 5 | 12 | Check-in | The patient completes the full patient file on the iPad and signs at the bottom; the PDF is stored and can be printed (interactive) |
| 6 | 11 | Chairside | Medical flags appear in red on the dentist's screen; signed forms are filed to the record |
| 7 | 21 | Follow-up | The treatment plan, a one-time review request, a quote follow-up and a birthday message |

**Add-ons**

| # | Tooth | Scene | What happens |
|---|---|---|---|
| 8 | 22 | Missed call | A missed call gets a WhatsApp text-back, emergency screening and a booking |
| 9 | 23 | Medical aid | A patient-portion estimate, a pre-authorisation request and claim tracking with rejection alerts |
| 10 | 24 | Lab cases | Lab due dates are tracked; a late lab case moves the patient's fitting automatically |
| 11 | 25 | Marketing | Enquiries tracked from source to accepted treatment, with cost per patient and a weekly WhatsApp brief |
| 12 | 26 | Clinical notes | The dentist dictates by voice; AI writes a draft note, a quote and claim lines, saved only after approval |
| 13 | 27 | Calendar | Daily booked counts and free gaps for the practice; a patient booking page that shows only free times that fit the treatment |

## Run it locally

No build step and no dependencies. Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
# or
python3 -m http.server 8000
```

Keyboard: the left and right arrow keys move between scenes.

The server needs Node 20 or newer. From the project root, run `npm run install:server`, then create the first staff account using a hidden password prompt: `npm run create-user -- admin@example.com "Practice Admin"`. Start the app with `npm start` and open `/staff`. Add staff accounts with `npm run create-user -- staff@example.com "Staff Name" dentist` (roles: `admin`, `dentist`, or `reception`). The SQLite database is stored under `server/storage/` by default; `DATA_DIR` can point to a different directory.

## Publish on GitHub Pages

1. Create a new repository on GitHub, for example `dental-autopilot`.
2. Push this folder:
   ```bash
   git init
   git add .
   git commit -m "Dental autopilot demo"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/dental-autopilot.git
   git push -u origin main
   ```
3. On GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**.
4. The included workflow (`.github/workflows/pages.yml`) deploys only the sample demo on every push to `main`. The static site appears at `https://YOUR-USERNAME.github.io/dental-autopilot/`; the staff portal is not part of that deployment.

## Patient file, storage and printing

At check-in (scene 5) the patient completes a full registration on the iPad: personal details, account and medical aid, emergency contact and family doctor, medical history, dental history and consent, with a declaration and signature at the bottom. Fields already known from WhatsApp and the ID scan are filled in. First names, surname, cell number, treatment consent, privacy consent and the signature are required.

When the patient signs:

1. The system makes a signed PDF of the file (with [jsPDF](https://github.com/parallax/jsPDF), loaded from cdnjs).
2. It stores the PDF only when server file storage is explicitly enabled and the caller has the required staff access:
   - inside Claude: in the artifact's cloud storage
   - with `FILE_STORAGE=local`: on the practice server (`POST /api/files`, saved under `server/storage/`)
   - otherwise: in the browser tab only, and the page says so
3. Reception can print it for the physical file (**Print for the physical file**) or download the PDF. Inside Claude, where the print dialog is blocked, the button downloads the PDF to print instead.

The form is defined in `PF_FORM` in `js/data.js`, so you can add or remove fields to match the practice's own paper form.

**Before real patient files:** local SQLite and optional PDF storage are prototype-only and are not encrypted at rest. Select an approved managed database/object store in a suitable South African region, configure encryption and backups, and have a compliance adviser approve access, retention, recovery, and privacy controls before go-live.

## Calendar and online booking

- The **Calendar** tab shows the week: patients booked per day, how full each day is, free 30-minute slots, and the day's list with free gaps marked.
- The **Patient booking page** lets a patient choose a treatment, then shows only the days and times where that treatment fits around existing bookings and lunch. A booking appears on the demo calendar and a WhatsApp confirmation is simulated; neither is connected to a live calendar or messaging service.
- The WhatsApp assistant offers the same free times, read from the calendar.

Opening hours, lunch and existing bookings are `WEEK`, `LUNCH` and `DAY_BOOKINGS` in `js/data.js`; bookable treatments and their lengths are `SERVICES`. In a live build these come from the practice's calendar or practice management software.

## AI voice notes

Scene 12 has a working voice note-taker. The dentist presses **Dictate** and speaks (or types). Then **Write the note with AI** turns the dictation into a structured draft:

- reason for visit, findings, medical alerts and plan
- a quote that uses the practice's own price list (`PRICE_LIST` in `js/data.js`)
- claim lines for the dentist to confirm
- follow-up, and anything a complete note still needs

Nothing is saved until the dentist presses **Approve**. If the patient did not give dictation consent at check-in, the microphone and the note writer stay off.

### How it chooses its engines

| Where the page runs | Dictation | Note writing |
|---|---|---|
| Inside Claude (the published artifact) | Claude's dictation | Claude |
| With the note server running | Audio is recorded, then transcribed by ElevenLabs Speech to Text | The Claude API |
| GitHub Pages without a server | The browser's own speech recognition (Chrome, Edge) | Off; the sample note is shown |

### Run the note server

Requires Node 20 or newer, an [Anthropic API key](https://console.anthropic.com) and, for transcription, an [ElevenLabs API key](https://elevenlabs.io).

```bash
cp server/.env.example server/.env  # add optional service keys
npm run install:server
npm start                            # open http://localhost:8787
```

The server also serves the demo and `/staff`. Transcription and AI note writing remain disabled until their API keys are configured. Those endpoints additionally require a signed-in dentist or admin and explicit dictation consent.

Keep the staff page and API on the same origin. For a trusted HTTPS reverse proxy, set `ALLOWED_ORIGIN` to the exact public origin and configure `HOST=0.0.0.0` only on a protected service network. **Do not expose this prototype to the public internet or use real patient information:** authentication and role checks are an MVP foundation, not a production security review; local SQLite is unencrypted and external clinic services are not integrated.

The authenticated staff API provides `GET /api/patients`, `POST /api/patients`, `GET /api/appointments`, `POST /api/appointments`, appointment status updates, and administrator-only `GET /api/audit`. `GET /api/health` reports service configuration. `POST /api/transcribe` and `POST /api/notes` require a signed-in dentist or admin and recorded dictation consent. Patient PDF storage is disabled by default; when explicitly enabled, `POST /api/files` (multipart field `file`, PDF only) and `GET /api/files/:id` require a signed-in dentist or admin.

### Privacy and POPIA

Dictation contains health information, which POPIA treats as special personal information.

- The server keeps audio in memory only for the length of the request and never writes it to disk. Transcripts are not stored by the server.
- ElevenLabs and Anthropic act as operators for the practice, and their processing happens outside South Africa. Before using real patient data, sign their data processing terms, record the cross-border transfer basis, and name the practice's information officer.
- Browser speech recognition in Chrome sends audio to Google's speech service. For real patients, use the note server instead.
- Keep the dictation consent line in the check-in form (`CONS` in `js/data.js`).

## Make it yours

| To change | Edit |
|---|---|
| Scene titles, descriptions and which tooth each sits on | `STEPS` in `js/data.js` |
| WhatsApp conversations | `MSGS` in `js/data.js` |
| iPad check-in details, health questions and consent wording | `CHECKIN`, `MEDQ`, `CONS` in `js/data.js` |
| Dashboard rows: activity, missed calls, claims, lab cases, marketing | `FEED`, `CALLS`, `CLAIMS`, `LAB`, `MKT` in `js/data.js` |
| Colours and fonts | the tokens at the top of `css/styles.css` |
| Practice name | search and replace `Bright Dental Studio` and `Dr Mokoena` across the project |

## Project structure

```
index.html                  page structure
css/styles.css              design tokens, light and dark themes, layout
js/config.js                address of the optional note server
js/data.js                  all demo content (edit this first)
js/app.js                   scene engine: arch, phone, iPad, dashboard, voice notes
server/server.js            practice server: transcription, AI notes, patient file storage
server/prompt.js            the note writer's instructions
server/.env.example         settings and API keys template
.github/workflows/pages.yml GitHub Pages deployment
```

## From demo to product

The demo runs entirely in the browser. A live build would add:

- **Messaging:** WhatsApp Business Platform (Cloud API), with Meta-approved templates for any message the practice sends first
- **Social:** Meta Graph API for Instagram and Messenger DMs, Click-to-WhatsApp ads and lead forms
- **AI:** a language model with a knowledge base of the practice's services, prices, policies and tone, with handover to staff when unsure
- **Core:** a patient database and CRM, a scheduling engine and a job queue for reminders, recalls and follow-ups
- **Integrations:** Google Calendar or the practice management software, medical aid claims switching, payment links and the Google review link
- **Compliance:** POPIA consent records, encryption, role-based access, audit logs, South African hosting, and HPCSA-compliant wording for reviews and promotions, confirmed by a compliance adviser before launch

## Licence

MIT. See [LICENSE](LICENSE).
