/* Demo content for Dental autopilot.
   Edit names, prices, messages and dashboard rows here. Everything is sample data.
   Each scene sits on one tooth of the upper arch, numbered by the FDI chart (16 to 26). */

const STEPS=[
 {k:'Lead',tooth:16,conv:'naledi',t:'A stranger taps your Instagram ad',x:'Naledi taps a Click-to-WhatsApp ad. She is not in the patient book, so the assistant answers within seconds in the owner\'s voice, quotes the consultation fee and asks for consent before saving anything.'},
 {k:'Booking',tooth:15,conv:'naledi',t:'She books herself in, no phone call',x:'Naledi picks a time. The booking lands in the practice calendar with the right dentist and duration, a patient file is created and tagged, and the medical form goes to her phone.'},
 {k:'Reminder',tooth:14,conv:'naledi',t:'Two days before, the system reminds her',x:'A reminder goes out 48 hours ahead with one-tap replies. A reply of 3 cancels and frees the slot without anyone at reception lifting a finger.'},
 {k:'Cancellation',tooth:13,conv:'marcus',t:'Another patient cancels and the slot refills',x:'Marcus cancels by WhatsApp. The system releases his slot, offers it to the waitlist, rebooks Marcus for his next implant stage and tells the owner how many patients are left.'},
 {k:'Check-in',tooth:12,conv:'naledi',t:'Naledi opens her patient file on the iPad',x:'She scans the QR code and completes the full registration: personal details, medical aid, emergency contact, medical and dental history and consent. She signs at the bottom. The signed file is stored in cloud storage, and reception can print a copy for the physical file.'},
 {k:'Chairside',tooth:11,conv:'naledi',t:'The dentist sees every flag before the chair',x:'The moment she submits, the dashboard shows her as arrived and lights up any medical flags in red. Signed forms are filed to her record automatically.'},
 {k:'Follow-up',tooth:21,conv:'naledi',t:'After the visit, the system keeps working',x:'The treatment plan goes to her phone. The system asks for a review once, chases the unsigned quote, queues her birthday message and counts the money it brought back.'},
 {k:'Missed call',tooth:22,conv:'caller',t:'A missed call becomes a booking',x:'A patient rings while everyone is busy. Within seconds the system texts them on WhatsApp, finds out what they need, checks for emergency signs and books the next suitable slot.'},
 {k:'Medical aid',tooth:23,conv:'karabo',t:'Patients see their portion before they commit',x:'Karabo asks what the medical aid covers. The assistant sends an estimate and requests pre-authorisation. The Medical aid tab tracks every claim and catches rejections the same day.'},
 {k:'Lab cases',tooth:24,conv:'johan',t:'Lab delays no longer waste chair time',x:'Every lab case is recorded with a due date. When the lab slips, the patient\'s fitting moves automatically, the patient is told and the old slot goes to the waitlist.'},
 {k:'Marketing',tooth:25,conv:'owner',t:'The owner sees which ads bring paying patients',x:'Every enquiry is tagged with where it came from and followed to a booking, a visit and an accepted treatment. The owner gets a weekly brief on WhatsApp and a dashboard.'},
 {k:'Clinical notes',tooth:26,conv:'dr',t:'The dentist talks, the note writes itself',x:'Dr Mokoena dictates after the consultation. AI turns the dictation into a clinical note, a quote from the practice price list and claim lines. Press Dictate to try it with your own voice. Nothing is saved until the dentist approves.'},
 {k:'Calendar',tooth:27,conv:'thandi',t:'Patients pick a free slot, the calendar fills itself',x:'The Calendar tab shows how many patients are booked each day and where the gaps are. Patients see only the free times that fit the treatment they need, and book in a few taps. Try it on the patient booking page.'}
];
const CORE_SCENES=7;

const CONV={naledi:"Naledi Dlamini's phone",marcus:"Marcus Pillay's phone",caller:"Caller's phone · 071 555 0188",karabo:"Karabo Mthembu's phone",johan:"Johan Pretorius's phone",owner:"Dr Mokoena's phone · weekly brief",dr:"Dr Mokoena's phone · voice note",thandi:"Thandi Mahlangu's phone"};

/* f: in = patient, out = practice, sys = date line, doc = attachment, qr = check-in code, voice = voice note */
const MSGS=[
 {s:1,c:'naledi',f:'sys',t:'Instagram ad · Click-to-WhatsApp · Mon 14 Dec'},
 {s:1,c:'naledi',f:'in',t:'Hi, do you fit ceramic braces? What does it cost and can I see someone this week?',tm:'08:12'},
 {s:1,c:'naledi',f:'out',t:'Hi Naledi, thanks for getting in touch with Bright Dental Studio. Yes, Dr Mokoena fits ceramic braces and clear aligners. A braces consultation takes 45 minutes and costs R650, X-ray included.',tm:'08:12'},
 {s:1,c:'naledi',f:'out',t:'Before I book you in, may I save your details so we can send reminders here? Reply YES to accept our privacy notice.',tm:'08:12'},
 {s:1,c:'naledi',f:'in',t:'YES',tm:'08:13'},
 {s:1,c:'naledi',f:'out',t:'Thank you. These times are open: Wed 16 Dec 09:00, Thu 17 Dec 14:30, Fri 18 Dec 10:15.',tm:'08:13'},
 {s:2,c:'naledi',f:'in',t:'Thursday 14:30 please',tm:'08:14'},
 {s:2,c:'naledi',f:'out',t:'Booked: Thursday 17 Dec at 14:30, braces consultation with Dr Mokoena (45 min). Here is a short medical form. Fill it in now or on our iPad when you arrive.',tm:'08:14'},
 {s:2,c:'naledi',f:'doc',t:'Medical history form',sub:'About 2 minutes'},
 {s:3,c:'naledi',f:'sys',t:'Tue 15 Dec · 14:30 · 48 hours before'},
 {s:3,c:'naledi',f:'out',t:'Reminder: your braces consultation with Dr Mokoena is on Thursday 17 Dec at 14:30. Reply 1 to confirm, 2 to move it, 3 to cancel.',tm:'14:30'},
 {s:3,c:'naledi',f:'in',t:'1',tm:'14:41'},
 {s:3,c:'naledi',f:'out',t:'Confirmed. See you on Thursday.',tm:'14:41'},
 {s:4,c:'marcus',f:'sys',t:'Wed 16 Dec'},
 {s:4,c:'marcus',f:'in',t:'Hi, sorry, I can\'t make tomorrow 11:30 anymore. Please cancel.',tm:'16:40'},
 {s:4,c:'marcus',f:'out',t:'No problem Marcus, Thursday 11:30 is cancelled. Your implant stage 2 still needs a date. Would Tuesday 22 Dec at 10:00 suit you?',tm:'16:40'},
 {s:4,c:'marcus',f:'in',t:'Yes please',tm:'16:42'},
 {s:4,c:'marcus',f:'out',t:'Done. Tuesday 22 Dec at 10:00 is booked. I\'ll remind you on Sunday.',tm:'16:42'},
 {s:5,c:'naledi',f:'sys',t:'Thu 17 Dec · 13:30'},
 {s:5,c:'naledi',f:'out',t:'See you at 14:30 today. Show this code on the reception iPad to check in. Your details are already saved, so it takes about a minute.',tm:'13:30'},
 {s:5,c:'naledi',f:'qr'},
 {s:7,c:'naledi',f:'sys',t:'Thu 17 Dec · 15:25'},
 {s:7,c:'naledi',f:'out',t:'Thank you for visiting today, Naledi. Your ceramic braces treatment plan is attached. Reply here with any questions.',tm:'15:25'},
 {s:7,c:'naledi',f:'doc',t:'Treatment plan: ceramic braces',sub:'R28 500 or R1 190 a month · awaiting signature'},
 {s:7,c:'naledi',f:'sys',t:'Fri 18 Dec · 09:00'},
 {s:7,c:'naledi',f:'out',t:'Hi Naledi, how are you feeling after yesterday? If you have a minute, you can rate your visit here: [review link]. We only ask once.',tm:'09:00'},
 {s:7,c:'naledi',f:'sys',t:'Sat 19 Dec · 09:00'},
 {s:7,c:'naledi',f:'out',t:'Hi Naledi, any questions about the treatment plan? I can book a call with Dr Mokoena or send the monthly option again.',tm:'09:00'},
 {s:7,c:'naledi',f:'sys',t:'3 February'},
 {s:7,c:'naledi',f:'out',t:'Happy birthday Naledi! From everyone at Bright Dental Studio. 🎂',tm:'08:00'},
 {s:8,c:'caller',f:'sys',t:'Missed call · Fri 18 Dec · 08:47'},
 {s:8,c:'caller',f:'out',t:'Hi, sorry we missed your call to Bright Dental Studio. How can we help? Reply here and we will sort it out now.',tm:'08:47'},
 {s:8,c:'caller',f:'in',t:'Hi, I have had a toothache since last night',tm:'08:49'},
 {s:8,c:'caller',f:'out',t:'Sorry to hear that. Do you have swelling in your face or jaw, a fever, or trouble swallowing or breathing? Reply YES or NO.',tm:'08:49'},
 {s:8,c:'caller',f:'in',t:'No, just pain',tm:'08:50'},
 {s:8,c:'caller',f:'out',t:'Thank you. Dr Mokoena can see you today at 12:15 for an emergency visit. Shall I book it?',tm:'08:50'},
 {s:8,c:'caller',f:'in',t:'Yes please',tm:'08:51'},
 {s:8,c:'caller',f:'out',t:'Booked for 12:15 today. Please reply with your full name. If swelling starts, or you get a fever or trouble swallowing or breathing, call 012 555 0100 or go to the nearest emergency unit.',tm:'08:51'},
 {s:9,c:'karabo',f:'sys',t:'Wed 16 Dec'},
 {s:9,c:'karabo',f:'doc',t:'Treatment plan: implant',sub:'R17 000 · awaiting signature'},
 {s:9,c:'karabo',f:'in',t:'Will my medical aid pay for this?',tm:'11:03'},
 {s:9,c:'karabo',f:'out',t:'Based on your Sample Health plan, implants are covered up to about R6 500 this year. Estimate: the scheme pays R6 500 and your portion is R10 500, or about R440 a month over 24 months. This is an estimate and your scheme confirms the final amount.',tm:'11:03'},
 {s:9,c:'karabo',f:'out',t:'Shall I ask your scheme for pre-authorisation now, so there are no surprises later?',tm:'11:03'},
 {s:9,c:'karabo',f:'in',t:'Yes please',tm:'11:05'},
 {s:9,c:'karabo',f:'out',t:'Done. I will message you as soon as the scheme replies.',tm:'11:05'},
 {s:10,c:'johan',f:'sys',t:'Thu 17 Dec · 16:10'},
 {s:10,c:'johan',f:'out',t:'Hi Johan, a quick update on your crown. The lab now expects it on Monday 21 Dec. Your fitting has moved from Friday 18 Dec 09:30 to Monday 21 Dec 10:00. Reply 2 if that does not suit you.',tm:'16:10'},
 {s:10,c:'johan',f:'in',t:'That works, thanks',tm:'16:25'},
 {s:10,c:'johan',f:'out',t:'Great, see you Monday at 10:00. Your temporary crown should stay in place until then. If it comes loose, message us here.',tm:'16:25'},
 {s:11,c:'owner',f:'sys',t:'Mon 21 Dec · 07:00'},
 {s:11,c:'owner',f:'out',t:'Good morning Dr Mokoena. Last 30 days: 112 enquiries, 62 booked, 54 came in. Instagram braces ads cost R247 per patient who came in. Facebook whitening ads cost R313. Referrals turned 8 of 9 enquiries into visits.',tm:'07:00'},
 {s:11,c:'owner',f:'out',t:'3 quotes worth R61 500 are still unsigned. Reply QUOTES to see who.',tm:'07:00'},
 {s:11,c:'owner',f:'in',t:'QUOTES',tm:'07:12'},
 {s:11,c:'owner',f:'out',t:'Naledi Dlamini R28 500 · Karabo Mthembu R17 000 · Ayesha Patel R16 000. I can send each a follow-up today. Reply SEND to approve.',tm:'07:12'},
 {s:12,c:'dr',f:'sys',t:'Thu 17 Dec · 14:52'},
 {s:12,c:'dr',f:'voice',dur:'0:42'},
 {s:12,c:'dr',f:'out',t:'Note drafted for Naledi Dlamini. Review it on your dashboard, then approve to save it to her record.',tm:'14:53'},
 {s:13,c:'thandi',f:'sys',t:'Mon 14 Dec · 19:40'},
 {s:13,c:'thandi',f:'in',t:'Hi, can I book a check-up this week?',tm:'19:40'},
 /* {slots} is filled with the next free check-up times from the calendar */
 {s:13,c:'thandi',f:'out',t:'Hi Thandi. A check-up takes 30 minutes. The next free times are {slots}. You can also see every free time on our booking page: [booking page link]',tm:'19:40'},
 {s:13,c:'thandi',f:'in',t:'I\'ll pick one on the page, thanks',tm:'19:42'},
 {s:13,c:'thandi',f:'out',t:'Great. Your confirmation will arrive here as soon as you choose.',tm:'19:42'}
];

/* ---------- Patient file (iPad registration) ----------
   CHECKIN holds what the system already knows from WhatsApp and the ID scan.
   PF_FORM is the registration form, section by section: [key, label, type, options, wide].
   Required fields: first, surname, cell. */
const PRACTICE={name:'Bright Dental Studio',fileNo:'BDS-2026-0418',signedAt:'Bright Dental Studio',signedOn:'17 Dec 2026, 14:23'};
const CHECKIN={
  title:'Ms',first:'Naledi',surname:'Dlamini',idno:'0202035123081',dob:'03 Feb 2002',lang:'English',
  cell:'082 555 0142',email:'naledi.d@example.com',address:'14 Jacaranda Street, Silverton, Pretoria, 0184',occupation:'Junior accountant, Sample Holdings',
  payer:'Me',scheme:'Sample Health',plan:'Classic',member:'4410 2231',mainmember:'Naledi Dlamini',dep:'00',
  ename:'Nomsa Dlamini',erel:'Mother',ecell:'083 555 0177',gp:'Dr P. Naidoo, Silverton Family Practice',
  allergydetail:'Penicillin (rash)',meds:'None',conditions:'None',
  lastvisit:'About 2 years ago',reason:'Braces consultation',anxious:'A little nervous',
  signatory:'Naledi Dlamini'
};
const PF_FORM=[
  {sec:'Personal details',fields:[
    ['title','Title','select',['Ms','Mr','Mrs','Dr','Mx']],
    ['first','First names','text'],
    ['surname','Surname','text'],
    ['idno','SA ID or passport number','text'],
    ['dob','Date of birth','text'],
    ['lang','Preferred language','select',['English','isiZulu','Afrikaans','Sesotho','Setswana','isiXhosa','Sepedi','Xitsonga','Other']],
    ['cell','Cell number','tel'],
    ['email','Email','email'],
    ['address','Home address','text',null,true],
    ['occupation','Occupation and employer','text',null,true]
  ]},
  {sec:'Account and medical aid',fields:[
    ['payer','Who pays the account','select',['Me','Parent or guardian','Main member of the medical aid','Employer']],
    ['scheme','Medical aid scheme','text'],
    ['plan','Plan or option','text'],
    ['member','Membership number','text'],
    ['mainmember','Main member','text'],
    ['dep','Dependant code','text']
  ]},
  {sec:'Emergency contact and doctor',fields:[
    ['ename','Emergency contact','text'],
    ['erel','Relationship','text'],
    ['ecell','Emergency contact cell','tel'],
    ['gp','Family doctor and practice','text']
  ]},
  {sec:'Medical history',med:true,fields:[
    ['allergydetail','Allergy details','text'],
    ['meds','Current medication','text'],
    ['conditions','Other conditions or operations','text',null,true]
  ]},
  {sec:'Dental history',fields:[
    ['lastvisit','Last dental visit','text'],
    ['reason','Reason for this visit','text'],
    ['anxious','How do you feel about dental visits?','select',['Relaxed','A little nervous','Very anxious']]
  ]}
];

/* ---------- Calendar and online booking ---------- */
const STORY_DAY='2026-12-17';   /* the dashboard's "today" */
const WEEK=[
  {d:'2026-12-14',short:'Mon 14',long:'Monday 14 December',open:'08:00',close:'17:00',lunch:true},
  {d:'2026-12-15',short:'Tue 15',long:'Tuesday 15 December',open:'08:00',close:'17:00',lunch:true},
  {d:'2026-12-16',short:'Wed 16',long:'Wednesday 16 December',open:'08:00',close:'17:00',lunch:true},
  {d:'2026-12-17',short:'Thu 17',long:'Thursday 17 December',open:'08:00',close:'17:00',lunch:true},
  {d:'2026-12-18',short:'Fri 18',long:'Friday 18 December',open:'08:00',close:'17:00',lunch:true},
  {d:'2026-12-19',short:'Sat 19',long:'Saturday 19 December',open:'08:00',close:'12:00',lunch:false}
];
const LUNCH=['13:00','14:00'];
/* [start, minutes, patient, treatment]. Thursday is built from the story in app.js. */
const DAY_BOOKINGS={
  '2026-12-14':[['08:00',45,'Kagiso Molefe','Scale and polish · Hygienist'],['09:00',30,'Ayesha Patel','Check-up · Dr Mokoena'],['10:00',60,'Bongani Zulu','Root canal, visit 1 of 2 · Dr Mokoena'],['11:30',45,'Lindiwe Khoza','Ceramic braces adjustment · Dr Mokoena'],['14:00',30,'Riaan du Toit','Check-up · Dr Mokoena'],['14:30',60,'Mpho Sekele','Crown preparation · Dr Mokoena'],['16:00',30,'Sarah Adams','Emergency: chipped tooth · Dr Mokoena']],
  '2026-12-15':[['08:00',60,'Gogo Mabaso','Denture try-in · Dr Mokoena'],['09:30',30,'Themba Ndaba','Check-up · Dr Mokoena'],['10:00',45,'Priya Govender','Scale and polish · Hygienist'],['11:30',90,'Fatima Cassim','Implant review · Dr Mokoena'],['14:00',60,'Ruan Botha','Whitening, session 2 of 2 · Hygienist'],['15:30',30,'Nadia Hendricks','Check-up · Dr Mokoena']],
  '2026-12-16':[['08:00',45,'Sibusiso Radebe','Partial denture impressions · Dr Mokoena'],['09:00',30,'Karabo Mthembu','Implant consultation · Dr Mokoena'],['10:00',60,'Chloe van der Merwe','Two fillings · Dr Mokoena'],['11:00',30,'Musa Khumalo','Check-up · Dr Mokoena'],['11:30',45,'Zinhle Dube','Scale and polish · Hygienist'],['14:00',60,'Ahmed Essop','Root canal, visit 2 of 2 · Dr Mokoena'],['15:00',30,'Lebo Phiri','Check-up · Dr Mokoena'],['15:30',45,'Kyle Jacobs','Braces consultation · Dr Mokoena'],['16:30',30,'Andile Nkosi','Emergency: toothache · Dr Mokoena']],
  '2026-12-18':[['08:00',30,'Pieter Smit','Check-up · Dr Mokoena'],['10:00',45,'Grace Mofokeng','Scale and polish · Hygienist'],['11:00',60,'Tumi Masilo','Filling · Dr Mokoena'],['12:15',30,'Caller 071 555 0188','Emergency: toothache · Dr Mokoena'],['14:00',60,'Gogo Mabaso','Denture reline fitting · Dr Mokoena'],['15:30',30,'Yusuf Adams','Check-up · Dr Mokoena']],
  '2026-12-19':[['08:00',30,'Neo Letsoalo','Check-up · Dr Mokoena'],['09:00',45,'Bianca Fourie','Scale and polish · Hygienist'],['10:30',30,'Sizwe Mabena','Check-up · Dr Mokoena']]
};
/* What patients can book online: [id, name, minutes] */
const SERVICES=[['checkup','Check-up',30],['clean','Scale and polish',45],['braces','Braces consultation',45],['white','Whitening session',60],['emergency','Emergency visit',30]];
const BOOK_FROM='2026-12-15';   /* first day the booking page offers */

const MEDQ=[
  ['allergy','Allergic to any medication?','Penicillin, from your WhatsApp form'],
  ['thinners','Taking blood thinners?',''],
  ['pregnant','Pregnant or breastfeeding?',''],
  ['heart','Heart condition or pacemaker?',''],
  ['diabetes','Diabetes?',''],
  ['smoker','Do you smoke?','']
];
const CONS=[
  ['treatment','I consent to the examination and treatment discussed.','Required'],
  ['xray','I consent to X-rays being taken.',''],
  ['fee','I have read the fee and cancellation policy.',''],
  ['popia','I accept the privacy notice for my personal and health information (POPIA).','Required'],
  ['dictation','I agree that the dentist may dictate clinical notes during my visit. Audio is deleted once the note is written.','Optional'],
  ['marketing','Send me offers and news on WhatsApp.','Optional']
];

/* [scene it appears from, time, text] */
const FEED=[
  [1,'Mon 08:12','Instagram ad click opened a WhatsApp chat. Contact not found in the patient book, so treated as a new lead.'],
  [1,'Mon 08:12','Assistant replied in 11 seconds with the consultation price and asked for consent.'],
  [1,'Mon 08:13','Privacy consent recorded with date and time.'],
  [2,'Mon 08:14','Thursday 14:30 booked in the practice calendar for Dr Mokoena.'],
  [2,'Mon 08:14','Patient file created with tags New patient and Braces enquiry. Medical form sent.'],
  [3,'Tue 14:30','48-hour reminder sent.'],
  [3,'Tue 14:41','Confirmed by reply.'],
  [4,'Wed 16:40','Cancellation received from Marcus Pillay. Thursday 11:30 released.'],
  [4,'Wed 16:41','Waitlist offer sent to 3 patients.'],
  [4,'Wed 16:44','Anele Dube accepted. Slot refilled. Marcus rebooked for Tue 22 Dec 10:00.'],
  [4,'Wed 16:44','Owner alerted: 6 patients to see on Thursday.'],
  [5,'Thu 13:30','Check-in QR code sent to Naledi.'],
  [6,'Thu 14:23','Check-in submitted on the iPad. Signed forms filed to her record.'],
  [6,'Thu 14:23','Dr Mokoena\'s screen updated with medical flags.'],
  [6,'Thu 14:23','Birthday 3 February read from her ID and added to the birthday list.'],
  [7,'Thu 15:25','Visit closed. Treatment plan of R 28 500 sent for signature.'],
  [7,'Thu 15:25','Review request scheduled for tomorrow, sent once.'],
  [7,'Thu 15:25','Quote follow-up scheduled for day 2 and day 7 if still unsigned.'],
  [7,'Thu 15:25','Birthday message queued for 3 February.'],
  [8,'Fri 08:47','Missed call from 071 555 0188. WhatsApp text-back sent within seconds.'],
  [8,'Fri 08:50','No emergency signs reported. Emergency slot at 12:15 offered and booked.'],
  [9,'Wed 11:03','Karabo Mthembu asked about medical aid cover. Estimate sent: scheme R 6 500, patient portion R 10 500.'],
  [9,'Wed 11:05','Pre-authorisation requested from the scheme.'],
  [9,'Thu 07:30','Fatima Cassim\'s claim rejected: pre-authorisation missing. Resubmission drafted for review.'],
  [10,'Thu 16:05','Apex Dental Lab moved Johan Pretorius\'s crown to Mon 21 Dec.'],
  [10,'Thu 16:10','Fitting moved to Mon 21 Dec 10:00 and patient notified. Friday 09:30 offered to the waitlist.'],
  [11,'Mon 07:00','Weekly marketing brief sent to the owner on WhatsApp.'],
  [12,'Thu 14:52','Voice note received from Dr Mokoena for Naledi Dlamini.'],
  [12,'Thu 14:53','Draft note, quote and claim lines prepared. Waiting for approval.'],
  [13,'Mon 19:40','Thandi Mahlangu asked for a check-up. The next free times and the booking page link were sent.']
];

/* [time, number, reason, outcome, pill colour, pill text] */
const CALLS=[
  ['Fri 08:47','071 555 0188','Toothache','Booked an emergency visit at 12:15','ok','Booked'],
  ['Fri 07:58','082 555 0121','Whitening price','Prices sent, waiting for the patient','info','Replied'],
  ['Thu 17:42','073 555 0166','Move appointment','Moved to Tue 22 Dec','ok','Rebooked'],
  ['Thu 12:05','084 555 0107','Braces cost','Consultation booked','ok','Booked'],
  ['Thu 09:12','079 555 0145','Unclear','No reply after 2 messages. Flagged for a call back.','warn','Call back']
];

const CLAIMS=[
  {n:'Fatima Cassim',p:'Implant crown',billed:9200,owed:9200,days:3,pill:'Rejected',pc:'crit',note:'Pre-authorisation missing. Resubmission drafted for review.'},
  {n:'Lerato Naidoo',p:'Ortho adjustment',billed:650,owed:130,days:12,pill:'Short-paid',pc:'warn',paid:true,note:'Scheme paid R 520. Shortfall of R 130 added to the patient account.'},
  {n:'Thabo Sithole',p:'Aligner tray 9',billed:1950,owed:1950,days:4,pill:'Submitted',pc:'info',note:'Waiting for the scheme.'},
  {n:'Pieter van Wyk',p:'Root canal, visit 1',billed:3850,owed:0,days:9,pill:'Paid',pc:'ok',paid:true,note:'Paid in full.'},
  {n:'Sipho Khumalo',p:'Scale and polish',billed:780,owed:0,days:6,pill:'Paid',pc:'ok',paid:true,note:'Paid in full.'},
  {n:'Zanele Ndlovu',p:'Whitening',billed:1800,owed:0,days:0,pill:'Patient pays',pc:'',note:'Cosmetic, not claimable. Patient invoiced.'}
];

const LAB=[
  {n:'Johan Pretorius',w:'Zirconia crown',lab:'Apex Dental Lab',sent:'9 Dec',due:'Mon 21 Dec (was Fri 18 Dec)',fit:'Mon 21 Dec 10:00',pill:'Late, fitting moved',pc:'warn',wk:true},
  {n:'Gogo Mabaso',w:'Denture reline',lab:'Northgate Ceramics',sent:'15 Dec',due:'Fri 18 Dec',fit:'Fri 18 Dec 14:00',pill:'Due tomorrow',pc:'info',wk:true},
  {n:'Thabo Sithole',w:'Aligner trays 10 to 14',lab:'Apex Dental Lab',sent:'10 Dec',due:'Fri 8 Jan',fit:'Wed 13 Jan 11:00',pill:'In progress',pc:'',wk:false},
  {n:'Sibusiso Radebe',w:'Partial denture',lab:'Northgate Ceramics',sent:'14 Dec',due:'Mon 28 Dec',fit:'Tue 29 Dec 09:00',pill:'In progress',pc:'',wk:false}
];

/* Last 30 days by source. acc = value of treatment accepted, in rand. */
const MKT=[
  {s:'Instagram ad · braces',spend:4200,leads:38,booked:21,att:17,acc:57000},
  {s:'Facebook ad · whitening',spend:2500,leads:22,booked:9,att:8,acc:14400},
  {s:'Google Business Profile',spend:0,leads:31,booked:19,att:17,acc:22100},
  {s:'Website form',spend:0,leads:12,booked:5,att:4,acc:6200},
  {s:'Patient referral',spend:0,leads:9,booked:8,att:8,acc:31400}
];

/* Voice notes. PRICE_LIST is sent to the AI as context so a quote uses the practice's own prices. */
const PRICE_LIST=[
  ['Braces consultation, X-ray included',650],
  ['Ceramic braces, upper and lower (or R1 190 a month over 24 months)',28500],
  ['Metal braces, upper and lower',22000],
  ['Clear aligners, full course',38000],
  ['Scale and polish',780],
  ['Implant, per tooth',17000],
  ['Zirconia crown',9200],
  ['Root canal, per visit',3850],
  ['Whitening, two sessions',3600]
];
const SAMPLE_NOTE={
  reason:'Braces consultation, new patient',
  findings:['Mild crowding, upper and lower arches','Class I bite','No cavities on bitewings','Gums healthy'],
  alerts:['Allergic to penicillin'],
  plan:'Ceramic braces, upper and lower, about 24 months',
  quote_items:[{item:'Ceramic braces, upper and lower',amount_zar:28500}],
  claim_lines:['Braces consultation','Bitewing X-rays'],
  follow_up:'Send the quote today. Book the bonding appointment once the plan is signed.',
  missing:[]
};

const DICT='Naledi Dlamini, consultation. Mild crowding in the upper and lower arches, class one bite. No cavities on the bitewings. Gums healthy. Patient wants ceramic braces, upper and lower, about twenty four months. Allergic to penicillin. Send the quote today.';
