// ════════════════════════════════════════════════════════════
// PERSISTENT STORAGE LAYER
// Uses the browser's built-in localStorage so data survives a
// page refresh or closing/reopening this HTML file — no internet
// or server needed. Data is saved on THIS computer, in THIS browser.
// We keep three keys:
//   "hc_doctors"      → array of doctor objects
//   "hc_patients"      → object { username: patientObject }
//   "hc_appointments"  → { list: [...], counter: N }
// ════════════════════════════════════════════════════════════

let DOCTORS = [];      // in-memory cache, synced with localStorage
let PATIENTS = {};     // in-memory cache, synced with localStorage
let APPTS = [];        // in-memory cache, synced with localStorage
let APT_COUNTER = 0;

async function loadAllData(){
  try{
    const d = localStorage.getItem('hc_doctors');
    DOCTORS = d ? JSON.parse(d) : [];
  }catch(e){ DOCTORS = []; }

  try{
    const p = localStorage.getItem('hc_patients');
    PATIENTS = p ? JSON.parse(p) : {};
  }catch(e){ PATIENTS = {}; }

  try{
    const a = localStorage.getItem('hc_appointments');
    const parsed = a ? JSON.parse(a) : { list: [], counter: 0 };
    APPTS = parsed.list || [];
    APT_COUNTER = parsed.counter || 0;
  }catch(e){ APPTS = []; APT_COUNTER = 0; }
}

async function saveDoctors(){
  try{ localStorage.setItem('hc_doctors', JSON.stringify(DOCTORS)); }
  catch(e){ toast('Could not save doctor data. Your browser storage may be full.','e'); }
}
async function savePatients(){
  try{ localStorage.setItem('hc_patients', JSON.stringify(PATIENTS)); }
  catch(e){ toast('Could not save patient data. Your browser storage may be full.','e'); }
}
async function saveAppts(){
  try{ localStorage.setItem('hc_appointments', JSON.stringify({list:APPTS,counter:APT_COUNTER})); }
  catch(e){ toast('Could not save appointment data. Your browser storage may be full.','e'); }
}

// ════════════════════════════════════════════════════════════
// DATA ACCESS — same OOP-style methods as before, now storage-backed
// ════════════════════════════════════════════════════════════

// DoctorRegistry — ENCAPSULATION
const DR = {
  all()       { return DOCTORS; },
  available() { return DOCTORS.filter(d=>d.status==='available'); },
  find(id)    { return DOCTORS.find(d=>d.id===id)||null; },
  async add(d){ DOCTORS.push(d); await saveDoctors(); },
  async remove(id){ DOCTORS = DOCTORS.filter(d=>d.id!==id); await saveDoctors(); },
  async toggle(id){ const d=this.find(id); if(d) d.status = d.status==='available'?'unavailable':'available'; await saveDoctors(); }
};

// AuthService — ENCAPSULATION
const AUTH = {
  async register(u,pw,name,id,hist){
    if(PATIENTS[u]) return false;
    // Patient — INHERITANCE concept: name+id shared, plus own fields
    PATIENTS[u]={name,id,username:u,password:pw,history:hist,role:'Patient'};
    await savePatients();
    return true;
  },
  login(u,pw){ const p=PATIENTS[u]; return(p&&p.password===pw)?p:null; }
};

// PatientSession — kept in sessionStorage-like JS variable (per browser tab only)
const SES = { cur:null, login(p){this.cur=p;}, logout(){this.cur=null;}, get(){return this.cur;}, on(){return!!this.cur;} };

// AppointmentManager — ABSTRACTION
const APT = {
  async book(patient,doctor,dt){
    const a={id:'APT'+String(++APT_COUNTER).padStart(3,'0'),patient,doctor:{id:doctor.id,name:doctor.name,spec:doctor.spec},dateTime:dt,status:'PENDING'};
    // Schedulable interface concept: isAvailable() — POLYMORPHISM
    if(!doctor.slots.includes(dt)){
      doctor.slots.push(dt);
      a.status='CONFIRMED';
      await saveDoctors();
      notify(patient,`✓ Appointment (${a.id}) with Dr.${doctor.name} (${doctor.spec}) on ${dt} is CONFIRMED.`,'n');
    } else {
      a.status='SLOT_TAKEN';
      notify(patient,`✗ Slot "${dt}" with Dr.${doctor.name} is already taken. Choose another time.`,'e');
    }
    APPTS.push(a);
    await saveAppts();
    return a;
  },
  async cancel(id,by){
    const a=APPTS.find(x=>x.id===id&&(by==='admin'||x.patient.id===by.id));
    if(!a)                       return 'Appointment not found.';
    if(a.status==='CANCELLED')   return 'Already cancelled.';
    if(a.status==='SLOT_TAKEN')  return 'Was never confirmed.';
    a.status='CANCELLED';
    // freeSlot — release back to doctor
    const doc = DR.find(a.doctor.id);
    if(doc) doc.slots = doc.slots.filter(s=>s!==a.dateTime);
    await saveDoctors();
    await saveAppts();
    if(by!=='admin') notify(by,`Appointment (${id}) has been cancelled.`,'i');
    return 'ok';
  },
  forPatient(p){ return APPTS.filter(x=>x.patient.id===p.id); },
  all(){ return APPTS; }
};

function notify(patient,msg,type){
  if(SES.on()&&SES.get().id===patient.id) toast(msg,type);
}

// ════════════════════════════════════════════════════════════
// APP BOOT — load data, then show landing
// ════════════════════════════════════════════════════════════
async function bootApp(){
  await loadAllData();
  g('loading-overlay').classList.add('hidden');
  showScreen('s-land');
}
bootApp();

// ════════════════════════════════════════════════════════════
// LANDING — ROLE PICKER
// ════════════════════════════════════════════════════════════
const ADMIN_PW = 'admin123';

function pickRole(r){
  g('rb-p').classList.toggle('picked',r==='patient');
  g('rb-a').classList.toggle('picked',r==='admin');
  g('as-p').classList.toggle('vis',r==='patient');
  g('as-a').classList.toggle('vis',r==='admin');
  if(r==='admin') setTimeout(()=>g('a-pw').focus(),60);
}

function ptab(t){
  g('pf-l').style.display=t==='login'?'':'none';
  g('pf-r').style.display=t==='reg'?'':'none';
  g('pt-l').className='tab'+(t==='login'?' active':'');
  g('pt-r').className='tab'+(t==='reg'?' active':'');
}

// ════════════════════════════════════════════════════════════
// AUTH
// ════════════════════════════════════════════════════════════
async function doLogin(){
  const u=v('l-u'),p=v('l-p');
  if(!u||!p){toast('Enter username and password.','e');return;}

  setBtnLoading('login-btn',true,'Signing in...');
  // Re-fetch latest patient data in case another device registered recently
  await refreshPatients();
  const pat=AUTH.login(u,p);
  setBtnLoading('login-btn',false,'Sign in');

  if(!pat){toast('Invalid username or password.','e');return;}
  await enterPatientDashboard(pat);
}

async function doRegister(){
  const name=v('r-n'),id=v('r-i'),u=v('r-u'),pw=v('r-p'),hist=v('r-h');
  if(!name||!id||!u||!pw){toast('Fill in all required fields.','e');return;}

  setBtnLoading('reg-btn',true,'Creating account...');
  await refreshPatients();           // make sure username check is fresh
  const ok = await AUTH.register(u,pw,name,id,hist);
  setBtnLoading('reg-btn',false,'Create account');

  if(!ok){toast('Username already exists. Try another.','e');return;}
  toast('Account created! Logging you in.','i');
  await enterPatientDashboard(AUTH.login(u,pw));
}

async function enterPatientDashboard(pat){
  SES.login(pat);
  g('h-nm').textContent=pat.name;
  g('h-av').textContent=ini(pat.name);
  showScreen('s-pat');
  await refreshDoctors();
  await refreshAppts();
  renderPDocs(); renderBkGrid(); renderPatApts();
  ptdtab('pd-doc');
  const td=new Date().toISOString().split('T')[0];
  g('b-dt').min=td;
}

async function doAdminLogin(){
  if(v('a-pw')!==ADMIN_PW){toast('Incorrect admin password.','e');return;}
  g('a-pw').value='';
  showScreen('s-admin');
  await refreshDoctors();
  await refreshAppts();
  atab('a-ov');
}

function logout(){
  SES.logout();
  selDocId=null;
  ['rb-p','rb-a'].forEach(id=>g(id).classList.remove('picked'));
  ['as-p','as-a'].forEach(id=>g(id).classList.remove('vis'));
  ['l-u','l-p','a-pw'].forEach(id=>{g(id).value='';});
  showScreen('s-land');
}

// ── Helpers to re-read the latest local data (kept for consistency;
//    with localStorage this is effectively instant, no network round-trip) ──
async function refreshDoctors(){
  try{
    const d = localStorage.getItem('hc_doctors');
    DOCTORS = d ? JSON.parse(d) : [];
  }catch(e){ /* keep existing cache on failure */ }
}
async function refreshPatients(){
  try{
    const p = localStorage.getItem('hc_patients');
    PATIENTS = p ? JSON.parse(p) : {};
  }catch(e){ /* keep existing cache on failure */ }
}
async function refreshAppts(){
  try{
    const a = localStorage.getItem('hc_appointments');
    const parsed = a ? JSON.parse(a) : { list: [], counter: 0 };
    APPTS = parsed.list || [];
    APT_COUNTER = parsed.counter || 0;
  }catch(e){ /* keep existing cache on failure */ }
}

function setBtnLoading(id,loading,label){
  const btn=g(id);
  btn.disabled=loading;
  btn.textContent=label;
}

// ════════════════════════════════════════════════════════════
// ADMIN TABS
// ════════════════════════════════════════════════════════════
function atab(id){
  ['a-ov','a-doc','a-apt'].forEach(t=>g(t).style.display=t===id?'':'none');
  [{k:'ov',t:'a-ov'},{k:'doc',t:'a-doc'},{k:'apt',t:'a-apt'}].forEach(x=>{
    g('adt-'+x.k).className='dt'+(x.t===id?' aa':'');
  });
  if(id==='a-ov')  renderAdminOv();
  if(id==='a-doc') renderAdminDocList();
  if(id==='a-apt') renderAdminApts();
}

// ════════════════════════════════════════════════════════════
// ADMIN — OVERVIEW
// ════════════════════════════════════════════════════════════
function renderAdminOv(){
  const all=APT.all();
  const cf=all.filter(a=>a.status==='CONFIRMED').length;
  const ca=all.filter(a=>a.status==='CANCELLED').length;
  const st=all.filter(a=>a.status==='SLOT_TAKEN').length;
  const dc=DR.all().length, av=DR.available().length;
  g('a-stats').innerHTML=`
    <div class="stat"><div class="sn">${dc}</div><div class="sl">Total doctors</div></div>
    <div class="stat"><div class="sn">${av}</div><div class="sl">Available now</div></div>
    <div class="stat"><div class="sn">${all.length}</div><div class="sl">Total appointments</div></div>
    <div class="stat"><div class="sn">${cf}</div><div class="sl">Confirmed</div></div>
    <div class="stat"><div class="sn o">${st}</div><div class="sl">Slot conflicts</div></div>
    <div class="stat"><div class="sn r">${ca}</div><div class="sl">Cancelled</div></div>`;
  const rec=all.slice().reverse().slice(0,5);
  g('a-recent').innerHTML=rec.length===0
    ?'<div class="empty"><div class="ei">📋</div><h3>No appointments yet</h3></div>'
    :`<div class="appt-list">${rec.map(a=>aCard(a,true)).join('')}</div>`;
}

// ════════════════════════════════════════════════════════════
// ADMIN — MANAGE DOCTORS
// ════════════════════════════════════════════════════════════
async function addDoc(){
  const name=v('d-n'),id=v('d-i'),spec=v('d-s'),status=g('d-v').value;
  if(!name||!id||!spec){toast('All fields are required.','e');return;}
  if(DR.find(id)){toast('Doctor ID already exists.','e');return;}

  setBtnLoading('add-doc-btn',true,'Adding...');
  // Doctor object — INHERITANCE concept
  await DR.add({id,name,spec,status,slots:[],role:'Doctor'});
  setBtnLoading('add-doc-btn',false,'+ Add doctor');

  ['d-n','d-i','d-s'].forEach(x=>set(x,''));
  g('d-v').value='available';
  renderAdminDocList();
  toast(`Dr.${name} added and saved.`,'i');
}

let rmDocId=null;
function renderAdminDocList(){
  const docs=DR.all();
  g('doc-count').textContent=docs.length+' doctor'+(docs.length!==1?'s':'');
  if(docs.length===0){
    g('a-doc-list').innerHTML='<div class="empty"><div class="ei">👨‍⚕️</div><h3>No doctors registered yet</h3><p>Add your first doctor above.</p></div>';
    return;
  }
  const cnt={};
  APT.all().forEach(a=>{cnt[a.doctor.id]=(cnt[a.doctor.id]||0)+1;});
  g('a-doc-list').innerHTML='<div style="display:flex;flex-direction:column;gap:8px;">'
    +docs.map(d=>{
      const av=d.status==='available';
      return `<div class="adoc-row" id="adr-${d.id}">
        <div class="adoc-ava" style="background:${av?'var(--green3)':'var(--cream2)'};color:${av?'var(--green)':'var(--brown3)'};">${ini(d.name)}</div>
        <div class="adoc-info">
          <div class="adoc-name">Dr.${d.name}
            <span style="font-size:11px;padding:2px 7px;border-radius:10px;margin-left:5px;font-weight:500;background:${av?'var(--green3)':'var(--cream2)'};color:${av?'var(--green)':'var(--brown3);'};">
              ${av?'Available':'Unavailable'}
            </span>
          </div>
          <div class="adoc-meta">${d.spec} · ID: ${d.id}</div>
        </div>
        <span class="adoc-count">${cnt[d.id]||0} appts</span>
        <button class="btn btn-warn btn-sm" onclick="toggleDoc('${d.id}')" title="Toggle availability">${av?'🟢 Set unavailable':'⚫ Set available'}</button>
        <button class="btn btn-danger btn-sm" onclick="openRm('${d.id}')">Remove</button>
      </div>`;
    }).join('')+'</div>';
}

async function toggleDoc(id){
  await DR.toggle(id);
  const d=DR.find(id);
  renderAdminDocList();
  toast(`Dr.${d.name} is now ${d.status}.`,'i');
}

function openRm(id){
  const d=DR.find(id); if(!d) return;
  rmDocId=id;
  g('rm-det').innerHTML=`<div class="adoc-row" style="background:var(--cream);">
    <div class="adoc-ava" style="background:var(--green3);color:var(--green);">${ini(d.name)}</div>
    <div class="adoc-info"><div class="adoc-name">Dr.${d.name}</div><div class="adoc-meta">${d.spec} · ${d.id}</div></div>
  </div>`;
  g('rm').style.display='flex';
}

async function doRemoveDoc(){
  setBtnLoading('rm-confirm-btn',true,'Removing...');
  await DR.remove(rmDocId);
  setBtnLoading('rm-confirm-btn',false,'Remove doctor');
  cls('rm');
  renderAdminDocList();
  toast('Doctor removed and saved.','i');
}

// ════════════════════════════════════════════════════════════
// ADMIN — ALL APPOINTMENTS
// ════════════════════════════════════════════════════════════
function renderAdminApts(){
  const fil=g('apt-fil').value;
  let list=APT.all().slice().reverse();
  if(fil!=='all') list=list.filter(a=>a.status===fil);
  g('a-apt-list').innerHTML=list.length===0
    ?'<div class="empty"><div class="ei">📋</div><h3>No appointments found</h3></div>'
    :`<div class="appt-list">${list.map(a=>aCard(a,true)).join('')}</div>`;
}

// ════════════════════════════════════════════════════════════
// PATIENT DASHBOARD TABS
// ════════════════════════════════════════════════════════════
function ptdtab(id){
  ['pd-doc','pd-bk','pd-ap'].forEach(t=>g(t).style.display=t===id?'':'none');
  ['doc','bk','ap'].forEach(k=>{ g('pdt-'+k).className='dt'+(('pd-'+k)===id?' ap':''); });
  if(id==='pd-ap') renderPatApts();
}

// ════════════════════════════════════════════════════════════
// PATIENT — VIEW DOCTORS (available only)
// ════════════════════════════════════════════════════════════
function renderPDocs(){
  const docs=DR.available();
  g('p-docs').innerHTML=docs.length===0
    ?'<div class="empty" style="grid-column:1/-1;"><div class="ei">👨‍⚕️</div><h3>No doctors available</h3><p>Please check back later.</p></div>'
    :docs.map(d=>`
      <div class="doc-card">
        <div class="doc-ava">${ini(d.name)}</div>
        <div class="doc-name">Dr.${d.name}</div>
        <div class="doc-spec">${d.spec}</div>
        <div style="font-size:11px;color:var(--brown3);margin-top:3px;">ID: ${d.id}</div>
      </div>`).join('');
}

// ════════════════════════════════════════════════════════════
// PATIENT — BOOK APPOINTMENT
// ════════════════════════════════════════════════════════════
let selDocId=null;

function renderBkGrid(){
  const docs=DR.available();
  g('bk-grid').innerHTML=docs.length===0
    ?'<p class="tm">No doctors are currently available for booking.</p>'
    :docs.map(d=>`
      <div class="doc-card sel-able" id="bd-${d.id}" onclick="pickDoc('${d.id}')">
        <div class="doc-ava">${ini(d.name)}</div>
        <div class="doc-name">Dr.${d.name}</div>
        <div class="doc-spec">${d.spec}</div>
      </div>`).join('');
}

function pickDoc(id){
  selDocId=id;
  document.querySelectorAll('#bk-grid .doc-card').forEach(c=>c.classList.remove('sel'));
  const el=g('bd-'+id); if(el) el.classList.add('sel');
  g('bk-err').textContent='';
}

async function submitBook(){
  const dt=g('b-dt').value, tm=g('b-tm').value;
  if(!selDocId){g('bk-err').textContent='Please select a doctor.';return;}
  if(!dt||!tm){toast('Please select a date and time.','e');return;}

  setBtnLoading('book-btn',true,'Processing...');
  // Re-fetch doctor data fresh, in case another patient just booked the same slot
  await refreshDoctors();
  const doc=DR.find(selDocId);

  if(!doc||doc.status!=='available'){
    setBtnLoading('book-btn',false,'Submit appointment request');
    toast('This doctor is no longer available. Please choose another.','e');
    renderBkGrid(); selDocId=null; return;
  }

  const a=await APT.book(SES.get(),doc,dt+' '+tm);
  setBtnLoading('book-btn',false,'Submit appointment request');
  toast(`Request submitted — ID: ${a.id}`,'i');

  selDocId=null;
  g('b-dt').value=''; g('b-tm').value='';
  document.querySelectorAll('#bk-grid .doc-card').forEach(c=>c.classList.remove('sel'));
  renderBkGrid();
  ptdtab('pd-ap'); renderPatApts();
}

// ════════════════════════════════════════════════════════════
// PATIENT — MY APPOINTMENTS
// ════════════════════════════════════════════════════════════
function renderPatApts(){
  const p=SES.get(); if(!p) return;
  const list=APT.forPatient(p).slice().reverse();
  g('p-apt-list').innerHTML=list.length===0
    ?'<div class="empty"><div class="ei">📋</div><h3>No appointments yet</h3><p>Go to "Book Appointment" to schedule one.</p></div>'
    :`<div class="appt-list">${list.map(a=>aCard(a,false)).join('')}</div>`;
}

// ════════════════════════════════════════════════════════════
// SHARED — CANCEL
// ════════════════════════════════════════════════════════════
let cancelId=null, cancelBy=null;

function openCancel(id,asAdmin){
  const a=APT.all().find(x=>x.id===id); if(!a) return;
  cancelId=id; cancelBy=asAdmin?'admin':SES.get();
  g('cm-det').innerHTML=`<div class="appt-card" style="background:var(--cream);">
    <div class="ai">
      <div class="ad">Dr.${a.doctor.name} · ${a.doctor.spec}</div>
      ${asAdmin?`<div class="am">👤 ${a.patient.name} (${a.patient.id})</div>`:''}
      <div class="am">📅 ${a.dateTime}</div>
      <div class="aid">ID: ${a.id}</div>
    </div></div>`;
  g('cm').style.display='flex';
}

async function doCancel(){
  setBtnLoading('cancel-confirm-btn',true,'Cancelling...');
  const r=await APT.cancel(cancelId,cancelBy);
  setBtnLoading('cancel-confirm-btn',false,'Yes, cancel');
  cls('cm');
  if(r==='ok'){
    toast('Appointment cancelled and saved.','i');
    renderPatApts(); renderAdminApts(); renderAdminOv(); renderAdminDocList();
  } else { toast(r,'e'); }
}

// ════════════════════════════════════════════════════════════
// SHARED — APPOINTMENT CARD HTML
// ════════════════════════════════════════════════════════════
function aCard(a,isAdmin){
  const dc={CONFIRMED:'#1A4A35',CANCELLED:'#8C7B6B',SLOT_TAKEN:'#8C2020'};
  const bc={CONFIRMED:'bc',CANCELLED:'bx',SLOT_TAKEN:'bt'};
  const canCancel=a.status==='CONFIRMED';
  return `<div class="appt-card">
    <div class="sdot" style="background:${dc[a.status]||'#8C7B6B'};"></div>
    <div class="ai">
      <div class="ad">Dr.${a.doctor.name} <span style="font-weight:400;color:var(--brown3);font-size:12px;">${a.doctor.spec}</span></div>
      ${isAdmin?`<div class="am">👤 ${a.patient.name} (ID: ${a.patient.id})</div>`:''}
      <div class="am">📅 ${a.dateTime}</div>
      <div class="aid">ID: ${a.id}</div>
    </div>
    <span class="badge ${bc[a.status]||'bx'}">${a.status.replace('_',' ')}</span>
    ${canCancel?`<button class="btn btn-danger btn-sm" onclick="openCancel('${a.id}',${isAdmin})">Cancel</button>`:''}
  </div>`;
}

// ════════════════════════════════════════════════════════════
// UI UTILS
// ════════════════════════════════════════════════════════════
function showScreen(id){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  g(id).classList.add('active');
}

function toast(msg,type='i'){
  const ic={n:'✅',e:'❌',i:'ℹ️',s:'✅'};
  const cls={'n':'tn','e':'te','i':'ti','s':'ts'};
  const el=document.createElement('div');
  el.className=`toast ${cls[type]||'ti'}`;
  el.innerHTML=`<div style="flex-shrink:0;">${ic[type]||'ℹ️'}</div><div>${msg}</div>`;
  g('toasts').appendChild(el);
  setTimeout(()=>{el.style.transition='opacity .3s';el.style.opacity='0';setTimeout(()=>el.remove(),300);},4500);
}

function ini(name){return name.trim().split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase();}
function g(id){return document.getElementById(id);}
function v(id){return g(id).value.trim();}
function set(id,val){g(id).value=val;}
function cls(id){g(id).style.display='none';}
function bgc(e,id){if(e.target.id===id)cls(id);}

document.addEventListener('keydown',e=>{
  if(e.key==='Enter'){
    if(document.activeElement?.id==='l-p') doLogin();
    if(document.activeElement?.id==='a-pw') doAdminLogin();
  }
});