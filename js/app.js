/* Dental autopilot demo: scene engine.
   Content lives in js/data.js. This file renders the arch navigator, the patient's phone,
   the reception iPad and the practice dashboard, and keeps them in step. */

const $=s=>document.querySelector(s);
const $$=s=>document.querySelectorAll(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rand=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const LAST=STEPS.length;

/* ---------- state ---------- */
let step=1,tab='calendar',filter='all',timer=null,token=0,noteOk=false,view='dash',calSel=STORY_DAY,pf=null,lastOnline=null;
const dict={words:DICT.split(' '),i:0,t:null,done:true};
const ip={screen:'idle',completed:false,med:{},cons:{},sig:null,details:Object.assign({},CHECKIN)};
const ONLINE=[],DYN_MSGS=[],EXTRA_FEED=[];
const bk={svc:'checkup',day:null,slot:null,name:'Thandi Mahlangu',cell:'076 555 0193',done:null,err:''};
const IN_CLAUDE=!!(window.claude&&typeof window.claude.use==='function');
const STORE={assets:null,downloads:null};

function ipReset(screen){
  ip.screen=screen;ip.sig=null;ip.details=Object.assign({},CHECKIN);
  ip.med={allergy:true,thinners:false,pregnant:false,heart:false,diabetes:false,smoker:false};
  ip.cons={treatment:false,xray:false,fee:false,popia:false,dictation:false,marketing:false};
}
function ipAuto(){
  ip.screen='done';ip.completed=true;
  ip.cons={treatment:true,xray:true,fee:true,popia:true,dictation:true,marketing:false};
  if(!ip.sig)ip.sig='auto';
}
ipReset('idle');
const REQUIRED=[['first','first names'],['surname','surname'],['cell','cell number'],['signatory','name of the person signing']];
function missing(){
  const m=REQUIRED.filter(([k])=>!String(ip.details[k]||'').trim()).map(([,l])=>l);
  if(!ip.cons.treatment)m.push('treatment consent');
  if(!ip.cons.popia)m.push('privacy consent');
  if(!ip.sig)m.push('signature');
  return m;
}
const valid=()=>missing().length===0;

/* ---------- the arch navigator ---------- */
/* Occlusal outlines in a 40x40 box: o = crown, l = grooves. */
const SHAPE={
  m:{o:'M8 6Q20 1 32 6Q39 12 37 22Q38 34 28 37Q20 40 12 37Q2 34 3 22Q1 12 8 6Z',l:'M11 20Q20 15 29 20M20 8L20 32'},
  p:{o:'M10 7Q20 1 30 7Q37 20 30 33Q20 39 10 33Q3 20 10 7Z',l:'M12 20Q20 16 28 20'},
  c:{o:'M20 3Q33 12 31 26Q28 37 20 37Q12 37 9 26Q7 12 20 3Z',l:'M20 9L20 30'},
  i:{o:'M5 14Q20 5 35 14Q38 24 30 31Q20 35 10 31Q2 24 5 14Z',l:'M9 15Q20 9 31 15'}
};
const toothType=fdi=>{const d=fdi%10;return d===6||d===7||d===8?'m':d===4||d===5?'p':d===3?'c':'i'};
const SIZE={m:1.5,p:1.12,c:1,i:.9};

function buildArch(){
  const types=STEPS.map(s=>toothType(s.tooth));
  const total=types.reduce((a,t)=>a+SIZE[t],0),start=205,span=230;
  let acc=0;
  $('#teeth').innerHTML=STEPS.map((s,i)=>{
    const ty=types[i],w=SIZE[ty],mid=acc+w/2;acc+=w;
    const deg=start-span*mid/total,th=deg*Math.PI/180;
    const x=50+40*Math.cos(th),y=56-44*Math.sin(th);
    return `<button class="tooth${i>=CORE_SCENES?' addon':''}" data-n="${i+1}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;--r:${(90-deg).toFixed(1)}deg;--s:${w}" aria-label="Scene ${i+1}: ${esc(s.k)}, tooth ${s.tooth}" title="${esc(s.k)} · tooth ${s.tooth}"><svg viewBox="0 0 40 40" aria-hidden="true"><path class="crown" d="${SHAPE[ty].o}"/><path class="groove" d="${SHAPE[ty].l}"/></svg><span>${i+1}</span></button>`;
  }).join('')+'<span class="arch-lbl l">Core flow</span><span class="arch-lbl r">Add-ons</span>';
}
function renderArch(){
  $$('#teeth .tooth').forEach(b=>{
    const n=+b.dataset.n;
    b.classList.toggle('now',n===step);b.classList.toggle('past',n<step);
    if(n===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
  });
  $('#back').disabled=step===1;
  $('#next').disabled=step===LAST;
  $('#play').textContent=timer?'Pause':'Play';
}
function renderCaption(){
  const s=STEPS[step-1];
  $('#cEye').textContent=`Scene ${step} of ${LAST} · ${s.k}${step>CORE_SCENES?' · add-on':''} · tooth ${s.tooth}`;
  $('#cTitle').textContent=s.t;
  $('#cTxt').textContent=s.x;
  $('#turn').classList.toggle('on',step===5&&!ip.completed);
}
function renderView(){
  $('#ipadWrap').hidden=view!=='ipad';
  $('#dashWrap').hidden=view!=='dash';
  $('#bookWrap').hidden=view!=='book';
  $$('#viewsw button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
}

/* ---------- phone ---------- */
function qrSvg(){
  const N=17,u=6;let s=11,r='';
  const inF=(x,y)=>(x<7&&y<7)||(x>=N-7&&y<7)||(x<7&&y>=N-7);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    if(inF(x,y))continue;
    s=(s*1103515245+12345)&0x7fffffff;
    if((s>>16)&1)r+=`<rect x="${x*u}" y="${y*u}" width="${u}" height="${u}"/>`;
  }
  const f=(x,y)=>`<rect x="${x*u}" y="${y*u}" width="${7*u}" height="${7*u}"/><rect x="${(x+1)*u}" y="${(y+1)*u}" width="${5*u}" height="${5*u}" fill="#fff"/><rect x="${(x+2)*u}" y="${(y+2)*u}" width="${3*u}" height="${3*u}"/>`;
  return `<svg viewBox="0 0 ${N*u} ${N*u}" role="img" aria-label="Check-in QR code"><rect width="${N*u}" height="${N*u}" fill="#fff"/><g fill="#111">${r}${f(0,0)}${f(N-7,0)}${f(0,N-7)}</g></svg>`;
}
function bubble(m){
  const d=document.createElement('div');
  if(m.f==='sys'){d.className='msg sys';d.textContent=m.t;}
  else if(m.f==='doc'){d.className='msg doc';d.innerHTML=`<div class="doc-ic">PDF</div><div><b>${esc(m.t)}</b><span>${esc(m.sub)}</span></div>`;}
  else if(m.f==='qr'){d.className='msg qr';d.innerHTML=qrSvg();}
  else if(m.f==='voice'){d.className='msg voice';d.innerHTML=`<div class="play">▶</div><div class="wave">${[8,14,10,18,12,20,9,15,11,17,8,13,19,10,14].map(h=>`<i style="height:${h}px"></i>`).join('')}</div><span>${esc(m.dur)}</span>`;}
  else{d.className='msg '+m.f;d.innerHTML=`${esc(m.t.replace('{slots}',nextSlotsText()))}<time>${esc(m.tm||'')}</time>`;}
  return d;
}
function renderPhone(animate){
  const my=++token,conv=STEPS[step-1].conv,chat=$('#chat');
  $('#phoneWho').textContent=CONV[conv];
  const list=MSGS.filter(m=>m.c===conv&&m.s<=step).concat(step===LAST?DYN_MSGS.filter(m=>m.c===conv):[]);
  const anim=animate&&!reduceMotion();
  chat.innerHTML='';
  (anim?list.filter(m=>m.s<step):list).forEach(m=>chat.appendChild(bubble(m)));
  chat.scrollTop=chat.scrollHeight;
  if(!anim)return;
  const q=list.filter(m=>m.s===step);let i=0;
  (function next(){
    if(my!==token||i>=q.length)return;
    const m=q[i++];
    if(m.f==='out'){
      const t=document.createElement('div');t.className='typing';t.innerHTML='<i></i><i></i><i></i>';
      chat.appendChild(t);chat.scrollTop=chat.scrollHeight;
      setTimeout(()=>{if(my!==token)return;t.remove();chat.appendChild(bubble(m));chat.scrollTop=chat.scrollHeight;setTimeout(next,250);},750);
    }else{
      setTimeout(()=>{if(my!==token)return;chat.appendChild(bubble(m));chat.scrollTop=chat.scrollHeight;next();},m.f==='sys'?150:450);
    }
  })();
}

/* ---------- reception iPad ---------- */
function fieldHTML([k,label,type,opts,wide]){
  const v=ip.details[k]||'',req=REQUIRED.some(r=>r[0]===k);
  const lab=`<label for="pf-${k}">${esc(label)}${req?' <em>(required)</em>':''}</label>`;
  const ctl=type==='select'
    ?`<select id="pf-${k}" data-f="${k}">${opts.map(o=>`<option${o===v?' selected':''}>${esc(o)}</option>`).join('')}</select>`
    :`<input id="pf-${k}" data-f="${k}" type="${type==='tel'||type==='email'?type:'text'}" value="${esc(v)}" autocomplete="off">`;
  return `<div class="field${wide?' wide':''}">${lab}${ctl}</div>`;
}
function medHTML(){
  return `<div class="sw-list">${MEDQ.map(([k,q,sub])=>`<button type="button" class="sw" role="switch" aria-checked="${!!ip.med[k]}" data-act="tog" data-k="${k}"><span>${esc(q)}${sub?`<small${ip.med[k]?'':' hidden'}>${esc(sub)}</small>`:''}</span><span class="knob"></span></button>`).join('')}</div>`;
}
function ipadHTML(){
  const s=ip.screen,d=ip.details,first=esc(String(d.first||'').split(' ')[0]||'there');
  if(s==='idle')return `<div class="ip-center"><p class="eyebrow">Reception</p><h3>Bright Dental Studio</h3><p class="muted">Waiting for the next patient. The iPad is locked to this app and stores nothing.</p><p class="clock">14:21</p></div>`;
  if(s==='welcome')return `<div class="ip-center"><p class="eyebrow">Welcome</p><h3>Check in for your appointment</h3><p class="muted">Scan the QR code from your WhatsApp message, or type your phone number.</p><button class="btn primary" data-act="scan">Scan QR code</button><button class="btn ghost" data-act="scan">Enter phone number</button></div>`;
  if(s==='form'){
    const m=missing();
    return `<div class="pf-head"><div><p class="eyebrow">New patient registration · file ${esc(PRACTICE.fileNo)}</p><h3>Open your patient file</h3></div>
      <div class="badges"><span class="badge">ID read</span><span class="badge">Medical aid card read</span><span class="badge">From WhatsApp</span></div></div>
      <p class="muted">We filled in what we already know. Check each section, change anything that is wrong, then sign at the bottom.</p>
      <div class="pf-scroll" id="pfScroll">
        ${PF_FORM.map(sec=>`<fieldset class="pf-sec"><legend>${esc(sec.sec)}</legend>${sec.med?medHTML():''}<div class="fields">${sec.fields.map(fieldHTML).join('')}</div></fieldset>`).join('')}
        <fieldset class="pf-sec"><legend>Consent</legend><div class="sw-list">${CONS.map(([k,l,n])=>`<label class="chk"><input type="checkbox" id="c-${k}" data-c="${k}" ${ip.cons[k]?'checked':''}><span>${esc(l)} ${n?`<em>(${n})</em>`:''}</span></label>`).join('')}</div></fieldset>
        <fieldset class="pf-sec sign"><legend>Declaration and signature</legend>
          <p>I confirm that the information in this file is correct and complete. I will tell the practice if my health, medication or contact details change.</p>
          <div class="fields">${fieldHTML(['signatory','Full name of the person signing','text'])}<div class="field"><label for="pf-signedon">Signed at ${esc(PRACTICE.signedAt)} on</label><input id="pf-signedon" value="${esc(PRACTICE.signedOn)}" readonly></div></div>
          <div class="sigbox"><span class="lbl">Sign here</span><canvas id="sig" aria-label="Signature pad"></canvas></div>
          <div class="sigact"><button class="btn ghost" data-act="sig-clear">Clear signature</button><button class="btn ghost" data-act="demo-fill">Demo shortcut: tick the consents and sign</button></div>
        </fieldset>
      </div>
      <div class="row-end"><p class="pf-hint" id="pfHint">${m.length?'Still needed: '+esc(m.join(', ')):'Ready to sign and open the file.'}</p><button class="btn primary" id="submit" data-act="submit" ${m.length?'disabled':''}>Sign and open my file</button></div>`;
  }
  return `<div class="ip-center"><div class="tick" aria-hidden="true">✓</div><h3>Thank you, ${first}</h3><p class="muted">Your patient file ${esc(PRACTICE.fileNo)} is open and signed. The dentist will see you shortly. This screen clears itself and nothing is kept on this iPad.</p>${pf?`<p class="store-line ${pf.storage}">${esc(storageText())}</p><div class="fileact center">${fileButtons()}</div>`:''}</div>`;
}
function renderIpad(){
  const sc=$('#pfScroll'),top=sc?sc.scrollTop:0;
  $('#ipad').innerHTML=ipadHTML();
  const ns=$('#pfScroll');if(ns)ns.scrollTop=top;
  if(ip.screen==='form')initSig();
}
function sigCtx(){const cv=$('#sig');return cv?cv.getContext('2d'):null}
/* The pad always draws dark ink on white, so the signature prints and shows in the PDF in both themes. */
function initSig(){
  const cv=$('#sig');if(!cv)return;
  const r=cv.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
  cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);
  const ctx=cv.getContext('2d');ctx.scale(dpr,dpr);
  ctx.lineWidth=2.2;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#0f2230';
  if(ip.sig&&ip.sig.startsWith('data:')){const im=new Image();im.onload=()=>ctx.drawImage(im,0,0,r.width,r.height);im.src=ip.sig;}
  let down=false,lx=0,ly=0;
  const pos=e=>{const b=cv.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
  cv.onpointerdown=e=>{down=true;[lx,ly]=pos(e);try{cv.setPointerCapture(e.pointerId)}catch(_){}};
  cv.onpointermove=e=>{if(!down)return;const[x,y]=pos(e);ctx.beginPath();ctx.moveTo(lx,ly);ctx.lineTo(x,y);ctx.stroke();lx=x;ly=y};
  const end=()=>{if(!down)return;down=false;ip.sig=cv.toDataURL('image/png');upd()};
  cv.onpointerup=end;cv.onpointercancel=end;
}
function sigCurve(ctx,w,h){
  ctx.beginPath();ctx.moveTo(w*.14,h*.66);
  ctx.bezierCurveTo(w*.2,h*.1,w*.26,h*.9,w*.32,h*.4);
  ctx.bezierCurveTo(w*.36,h*.15,w*.42,h*.8,w*.5,h*.5);
  ctx.bezierCurveTo(w*.56,h*.28,w*.62,h*.75,w*.7,h*.45);
  ctx.bezierCurveTo(w*.76,h*.3,w*.8,h*.6,w*.86,h*.52);
  ctx.stroke();
}
function drawSample(){
  const cv=$('#sig'),ctx=sigCtx();if(!cv||!ctx)return;
  const b=cv.getBoundingClientRect();sigCurve(ctx,b.width,b.height);ip.sig=cv.toDataURL('image/png');
}
function sampleSig(){
  const cv=document.createElement('canvas');cv.width=600;cv.height=200;
  const ctx=cv.getContext('2d');ctx.lineWidth=5;ctx.lineCap='round';ctx.strokeStyle='#0f2230';
  sigCurve(ctx,600,200);return cv.toDataURL('image/png');
}
function upd(){
  const m=missing(),b=$('#submit'),h=$('#pfHint');
  if(b)b.disabled=m.length>0;
  if(h)h.textContent=m.length?'Still needed: '+m.join(', '):'Ready to sign and open the file.';
}

/* ---------- patient file: PDF, cloud storage, print ---------- */
const fullName=()=>[ip.details.title,ip.details.first,ip.details.surname].filter(Boolean).join(' ');
const yn=v=>v?'Yes':'No';
function fileSections(){
  const d=ip.details,val=k=>String(d[k]||'').trim()||'Not given';
  const secs=PF_FORM.map(sec=>({title:sec.sec,rows:(sec.med?MEDQ.map(([k,q])=>[q,yn(ip.med[k])]):[]).concat(sec.fields.map(([k,l])=>[l,val(k)]))}));
  secs.push({title:'Consent',rows:CONS.map(([k,l])=>[ip.cons[k]?'Given':'Not given',l])});
  return secs;
}
function storageText(){
  if(!pf)return '';
  return {saving:'Saving to cloud storage…',claude:'Stored in the practice\'s cloud storage.',server:'Stored on the practice server.',local:'Saved in this browser only, for the demo. Connect cloud storage to keep files.'}[pf.storage]+(pf.err?' '+pf.err:'');
}
function fileButtons(){
  if(!pf)return '';
  const canDl=!IN_CLAUDE||STORE.downloads;
  const view=pf.url&&(pf.url.startsWith('https://')||pf.url.startsWith('/'))?`<a class="btn ghost" href="${esc(pf.url)}" target="_blank" rel="noopener">Open stored file</a>`:'';
  if(IN_CLAUDE)return (canDl?`<button class="btn" data-file="download">Download PDF to print</button>`:'')+view;
  return `<button class="btn" data-file="print">Print for the physical file</button><button class="btn ghost" data-file="download">Download PDF</button>`+view;
}
function buildPdf(){
  const J=window.jspdf&&window.jspdf.jsPDF;if(!J)return null;
  const doc=new J({unit:'mm',format:'a4'}),L=16,W=178,LW=62;let y=18;
  const ensure=h=>{if(y+h>280){doc.addPage();y=18}};
  doc.setFont('helvetica','bold');doc.setFontSize(17);doc.setTextColor(14,38,56);doc.text(PRACTICE.name,L,y);
  doc.setFontSize(11);doc.text('Patient file '+PRACTICE.fileNo,L+W,y,{align:'right'});
  y+=6;doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(90);
  doc.text('New patient registration · '+fullName()+' · opened '+PRACTICE.signedOn,L,y);
  y+=4;doc.setDrawColor(201,61,88);doc.setLineWidth(.8);doc.line(L,y,L+W,y);y+=8;
  fileSections().forEach(sec=>{
    ensure(14);doc.setFont('helvetica','bold');doc.setFontSize(11.5);doc.setTextColor(14,38,56);doc.text(sec.title,L,y);y+=2;
    doc.setDrawColor(210);doc.setLineWidth(.2);doc.line(L,y,L+W,y);y+=5;
    sec.rows.forEach(([a,b])=>{
      const lines=doc.splitTextToSize(String(b),W-LW);ensure(lines.length*4.6+1.5);
      doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(95);doc.text(doc.splitTextToSize(String(a),LW-4),L,y);
      doc.setFontSize(10);doc.setTextColor(20);doc.text(lines,L+LW,y);y+=Math.max(lines.length,doc.splitTextToSize(String(a),LW-4).length)*4.6+1.5;
    });
    y+=4;
  });
  ensure(46);
  doc.setFont('helvetica','bold');doc.setFontSize(11.5);doc.setTextColor(14,38,56);doc.text('Declaration and signature',L,y);y+=6;
  doc.setFont('helvetica','normal');doc.setFontSize(9.5);doc.setTextColor(30);
  const decl=doc.splitTextToSize('I confirm that the information in this file is correct and complete. I will tell the practice if my health, medication or contact details change.',W);
  doc.text(decl,L,y);y+=decl.length*4.6+2;
  try{doc.addImage(pf.sig,'PNG',L,y,64,21,undefined,'FAST')}catch(_){}
  y+=22;doc.setDrawColor(120);doc.line(L,y,L+80,y);y+=5;
  doc.setFontSize(9);doc.setTextColor(70);doc.text(`Signed by ${ip.details.signatory||fullName()} at ${PRACTICE.signedAt} on ${PRACTICE.signedOn}`,L,y);
  const n=doc.getNumberOfPages();
  for(let i=1;i<=n;i++){doc.setPage(i);doc.setFontSize(8);doc.setTextColor(130);doc.text(`Sample data · ${PRACTICE.name} · ${PRACTICE.fileNo} · page ${i} of ${n}`,L,290)}
  return doc.output('blob');
}
function fileHTML(){
  return `<div class="pfile"><header><div><h1>${esc(PRACTICE.name)}</h1><p>New patient registration · ${esc(fullName())} · opened ${esc(PRACTICE.signedOn)}</p></div><b>Patient file ${esc(PRACTICE.fileNo)}</b></header>
  ${fileSections().map(s=>`<section><h2>${esc(s.title)}</h2><table>${s.rows.map(([a,b])=>`<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table></section>`).join('')}
  <section><h2>Declaration and signature</h2><p>I confirm that the information in this file is correct and complete. I will tell the practice if my health, medication or contact details change.</p>
  <img src="${pf.sig}" alt="Signature"><p class="sigline">Signed by ${esc(ip.details.signatory||fullName())} at ${esc(PRACTICE.signedAt)} on ${esc(PRACTICE.signedOn)}</p></section>
  <footer>Sample data · ${esc(PRACTICE.name)} · ${esc(PRACTICE.fileNo)}</footer></div>`;
}
async function createFile(upload){
  pf={sig:ip.sig&&ip.sig.startsWith('data:')?ip.sig:sampleSig(),blob:null,url:null,storage:upload?'saving':'local',err:''};
  pf.blob=buildPdf();
  if(!upload)return;
  refreshFileViews();
  try{
    if(!pf.blob)throw new Error('nopdf');
    if(STORE.assets){
      const r=await STORE.assets.upload(pf.blob);pf.url=r.url;pf.storage='claude';
    }else if(VOICE.api.files){
      const fd=new FormData();fd.append('file',pf.blob,PRACTICE.fileNo+'.pdf');
      const res=await fetch(API_BASE+'/api/files',{method:'POST',body:fd});
      const j=await res.json().catch(()=>({}));
      if(!res.ok)throw new Error(j.error||'upload');
      pf.url=API_BASE+j.url;pf.storage='server';
    }else pf.storage='local';
  }catch(e){
    pf.storage='local';
    pf.err=e&&e.message==='nopdf'?'The PDF maker did not load, so printing uses the page view.':'Cloud storage did not accept the file this time.';
  }
  refreshFileViews();
}
function refreshFileViews(){if(view==='ipad'&&ip.screen==='done')renderIpad();if(tab==='calendar')renderDash()}
async function downloadFile(){
  if(!pf)return;
  const pdf=!!pf.blob,filename=`${PRACTICE.fileNo} ${ip.details.first} ${ip.details.surname}.${pdf?'pdf':'html'}`;
  const data=pdf?pf.blob:new Blob([`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(PRACTICE.fileNo)}</title><style>${PRINT_CSS}</style></head><body>${fileHTML()}</body></html>`],{type:'text/html'});
  if(IN_CLAUDE){
    if(!STORE.downloads)return;
    try{await STORE.downloads.save({filename,data})}
    catch(e){if(!e||e.code!=='declined'){pf.err='The file could not be saved here. Try again in a moment.';refreshFileViews()}}
    return;
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
const PRINT_CSS=`body{font:11pt/1.45 Helvetica,Arial,sans-serif;color:#14202a;margin:0}.pfile{max-width:180mm;margin:0 auto;padding:12mm 0}.pfile header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #c93d58;padding-bottom:4mm;margin-bottom:5mm}.pfile h1{font-size:18pt;margin:0}.pfile header p{margin:1mm 0 0;color:#566874;font-size:9pt}.pfile h2{font-size:12pt;margin:5mm 0 2mm;border-bottom:1px solid #ccd5db;padding-bottom:1mm}.pfile table{width:100%;border-collapse:collapse}.pfile th{text-align:left;font-weight:normal;color:#566874;width:38%;padding:1mm 2mm 1mm 0;vertical-align:top;font-size:9.5pt}.pfile td{padding:1mm 0;vertical-align:top}.pfile section{break-inside:avoid}.pfile img{display:block;height:22mm;margin-top:3mm}.pfile .sigline{border-top:1px solid #888;display:inline-block;padding-top:1mm;font-size:9pt;color:#444}.pfile footer{margin-top:8mm;font-size:8pt;color:#8a99a4}`;
function printFile(){
  if(!pf)return;
  if(IN_CLAUDE){downloadFile();return}
  $('#printArea').innerHTML=`<style>${PRINT_CSS}</style>`+fileHTML();
  window.print();
}

/* ---------- dashboard ---------- */
const flags=()=>{const f=[];if(ip.med.allergy)f.push('Allergic to penicillin');if(ip.med.thinners)f.push('Takes blood thinners');if(ip.med.pregnant)f.push('Pregnant or breastfeeding');if(ip.med.heart)f.push('Heart condition or pacemaker');if(ip.med.diabetes)f.push('Diabetes');return f};
const ALERTS=[
  ['info','New lead','Naledi Dlamini came in from an Instagram ad. The assistant is replying.'],
  ['ok','Booked','Naledi Dlamini, Thursday 14:30, braces consultation. Privacy consent recorded.'],
  ['ok','Confirmed','Naledi replied 1 to the 48-hour reminder.'],
  ['warn','Cancellation handled','Marcus Pillay cancelled Thursday 11:30. Anele Dube took the slot from the waitlist within 3 minutes. 6 patients to see on Thursday.'],
  ['info','At reception','Naledi is checking in on the iPad.'],
  null,
  ['ok','Visit complete','Treatment plan sent, quote follow-up scheduled, review request queued. 14 patients are due for recall this month.'],
  ['ok','Missed call recovered','A caller we missed at 08:47 got a WhatsApp within seconds and booked an emergency visit at 12:15.'],
  ['warn','Claim rejected','Fatima Cassim\'s implant crown claim (R 9 200) was rejected: pre-authorisation missing. A resubmission is drafted for review.'],
  ['warn','Lab delay handled','Apex Dental Lab moved Johan Pretorius\'s crown to Monday 21 Dec. His fitting moved with it, he was told, and Friday 09:30 is offered to the waitlist.'],
  ['info','Weekly brief sent','Dr Mokoena received the marketing brief on WhatsApp at 07:00.'],
  ['info','Note drafted','Dr Mokoena\'s voice note became a draft note, quote and claim lines for Naledi Dlamini. Waiting for approval.'],
  ['info','Booking page live','Patients see only the free times that fit their treatment. New bookings land on the calendar straight away.']
];
function alertHTML(){
  let a=ALERTS[step-1];
  if(step===6){const f=flags();a=f.length?['crit','Chairside alert for Dr Mokoena',f.join(' · ')]:['ok','No medical flags','Naledi has no medical flags today.']}
  if(step===12&&notes.ai&&!noteOk)a=['info','AI draft ready','The AI wrote a draft note from the dictation. Review it, then approve.'];
  if(step===12&&noteOk)a=['ok','Note approved','The note, quote and claim lines are saved to Naledi Dlamini\'s record.'];
  if(step===LAST&&lastOnline)a=['ok','New online booking',`${lastOnline.name}, ${lastOnline.svc.toLowerCase()}, ${lastOnline.short} at ${lastOnline.start}. ${dayStats(lastOnline.date).booked} patients are now booked that day.`];
  if(step===5&&pf)a=['ok','Patient file opened',`${PRACTICE.fileNo} for Naledi Dlamini is signed. ${storageText()}`];
  const ic={info:'i',ok:'✓',warn:'!',crit:'!'}[a[0]];
  return `<div class="alert ${a[0]}" role="status"><span class="ic">${ic}</span><span><b>${esc(a[1])}.</b> ${esc(a[2])}</span></div>`;
}
const kpi=a=>`<div class="kpis">${a.map(([l,v])=>`<div class="kpi"><span>${l}</span><b>${v}</b></div>`).join('')}</div>`;
function kpiHTML(){
  if(tab==='calls')return kpi([['Missed this week','14'],['Texted back','14'],['Became bookings','9'],['Est. value recovered','R '+rand(11700)]]);
  if(tab==='claims'){
    const owed=CLAIMS.reduce((s,c)=>s+c.owed,0),paid=CLAIMS.filter(c=>c.paid);
    const avg=Math.round(paid.reduce((s,c)=>s+c.days,0)/paid.length);
    return kpi([['Outstanding','R '+rand(owed)],['Average days to pay',avg],['Rejected',CLAIMS.filter(c=>c.pill==='Rejected').length],['Pre-auths pending',1]]);
  }
  if(tab==='lab')return kpi([['Cases out',LAB.length],['Due this week',LAB.filter(l=>l.wk).length],['Running late',LAB.filter(l=>l.pc==='warn').length],['Fittings moved',1]]);
  if(tab==='marketing'){const t=k=>MKT.reduce((s,m)=>s+m[k],0);return kpi([['Enquiries',t('leads')],['Booked',t('booked')],['Showed up',t('att')],['Accepted treatment','R '+rand(t('acc'))]])}
  if(tab==='notes')return kpi([['Notes drafted today',1],['Awaiting approval',noteOk?0:1],['Dictation consent',ip.cons.dictation?'On file':'Not on file']]);
  const wk=WEEK.reduce((s,d)=>s+dayStats(d.d).booked,0),sel=dayOf(calSel),ds=dayStats(calSel);
  const rec=step>=7?78850:step>=4?78200:76350;
  return kpi([[`Booked ${sel.short}`,ds.booked],['Booked this week',wk],[`Free time ${sel.short}`,hm(ds.freeMin)],['Recovered this month','R '+rand(rec)]]);
}
function row(t,n,sub,pill,pc,note,cls){
  return `<li class="${cls||''}"><time>${t}</time><div class="who"><b>${esc(n)}</b>${sub?`<span>${esc(sub)}</span>`:''}${note?`<span class="note">${esc(note)}</span>`:''}</div>${pill?`<span class="pill ${pc}">${esc(pill)}</span>`:'<span></span>'}</li>`;
}
/* ---------- calendar ---------- */
const toMin=t=>{const[h,m]=t.split(':').map(Number);return h*60+m};
const toTime=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const dayOf=d=>WEEK.find(w=>w.d===d);
function storyDayBookings(){
  const b=[
    {start:'08:00',dur:45,name:'Sipho Khumalo',svc:'Scale and polish · Hygienist',pill:'Confirmed',pc:'ok'},
    {start:'09:00',dur:30,name:'Lerato Naidoo',svc:'Ceramic braces adjustment 5 of 14 · Dr Mokoena',pill:'Confirmed',pc:'ok'},
    {start:'10:15',dur:60,name:'Pieter van Wyk',svc:'Root canal, visit 2 of 3 · Dr Mokoena',pill:'Confirmed',pc:'ok'},
    step<4?{start:'11:30',dur:60,name:'Marcus Pillay',svc:'Implant, stage 2 of 3 · Dr Mokoena',pill:'Confirmed',pc:'ok'}
      :{start:'11:30',dur:30,name:'Anele Dube',svc:'Check-up · Dr Mokoena',pill:'Refilled',pc:'info',note:'From the waitlist. Marcus Pillay cancelled and moved to Tue 22 Dec 10:00.'},
    {start:'15:30',dur:60,name:'Zanele Ndlovu',svc:'Whitening, session 1 of 2 · Hygienist',pill:'Confirmed',pc:'ok'}
  ];
  if(step>1){
    const st=step===2?['Booked','info']:step<=4?['Confirmed','ok']:step===5?['At reception','info']:step===6?['Arrived 14:23','now']:['Seen','ok'];
    b.push({start:'14:30',dur:45,name:'Naledi Dlamini',svc:'Braces consultation · new patient · Dr Mokoena',pill:st[0],pc:st[1],note:step===2?'Booked by the assistant from an Instagram ad.':''});
  }
  return b;
}
function dayBookings(date){
  const base=date===STORY_DAY?storyDayBookings():(DAY_BOOKINGS[date]||[]).map(([start,dur,name,svc])=>({start,dur,name,svc,pill:'Booked',pc:'ok'}));
  return base.concat(ONLINE.filter(o=>o.date===date).map(o=>({start:o.start,dur:o.dur,name:o.name,svc:o.svc,pill:'Booked online',pc:'info',note:'Booked on the patient booking page.'})))
    .sort((a,b)=>toMin(a.start)-toMin(b.start));
}
function busyRanges(date){
  const day=dayOf(date),r=dayBookings(date).map(b=>[toMin(b.start),toMin(b.start)+b.dur]);
  if(day&&day.lunch)r.push([toMin(LUNCH[0]),toMin(LUNCH[1])]);
  return r;
}
/* Start times every 30 minutes where a visit of `dur` minutes fits before closing without overlapping anything. */
function freeSlots(date,dur){
  const day=dayOf(date);if(!day)return [];
  const busy=busyRanges(date),out=[];
  for(let s=toMin(day.open);s+dur<=toMin(day.close);s+=30){if(!busy.some(([a,b])=>s<b&&s+dur>a))out.push(toTime(s))}
  return out;
}
function dayStats(date){
  const day=dayOf(date),list=dayBookings(date);
  const open=toMin(day.close)-toMin(day.open)-(day.lunch?60:0);
  const used=list.reduce((s,b)=>s+b.dur,0);
  return {booked:list.length,open,used,freeMin:Math.max(0,open-used),slots:freeSlots(date,30).length};
}
const hm=m=>`${Math.floor(m/60)}h${m%60?' '+(m%60)+'m':''}`;
function nextSlotsText(){
  const out=[];
  WEEK.filter(d=>d.d>=BOOK_FROM).forEach(d=>freeSlots(d.d,30).slice(0,1).forEach(t=>out.length<3&&out.push(`${d.short} ${t}`)));
  return out.length?out.join(', '):'fully booked this week';
}
function calendarHTML(){
  const week=`<div class="week-scroll"><div class="week">${WEEK.map(d=>{
    const s=dayStats(d.d),pct=Math.round(s.used/s.open*100);
    return `<button class="day${d.d===calSel?' sel':''}" data-day="${d.d}" aria-pressed="${d.d===calSel}"><span class="dname">${d.short}${d.d===STORY_DAY?' · today':''}</span><b>${s.booked}</b><span class="dl">patients booked</span><span class="util" aria-hidden="true"><i style="width:${pct}%"></i></span><span class="dl">${s.slots} free slots</span></button>`;
  }).join('')}</div></div>`;
  const day=dayOf(calSel),s=dayStats(calSel),list=dayBookings(calSel);
  const items=list.map(b=>({t:toMin(b.start),html:row(b.start,b.name,`${b.svc} · ${b.dur} min`,b.pill,b.pc,b.note)}));
  if(day.lunch)items.push({t:toMin(LUNCH[0]),html:row(LUNCH[0],'Lunch','','','','','lunch')});
  const busy=busyRanges(calSel).sort((a,b)=>a[0]-b[0]);let cur=toMin(day.open);
  busy.concat([[toMin(day.close),toMin(day.close)]]).forEach(([a,b])=>{
    if(a-cur>=30)items.push({t:cur,html:`<li class="free"><time>${toTime(cur)}</time><div class="who"><b>Free until ${toTime(a)}</b><span>${a-cur} minutes open for booking</span></div><span class="pill">Open</span></li>`});
    cur=Math.max(cur,b);
  });
  items.sort((a,b)=>a.t-b.t);
  let checked='';
  if(calSel===STORY_DAY&&step>=6){
    const f=flags(),c=ip.cons;
    checked=`<div class="card ${f.length?'crit':''}"><h4>Naledi Dlamini checked in at 14:23</h4>${f.length?`<div class="flagrow">${f.map(x=>`<span class="flag">${esc(x)}</span>`).join('')}</div>`:'<p class="muted">No medical flags.</p>'}
    <ul class="docs"><li>Patient file ${esc(PRACTICE.fileNo)} opened and signed</li><li>Medical history updated today</li><li class="${c.treatment?'':'off'}">Treatment consent</li><li class="${c.xray?'':'off'}">X-ray consent</li><li class="${c.fee?'':'off'}">Fee and cancellation policy</li><li class="${c.popia?'':'off'}">Privacy notice (POPIA)</li><li class="${c.dictation?'':'off'}">Dictation consent</li><li class="${c.marketing?'':'off'}">WhatsApp offers opt-in</li></ul>
    ${pf?`<div class="filerow"><div><b>Patient file ${esc(PRACTICE.fileNo)}</b><span class="store-line ${pf.storage}">${esc(storageText())}</span></div><div class="fileact">${fileButtons()}</div></div>`:''}</div>`;
  }
  return week+`<div class="dayhead"><h4>${esc(day.long)} · ${s.booked} patients booked</h4><span class="muted">${hm(s.freeMin)} free · ${s.slots} free 30-minute slots</span></div>`+checked+`<ul class="list">${items.map(i=>i.html).join('')}</ul>`;
}

/* ---------- patient booking page ---------- */
function bookHTML(){
  if(bk.done){
    const b=bk.done;
    return `<div class="bk-done"><div class="tick" aria-hidden="true">✓</div><h3>You're booked</h3><p><b>${esc(b.svc)}</b> on ${esc(b.long)} at ${esc(b.start)}.</p><p class="muted">The confirmation is on its way to ${esc(b.cell)} on WhatsApp. Reply there to move or cancel.</p><button class="btn" id="bkAgain">Book another visit</button></div>`;
  }
  const svc=SERVICES.find(s=>s[0]===bk.svc)||SERVICES[0];
  const days=WEEK.filter(d=>d.d>=BOOK_FROM).map(d=>Object.assign({},d,{free:freeSlots(d.d,svc[2])}));
  if(!days.some(d=>d.d===bk.day&&d.free.length))bk.day=(days.find(d=>d.free.length)||{}).d||null;
  const day=days.find(d=>d.d===bk.day);
  if(bk.slot&&!(day&&day.free.includes(bk.slot)))bk.slot=null;
  return `<div class="bk-head"><p class="eyebrow">Bright Dental Studio</p><h3>Book a visit</h3><p class="muted">You only see times that fit the treatment you choose.</p></div>
    <div class="bk-step"><p class="bk-lbl">1. What do you need?</p><div class="chips">${SERVICES.map(s=>`<button data-svc="${s[0]}" aria-pressed="${s[0]===svc[0]}">${esc(s[1])} · ${s[2]} min</button>`).join('')}</div></div>
    <div class="bk-step"><p class="bk-lbl">2. Choose a day</p><div class="bk-days">${days.map(d=>`<button data-bday="${d.d}" aria-pressed="${d.d===bk.day}" ${d.free.length?'':'disabled'}><b>${d.short}</b><span>${d.free.length?d.free.length+' free':'Full'}</span></button>`).join('')}</div></div>
    <div class="bk-step"><p class="bk-lbl">3. Choose a time${day?' on '+esc(day.long):''}</p>${day?`<div class="bk-slots">${day.free.map(t=>`<button data-slot="${t}" aria-pressed="${t===bk.slot}">${t}</button>`).join('')}</div>`:'<p class="muted">No free times this week. Message us on WhatsApp and we will add you to the waitlist.</p>'}</div>
    <div class="bk-step"><p class="bk-lbl">4. Your details</p><div class="fields"><div class="field"><label for="bk-name">Full name</label><input id="bk-name" data-bk="name" value="${esc(bk.name)}" autocomplete="off"></div><div class="field"><label for="bk-cell">Cell number</label><input id="bk-cell" data-bk="cell" type="tel" value="${esc(bk.cell)}" autocomplete="off"></div></div></div>
    ${bk.err?`<p class="bk-err" role="alert">${esc(bk.err)}</p>`:''}
    <button class="btn primary bk-go" id="bkGo" ${bk.slot?'':'disabled'}>${bk.slot&&day?`Book ${esc(svc[1].toLowerCase())}, ${day.short} at ${bk.slot}`:'Choose a time to book'}</button>
    <p class="dp-foot">Sample practice. Bookings stay in this demo.</p>`;
}
function renderBook(){$('#book').innerHTML=bookHTML()}
function confirmBooking(){
  const svc=SERVICES.find(s=>s[0]===bk.svc),day=dayOf(bk.day);
  if(!svc||!day||!bk.slot)return;
  if(!bk.name.trim()||!bk.cell.trim()){bk.err='Add your name and cell number so we can confirm on WhatsApp.';renderBook();return}
  if(!freeSlots(bk.day,svc[2]).includes(bk.slot)){bk.err='That time was just taken. Choose another.';bk.slot=null;renderBook();return}
  const b={date:bk.day,start:bk.slot,dur:svc[2],name:bk.name.trim(),svc:svc[1],cell:bk.cell.trim(),long:day.long,short:day.short};
  ONLINE.push(b);bk.done=b;bk.err='';lastOnline=b;calSel=b.date;
  EXTRA_FEED.push([LAST,'Mon 19:46',`${b.name} booked ${b.svc.toLowerCase()} online for ${b.short} at ${b.start}. WhatsApp confirmation sent.`]);
  DYN_MSGS.push({s:LAST,c:'thandi',f:'out',t:`Booked: ${b.svc} on ${b.long} at ${b.start}. You will get a reminder 2 days before. Reply 2 to move it or 3 to cancel.`,tm:'19:46'});
  renderBook();renderDash();renderPhone(false);
}

function patientList(){
  const L=[
    {n:'Lerato Naidoo',c:['braces'],svc:'Ceramic braces',prog:'Adjustment 5 of 14',left:'9 visits left, about 13 months',next:'Thu 17 Dec 09:00'},
    {n:'Thabo Sithole',c:['braces'],svc:'Clear aligners',prog:'Tray 9 of 22',left:'13 trays left, about 6 months',next:'Wed 13 Jan 11:00'},
    {n:'Pieter van Wyk',c:['root'],svc:'Root canal',prog:'Visit 2 of 3',left:'1 visit left',next:'Thu 17 Dec 10:15'},
    {n:'Marcus Pillay',c:['implant'],svc:'Implant',prog:'Stage 2 of 3',left:'1 stage left, then crown',next:step>=4?'Tue 22 Dec 10:00':'Thu 17 Dec 11:30'},
    {n:'Fatima Cassim',c:['implant'],svc:'Implant',prog:'Complete',left:'Review in 6 months',next:'Tue 1 Jun 09:00'},
    {n:'Sipho Khumalo',c:['hygiene'],svc:'Scale and polish',prog:'6-month recall',left:'Recall cycle',next:'Thu 17 Dec 08:00'},
    {n:'Anele Dube',c:['hygiene'],svc:'Check-up',prog:step>=4?'Booked from waitlist':'On the waitlist',left:'Wants an earlier slot',next:step>=4?'Thu 17 Dec 11:30':'None yet'},
    {n:'Zanele Ndlovu',c:['white'],svc:'Whitening',prog:'Session 1 of 2',left:'1 session left',next:'Thu 17 Dec 15:30'}
  ];
  const nl=step===1?{svc:'Enquiry via Instagram ad',prog:'New lead',left:'Consultation not booked yet',next:'3 slots offered'}
    :step<=5?{svc:'Braces consultation',prog:'New patient',left:'Consultation booked',next:'Thu 17 Dec 14:30'}
    :step===6?{svc:'Braces consultation',prog:'Checked in',left:'With the dentist',next:'Today 14:30'}
    :{svc:'Ceramic braces',prog:'Plan quoted R 28 500',left:'Awaiting signature, follow-up queued',next:'After the plan is signed'};
  L.unshift(Object.assign({n:'Naledi Dlamini',c:['new','braces']},nl));
  return L;
}
const CATS=[['all','All'],['braces','Braces'],['implant','Implants'],['root','Root canals'],['hygiene','Hygiene'],['white','Whitening'],['new','New']];
function patientsHTML(){
  const L=patientList();
  const chips=CATS.map(([k,l])=>{const n=k==='all'?L.length:L.filter(p=>p.c.includes(k)).length;return `<button data-f="${k}" aria-pressed="${filter===k}">${l} ${n}</button>`}).join('');
  const rows=L.filter(p=>filter==='all'||p.c.includes(filter)).map(p=>`<li class="pat"><div class="top"><b>${esc(p.n)}</b><span class="pill info">${esc(p.svc)}</span>${p.c.includes('new')?'<span class="pill warn">New patient</span>':''}</div><div class="meta">${esc(p.prog)} · ${esc(p.left)} · Next: ${esc(p.next)}</div></li>`).join('');
  return `<div class="chips" id="chips">${chips}</div><ul class="list">${rows}</ul>`;
}
function activityHTML(){
  const L=FEED.concat(step>=5&&pf?[[5,'Thu 14:23',`Patient file ${PRACTICE.fileNo} opened and signed on the iPad. ${storageText()}`]]:[]).concat(EXTRA_FEED).filter(f=>f[0]<=step).reverse();
  return `<ul class="list feed">${L.map(f=>`<li><time>${esc(f[1])}</time><div class="who">${esc(f[2])}</div></li>`).join('')}</ul>`;
}
function callsHTML(){
  return `<ul class="list cols3">${CALLS.map(c=>`<li><time>${esc(c[0])}</time><div class="who"><b>${esc(c[1])} · ${esc(c[2])}</b><span>${esc(c[3])}</span></div><span class="pill ${c[4]}">${esc(c[5])}</span></li>`).join('')}</ul>`;
}
function claimsHTML(){
  const est=`<div class="card"><h4>Estimate sent to Karabo Mthembu</h4><ul class="docs"><li>Implant plan R 17 000</li><li>Scheme estimate R 6 500, patient portion R 10 500 (about R 440 a month over 24 months)</li><li>Pre-authorisation requested, waiting for the scheme</li></ul><p class="muted">An estimate only. The scheme confirms the final amount.</p></div>`;
  const rows=CLAIMS.map(c=>`<li><div class="who"><b>${esc(c.n)} · ${esc(c.p)}</b><span>R ${rand(c.billed)} billed${c.owed?` · R ${rand(c.owed)} outstanding`:''}${c.days?` · ${c.days} days`:''}</span><span class="note">${esc(c.note)}</span></div><span class="pill ${c.pc}">${esc(c.pill)}</span></li>`).join('');
  return est+`<ul class="list two">${rows}</ul>`;
}
function labHTML(){
  return `<ul class="list two">${LAB.map(l=>`<li><div class="who"><b>${esc(l.n)} · ${esc(l.w)}</b><span>${esc(l.lab)} · sent ${esc(l.sent)} · due ${esc(l.due)}</span><span class="note">Fitting ${esc(l.fit)}</span></div><span class="pill ${l.pc}">${esc(l.pill)}</span></li>`).join('')}</ul>`;
}
function marketingHTML(){
  const mx=Math.max(...MKT.map(m=>m.acc));
  const rows=MKT.map(m=>`<tr><td>${esc(m.s)}</td><td>${m.spend?'R '+rand(m.spend):'Free'}</td><td>${m.leads}</td><td>${m.booked}</td><td>${m.att}</td><td>R ${rand(m.acc)}<div class="mbar" style="width:${Math.round(m.acc/mx*100)}%"></div></td><td>${m.spend?'R '+Math.round(m.spend/m.att):'–'}</td><td>${m.spend?'R '+(m.acc/m.spend).toFixed(1):'–'}</td></tr>`).join('');
  const ig=MKT[0],fb=MKT[1],best=MKT.reduce((a,b)=>b.att/b.leads>a.att/a.leads?b:a);
  return `<div class="tblwrap"><table class="tbl"><thead><tr><th>Source</th><th>Spend</th><th>Enquiries</th><th>Booked</th><th>Showed up</th><th>Accepted treatment</th><th>Cost per patient seen</th><th>Return per R1</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="insight">${esc(ig.s)} costs R ${Math.round(ig.spend/ig.att)} per patient who showed up. ${esc(fb.s)} costs R ${Math.round(fb.spend/fb.att)}. ${esc(best.s)} turns ${best.att} of ${best.leads} enquiries into visits, the best rate of any source.</p>`;
}
/* ---------- AI voice notes ----------
   Dictation engines, best first:
   1. claude  : Claude's dictation, when the page runs inside Claude
   2. server  : record audio, transcribe on the note server (ElevenLabs Speech to Text)
   3. browser : the browser's own speech recognition (Chrome, Edge)
   Note writing: Claude inside Claude, otherwise the note server (Claude API). */
const API_BASE=((window.DA_CONFIG&&window.DA_CONFIG.apiBase)||'').replace(/\/$/,'');
const VOICE={dict:null,sample:null,api:{transcribe:false,notes:false,files:false},sr:window.SpeechRecognition||window.webkitSpeechRecognition||null};
const notes={text:'',partial:'',state:'idle',busy:false,ai:null,err:''};
let recorder=null,srInst=null;

function micEngine(){
  if(VOICE.dict)return 'claude';
  if(VOICE.api.transcribe&&navigator.mediaDevices&&window.MediaRecorder)return 'server';
  if(VOICE.sr)return 'browser';
  return null;
}
function noteEngine(){return VOICE.sample?'claude':VOICE.api.notes?'server':null}
const ENGINE_LINE={
  claude:'Dictation by Claude.',
  server:'Recorded, then transcribed by your note server. Audio is not kept.',
  browser:'Live speech-to-text by your browser. Chrome sends the audio to its speech service.',
  none:'Dictation needs Chrome or Edge, the note server, or this demo opened in Claude. You can type instead.'
};
const WRITER_LINE={claude:'Notes are written by Claude.',server:'Notes are written by your note server (Claude API).',none:'AI note writing needs the note server, or this demo opened in Claude.'};

function refreshNotes(){if(tab==='notes')renderDash()}
function syncText(){const t=$('#dictText');if(t)t.value=notes.text+(notes.partial?(notes.text?' ':'')+notes.partial:'')}
function appendText(s){s=String(s||'').trim();if(!s)return;notes.text=(notes.text.trim()?notes.text.trim()+' ':'')+s}
function finishTyping(){if(dict.t){clearInterval(dict.t);dict.t=null}if(!dict.done){dict.done=true;notes.text=DICT}}

function micToggle(){
  const eng=micEngine();if(!eng)return;
  if(!ip.cons.dictation){notes.err='This patient has not consented to dictation, so the microphone stays off.';refreshNotes();return}
  const live=notes.state==='listening'||notes.state==='recording';
  if(eng==='claude'){
    if(live){VOICE.dict.stop().catch(()=>{});return}
    const p=VOICE.dict.start();  /* called straight from the click */
    finishTyping();notes.err='';notes.state='listening';refreshNotes();
    p.catch(e=>{
      const c=String((e&&(e.code||e.message))||e);
      notes.state='idle';
      if(c.includes('not_granted')){VOICE.dict=null;notes.err='Microphone access was declined, so dictation is off. You can still type.'}
      else if(!c.includes('dismissed'))notes.err='Dictation could not start. Try again, or type the notes.';
      refreshNotes();
    });
    return;
  }
  if(eng==='server'){if(live){recorder&&recorder.stop();return}finishTyping();notes.err='';startRecording();return}
  if(live){srInst&&srInst.stop();return}
  finishTyping();notes.err='';startBrowserSpeech();
}
function stopVoice(){
  if(notes.state==='listening'&&VOICE.dict)VOICE.dict.stop().catch(()=>{});
  if(recorder&&recorder.state==='recording')recorder.stop();
  if(srInst)srInst.stop();
}
async function startRecording(){
  let stream;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}
  catch(_){notes.err='The microphone could not be opened. Check the browser permission, or type the notes.';refreshNotes();return}
  const chunks=[];
  recorder=new MediaRecorder(stream);
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  recorder.onstop=async()=>{
    stream.getTracks().forEach(t=>t.stop());
    notes.state='transcribing';refreshNotes();
    try{
      const fd=new FormData();
      fd.append('audio',new Blob(chunks,{type:recorder.mimeType||'audio/webm'}),'dictation.webm');
      fd.append('dictation_consent',String(!!ip.cons.dictation));
      const r=await fetch(API_BASE+'/api/transcribe',{method:'POST',body:fd});
      const j=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(j.error||'Transcription failed.');
      appendText(j.text);
    }catch(e){notes.err=e.message||'Transcription failed.'}
    recorder=null;notes.state='idle';refreshNotes();
  };
  recorder.start();notes.state='recording';refreshNotes();
}
function startBrowserSpeech(){
  const r=new VOICE.sr();
  r.lang='en-ZA';r.continuous=true;r.interimResults=true;
  r.onresult=e=>{
    let interim='';
    for(let i=e.resultIndex;i<e.results.length;i++){const res=e.results[i];if(res.isFinal)appendText(res[0].transcript);else interim+=res[0].transcript}
    notes.partial=interim;syncText();
  };
  r.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed'){VOICE.sr=null;notes.err='Microphone access was declined. You can still type the notes.'}};
  r.onend=()=>{srInst=null;notes.state='idle';notes.partial='';refreshNotes()};
  try{r.start();srInst=r;notes.state='listening';refreshNotes()}catch(_){notes.err='Dictation could not start.';refreshNotes()}
}

function noteContext(){
  return {
    patient:'Naledi Dlamini',visit:'Braces consultation, new patient, Thu 17 Dec, Dr Mokoena',
    checkin_medical_flags:flags(),dictation_consent:!!ip.cons.dictation,
    price_list_zar:PRICE_LIST.map(([item,price])=>({item,price}))
  };
}
const NOTE_RULES=`You are a clinical scribe for a South African dental practice. Turn the dentist's dictation into a structured draft clinical note that the dentist will review before anything is saved.
Rules:
- Use only what the dictation and the check-in context say. Never invent findings, tooth numbers, diagnoses or prices.
- Use FDI tooth numbering when the dentist names teeth.
- Quote items must come from the practice price list. If a needed item is not on the list, set amount_zar to null.
- Describe billable items in words. Do not give tariff or procedure codes.
- Put every medical alert from the check-in context and the dictation in "alerts".
- List anything a complete note would normally need but the dictation does not say under "missing".
- Plain clinical English, short phrases.
Return only JSON, with no other text, in exactly this shape:
{"reason":"","findings":[""],"alerts":[""],"plan":"","quote_items":[{"item":"","amount_zar":0}],"claim_lines":[""],"follow_up":"","missing":[""]}`;

function normalizeNote(n){
  const arr=v=>Array.isArray(v)?v.map(x=>String(x)).filter(Boolean):v?[String(v)]:[];
  if(!n||typeof n!=='object')throw new Error('The AI did not return a note. Try again.');
  return {
    reason:String(n.reason||''),findings:arr(n.findings),alerts:arr(n.alerts),plan:String(n.plan||''),
    quote_items:(Array.isArray(n.quote_items)?n.quote_items:[]).map(q=>({item:String(q&&q.item||''),amount_zar:typeof(q&&q.amount_zar)==='number'?q.amount_zar:null})).filter(q=>q.item),
    claim_lines:arr(n.claim_lines),follow_up:String(n.follow_up||''),missing:arr(n.missing)
  };
}
async function writeNote(){
  finishTyping();
  const text=notes.text.trim().slice(0,8000);
  if(!text||notes.busy)return;
  const eng=noteEngine();
  if(!eng){notes.err=WRITER_LINE.none;refreshNotes();return}
  if(!ip.cons.dictation){notes.err='This patient has not consented to dictation, so the AI note writer stays off.';refreshNotes();return}
  notes.busy=true;notes.err='';noteOk=false;refreshNotes();
  try{
    let raw;
    if(eng==='claude'){
      raw=await VOICE.sample.json(`${NOTE_RULES}\n\nCheck-in context:\n${JSON.stringify(noteContext())}\n\nDictation:\n"""${text}"""`,{modelTier:'default'});
    }else{
      const r=await fetch(API_BASE+'/api/notes',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({transcript:text,context:noteContext()})});
      raw=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(raw.error||'The note server returned an error.');
    }
    notes.ai=normalizeNote(raw);
  }catch(e){
    const c=String((e&&(e.code||''))||'');
    if(c==='not_granted'){VOICE.sample=null;notes.err='AI note writing was not allowed. The sample note is shown instead.'}
    else if(c==='rate_limited')notes.err='Too many requests just now. Wait a minute, then try again.';
    else notes.err=(e&&e.message)||'The note could not be written. Try again.';
  }
  notes.busy=false;refreshNotes();
}

function noteCardHTML(){
  const n=notes.ai||Object.assign({},SAMPLE_NOTE,{alerts:flags()});
  const list=a=>a.length?`<ul>${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<span class="muted">None</span>';
  const quote=n.quote_items.length?`<ul>${n.quote_items.map(q=>`<li>${esc(q.item)}: ${q.amount_zar==null?'price to confirm':'R '+rand(Math.round(q.amount_zar))}</li>`).join('')}</ul>`:'<span class="muted">None</span>';
  return `<div class="card cnote"><div class="cn-head"><h4>Draft note · Naledi Dlamini · Thu 17 Dec</h4><span class="pill ${notes.ai?'info':''}">${notes.ai?'Written by AI from the dictation':'Sample note'}</span></div><dl>
    <div><dt>Reason for visit</dt><dd>${esc(n.reason)||'<span class="muted">Not stated</span>'}</dd></div>
    <div><dt>Findings</dt><dd>${list(n.findings)}</dd></div>
    <div><dt>Alerts</dt><dd>${n.alerts.length?n.alerts.map(x=>`<span class="flag">${esc(x)}</span>`).join(' '):'<span class="muted">None recorded</span>'}</dd></div>
    <div><dt>Plan</dt><dd>${esc(n.plan)||'<span class="muted">Not stated</span>'}</dd></div>
    <div><dt>Quote</dt><dd>${quote}</dd></div>
    <div><dt>Claim lines, for the dentist to confirm</dt><dd>${list(n.claim_lines)}</dd></div>
    <div><dt>Follow-up</dt><dd>${esc(n.follow_up)||'<span class="muted">None</span>'}</dd></div>
    ${n.missing.length?`<div class="missing"><dt>Not in the dictation yet</dt><dd>${list(n.missing)}</dd></div>`:''}</dl>
    <p class="muted">${ip.cons.dictation?'Dictation consent is on file from check-in.':'No dictation consent on file.'} Nothing is saved to the record until Dr Mokoena approves.</p>
    <div><button class="btn primary" id="approve" ${noteOk?'disabled':''}>${noteOk?'Approved and saved to record':'Approve and save to record'}</button></div></div>`;
}
function notesHTML(){
  const eng=micEngine(),wr=noteEngine(),live=notes.state==='listening'||notes.state==='recording';
  const status=notes.state==='listening'?['Listening','now']:notes.state==='recording'?['Recording','now']:notes.state==='transcribing'?['Transcribing','info']:notes.busy?['Writing the note','info']:!dict.done?['Playing voice note','info']:['Ready',''];
  const micLabel=live?'Stop':notes.state==='transcribing'?'Transcribing…':'Dictate';
  let h=`<div class="dictpanel">
    <div class="dp-head"><p class="eyebrow">Dictation · Naledi Dlamini</p><span class="pill ${status[1]}">${status[0]}</span></div>
    <label class="sr" for="dictText">Dictation text</label>
    <textarea id="dictText" rows="5" placeholder="Press Dictate and speak, or type the consultation notes here.">${esc(notes.text+(notes.partial?' '+notes.partial:''))}</textarea>
    <div class="dp-actions">
      ${eng?`<button class="btn mic${live?' on':''}" id="mic" ${notes.state==='transcribing'||!ip.cons.dictation?'disabled':''}><span class="dot" aria-hidden="true"></span>${micLabel}</button>`:''}
      <button class="btn ghost" id="useSample">Use sample dictation</button>
      <button class="btn ghost" id="clearDict">Clear</button>
      <button class="btn primary" id="writeNote" ${notes.busy||live||!wr?'disabled':''}>${notes.busy?'Writing the note…':'Write the note with AI'}</button>
    </div>
    <p class="dp-foot">${ENGINE_LINE[eng||'none']} ${WRITER_LINE[wr||'none']}</p>
  </div>`;
  if(notes.err)h+=`<div class="alert warn" role="alert"><span class="ic">!</span><span>${esc(notes.err)}</span></div>`;
  if(!dict.done)return h;
  return h+noteCardHTML();
}
function startDictation(){
  dict.i=0;dict.done=false;notes.text='';
  dict.t=setInterval(()=>{
    dict.i++;
    notes.text=dict.words.slice(0,dict.i).join(' ');syncText();
    if(dict.i>=dict.words.length){clearInterval(dict.t);dict.t=null;dict.done=true;refreshNotes()}
  },90);
}
async function initVoice(){
  const tasks=[];
  if(window.claude&&typeof window.claude.use==='function'){
    tasks.push(window.claude.use('dictation').then(d=>{
      if(!d)return;
      VOICE.dict=d;
      d.onPartial(({text})=>{notes.partial=text||'';syncText()});
      d.onFinal(({text})=>{appendText(text);notes.partial='';syncText()});
      d.onState(({state})=>{const s=state==='listening'?'listening':'idle';if(s!=='listening')notes.partial='';if(s!==notes.state){notes.state=s;refreshNotes()}});
    }).catch(()=>{}));
    tasks.push(window.claude.use('sample').then(s=>{if(s)VOICE.sample=s}).catch(()=>{}));
  }
  if(location.protocol.startsWith('http')){
    tasks.push(fetch(API_BASE+'/api/health').then(r=>r.ok?r.json():null).then(j=>{if(j&&j.ok)VOICE.api={transcribe:!!j.transcription,notes:!!j.notes,files:!!j.files}}).catch(()=>{}));
  }
  tasks.forEach(t=>t.then(refreshNotes));
}

const SCENE_TAB={8:'calls',9:'claims',10:'lab',11:'marketing',12:'notes',13:'calendar'};
const TABS=[['calendar','Calendar'],['patients','Patient book'],['activity','Activity'],['calls','Missed calls'],['claims','Medical aid'],['lab','Lab cases'],['marketing','Marketing'],['notes','Clinical notes']];
const CORE_TABS=['calendar','patients','activity'];
const TAB_TITLE={calendar:'Calendar · week of 14 December',patients:'Patient book',activity:'Activity',calls:'Missed calls',claims:'Medical aid',lab:'Lab cases',marketing:'Marketing, last 30 days',notes:'Clinical notes'};
const RENDER={calendar:calendarHTML,patients:patientsHTML,activity:activityHTML,calls:callsHTML,claims:claimsHTML,lab:labHTML,marketing:marketingHTML,notes:notesHTML};
const visibleTabs=()=>TABS.filter(t=>CORE_TABS.includes(t[0])||t[0]===SCENE_TAB[step]);

function renderDash(){
  const vt=visibleTabs(),key=vt.map(t=>t[0]).join(),tb=$('#tabs');
  if(tb.dataset.key!==key){tb.dataset.key=key;tb.innerHTML=vt.map(t=>`<button data-tab="${t[0]}" aria-pressed="false">${t[1]}</button>`).join('')}
  tb.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab));
  $('#dTitle').textContent=TAB_TITLE[tab];
  $('#dash').innerHTML=alertHTML()+kpiHTML()+RENDER[tab]();
}

/* ---------- navigation ---------- */
function go(n){
  n=Math.max(1,Math.min(LAST,n));
  const fwd=n===step+1;
  if(n<5){ipReset('idle');ip.completed=false;pf=null}
  else if(n===5){ipReset('welcome');ip.completed=false;pf=null}
  else{if(!ip.completed){ipAuto();createFile(false)}ip.screen=n>=8?'idle':'done'}
  if(n!==step)noteOk=false;
  step=n;
  clearInterval(dict.t);dict.t=null;dict.i=0;dict.done=true;
  stopVoice();
  if(n===12){notes.text=DICT;notes.partial='';notes.ai=null;notes.err='';notes.busy=false}
  if(n===12&&fwd&&!reduceMotion())startDictation();
  tab=SCENE_TAB[n]||(visibleTabs().some(t=>t[0]===tab)?tab:'calendar');
  if(n!==LAST)calSel=STORY_DAY;
  view=n===5?'ipad':n===LAST?'book':'dash';
  renderArch();renderCaption();renderPhone(fwd);renderView();renderIpad();renderBook();renderDash();
  if(n===LAST)stop();
}
function stop(){if(timer){clearInterval(timer);timer=null}$('#play').textContent='Play'}

/* ---------- events ---------- */
$('#teeth').addEventListener('click',e=>{const b=e.target.closest('.tooth');if(!b)return;stop();go(+b.dataset.n)});
$('#next').addEventListener('click',()=>{stop();go(step+1)});
$('#back').addEventListener('click',()=>{stop();go(step-1)});
$('#play').addEventListener('click',()=>{
  if(timer){stop();return}
  if(step===LAST)go(1);
  timer=setInterval(()=>{
    if(step===5&&!ip.completed)return;
    if(step>=LAST){stop();return}
    go(step+1);
  },6500);
  $('#play').textContent='Pause';
});
document.addEventListener('keydown',e=>{
  if(e.target.closest('input,textarea,select,canvas,[contenteditable]'))return;
  if(e.key==='ArrowRight'){stop();go(step+1)}
  if(e.key==='ArrowLeft'){stop();go(step-1)}
});
$('#viewsw').addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(!b)return;view=b.dataset.view;renderView();if(view==='ipad')renderIpad();if(view==='book')renderBook();if(view==='dash')renderDash()});
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(!b)return;tab=b.dataset.tab;renderDash()});
document.addEventListener('click',e=>{
  const f=e.target.closest('[data-file]');if(!f)return;
  if(f.dataset.file==='print')printFile();else downloadFile();
});
$('#dash').addEventListener('click',e=>{
  if(e.target.closest('#approve')){noteOk=true;renderDash();return}
  if(e.target.closest('#mic')){micToggle();return}
  if(e.target.closest('#writeNote')){writeNote();return}
  if(e.target.closest('#useSample')){finishTyping();notes.text=DICT;notes.partial='';notes.err='';refreshNotes();return}
  if(e.target.closest('#clearDict')){finishTyping();notes.text='';notes.partial='';notes.ai=null;notes.err='';noteOk=false;refreshNotes();return}
  const day=e.target.closest('[data-day]');if(day){calSel=day.dataset.day;renderDash();return}
  const b=e.target.closest('#chips [data-f]');if(!b)return;filter=b.dataset.f;renderDash();
});
$('#book').addEventListener('click',e=>{
  const s=e.target.closest('[data-svc]'),d=e.target.closest('[data-bday]'),t=e.target.closest('[data-slot]');
  if(s){bk.svc=s.dataset.svc;bk.slot=null;bk.err='';renderBook();return}
  if(d){bk.day=d.dataset.bday;bk.slot=null;bk.err='';renderBook();return}
  if(t){bk.slot=t.dataset.slot;bk.err='';renderBook();return}
  if(e.target.closest('#bkGo')){confirmBooking();return}
  if(e.target.closest('#bkAgain')){bk.done=null;bk.slot=null;renderBook()}
});
$('#book').addEventListener('input',e=>{const k=e.target.dataset.bk;if(k)bk[k]=e.target.value});
$('#ipad').addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const a=b.dataset.act;
  if(a==='scan'){ip.screen='form';renderIpad()}
  else if(a==='tog'){
    const k=b.dataset.k;ip.med[k]=!ip.med[k];
    b.setAttribute('aria-checked',ip.med[k]);const sm=b.querySelector('small');if(sm)sm.hidden=!ip.med[k];
  }
  else if(a==='sig-clear'){ip.sig=null;const cv=$('#sig');if(cv)cv.getContext('2d').clearRect(0,0,cv.width,cv.height);upd()}
  else if(a==='demo-fill'){
    ip.cons.treatment=ip.cons.xray=ip.cons.fee=ip.cons.popia=ip.cons.dictation=true;
    $$('#ipad [data-c]').forEach(c=>{c.checked=!!ip.cons[c.dataset.c]});
    const cv=$('#sig');if(cv){cv.getContext('2d').clearRect(0,0,cv.width,cv.height);drawSample()}
    upd();
  }
  else if(a==='submit'){if(!valid())return;ip.screen='done';ip.completed=true;createFile(true);go(6)}
});
$('#dash').addEventListener('input',e=>{if(e.target.id==='dictText'){finishTyping();notes.text=e.target.value;notes.partial=''}});
$('#ipad').addEventListener('input',e=>{const f=e.target.dataset.f;if(f){ip.details[f]=e.target.value;upd()}});
$('#ipad').addEventListener('change',e=>{const c=e.target.dataset.c,f=e.target.dataset.f;if(c){ip.cons[c]=e.target.checked;upd()}if(f){ip.details[f]=e.target.value;upd()}});

/* Inside Claude: cloud storage for signed files and saving files for print. */
async function initStore(){
  if(!IN_CLAUDE)return;
  const [a,d]=await Promise.all([window.claude.use('assets').catch(()=>null),window.claude.use('downloads').catch(()=>null)]);
  STORE.assets=a;STORE.downloads=d;refreshFileViews();
}

buildArch();
go(1);
initVoice();
initStore();
