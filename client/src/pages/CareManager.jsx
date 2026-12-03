import { Plus, Save, MapPin, ClipboardList, TrendingUp, CalendarDays, PawPrint, Phone, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getPets } from '../services/petApi';
import { listCare, saveCare, deleteCare, treatmentStatus, callLink } from '../services/careApi';
import { treatmentOptions, treatmentChoice } from '../data/careTreatmentOptions';

const config = {
  treatments: { title: 'Vaccination & Deworming', description: 'Keep a record of treatments and owner- or veterinarian-entered due dates. This tool does not prescribe schedules.', fields: [ ['pet','Pet','pet'], ['type','Treatment type','type'], ['name','Vaccine or treatment name','treatment-name'], ['administeredDate','Date administered','date'], ['nextDueDate','Next due date (optional)','date'], ['nextDueCompleted','Follow-up completed','checkbox'], ['veterinarian','Veterinarian name (optional)','text'], ['notes','Notes (optional)','textarea'] ], initial: { pet:'', type:'Vaccination', name:'', administeredDate:'', nextDueDate:'', nextDueCompleted:false, veterinarian:'', notes:'' } },
  appointments: { title: 'Veterinary Appointments', description: 'These are owner-created reminders, not confirmed bookings. Contact the clinic to arrange or confirm your visit.', fields: [ ['pet','Pet','pet'], ['clinic','Clinic or veterinarian','text'], ['dateTime','Date and time','datetime-local'], ['reason','Reason for visit','text'], ['notes','Notes (optional)','textarea'], ['status','Status','status'] ], initial: { pet:'', clinic:'', dateTime:'', reason:'', notes:'', status:'Upcoming' } },
  weights: { title: 'Weight History', description: 'Track weights in kilograms over time. This is not a diagnosis or a weight recommendation.', fields: [ ['pet','Pet','pet'], ['weightKg','Weight (kg)','number'], ['recordedDate','Date recorded','date'] ], initial: { pet:'', weightKg:'', recordedDate:'' } },
  contacts: { title: 'Saved Veterinary Contacts', description: 'Save your preferred veterinary contacts. Verify phone numbers, availability and emergency services directly with the clinic.', fields: [ ['clinic','Clinic name','text'], ['veterinarian','Veterinarian name (optional)','text'], ['phone','Contact number (optional)','tel'], ['address','Address (optional)','text'], ['notes','Notes (optional)','textarea'] ], initial: { clinic:'', veterinarian:'', phone:'', address:'', notes:'' } },
};
const input = 'mt-1 w-full rounded-xl border border-gray-300 bg-white p-3 focus:border-green-600 focus:outline-none';
const localDateTime = (value) => { const date = new Date(value); if (Number.isNaN(date.valueOf())) return ''; return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16); };
const petId = r => typeof r.pet === 'object' ? r.pet?._id : r.pet;

function WeightChart({ records }) {
  const points = [...records].sort((a,b) => a.recordedDate.localeCompare(b.recordedDate) || a.createdAt.localeCompare(b.createdAt));
  if (!points.length) return <p className="mt-3 text-sm text-gray-500">No weight entries for this pet yet.</p>;
  const values = points.map(p => p.weightKg), min = Math.min(...values), max = Math.max(...values), spread = max - min || 1;
  const xy = points.map((p,i) => ({ x: points.length === 1 ? 300 : 30 + i * 540 / (points.length - 1), y: 150 - (p.weightKg - min) / spread * 110 }));
  return <div className="mt-4"><svg viewBox="0 0 600 180" role="img" aria-label={`Weight chart, ${min} to ${max} kilograms`} className="w-full rounded-xl bg-green-50"><line x1="30" x2="570" y1="150" y2="150" stroke="#a7c9b2"/><polyline points={xy.map(p=>`${p.x},${p.y}`).join(' ')} fill="none" stroke="#15803d" strokeWidth="3"/>{xy.map((p,i)=><circle key={points[i]._id} cx={p.x} cy={p.y} r="5" fill="#166534"><title>{points[i].recordedDate}: {points[i].weightKg} kg</title></circle>)}</svg><p className="mt-2 text-xs text-gray-600">{points[0].recordedDate} → {points[points.length-1].recordedDate} · Range: {min}–{max} kg. See entries below for exact values.</p></div>;
}
export default function CareManager({ kind, onNavigate, fixedPetId = '', embedded = false, onRecordChange }) {
  const c = config[kind];
  const [form,setForm] = useState({ ...c.initial, ...(fixedPetId ? { pet: fixedPetId } : {}) });
  const [otherTreatment, setOtherTreatment] = useState(false);
  const [editing,setEditing] = useState(''); const [pets,setPets] = useState([]); const [records,setRecords] = useState([]);
  const [loading,setLoading] = useState(true); const [busy,setBusy] = useState(false); const [error,setError] = useState(''); const [success,setSuccess] = useState(''); const [filter,setFilter] = useState(fixedPetId || 'all');
  useEffect(() => { const controller = new AbortController();
    Promise.all([getPets(controller.signal), listCare(kind,controller.signal,fixedPetId)]).then(([p,r])=>{setPets(p);setRecords(r);}).catch(e=>{if(e.name!=='AbortError')setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);}); return ()=>controller.abort();
  },[kind, fixedPetId]);
  // A guest may choose to save a clinic, sign in, and then review the draft here.
  // The draft is never automatically submitted to MongoDB.
  useEffect(() => {
    if (kind !== 'contacts') return;
    try {
      const draftText = sessionStorage.getItem('vetcare-pending-vet-contact');
      if (!draftText) return;
      sessionStorage.removeItem('vetcare-pending-vet-contact');
      const draft = JSON.parse(draftText);
      if (draft && typeof draft === 'object' && typeof draft.clinic === 'string') {
        const keys = ['clinic', 'veterinarian', 'phone', 'address', 'notes'];
        const safe = Object.fromEntries(keys.map(k => [k, typeof draft[k] === 'string' ? draft[k] : '']));
        setForm({ ...c.initial, ...safe });
        setSuccess('Clinic details loaded. Review the information, then click Add record to save.');
      }
    } catch { /* Browser storage may be blocked */ }
  }, [kind]);
  const selectedPetSpecies = pets.find(p => p._id === form.pet)?.species || '';
  const nameChoices = kind === 'treatments' ? treatmentOptions(form.type, selectedPetSpecies) : [];
  const nameChoice = otherTreatment ? '__other__' : treatmentChoice(form.name, nameChoices);
  const reset = () => { setForm({ ...c.initial, ...(fixedPetId ? { pet: fixedPetId } : {}) }); setEditing(''); setOtherTreatment(false); };
  async function submit(e) { e.preventDefault(); setBusy(true); setError(''); setSuccess('');
    try { const payload = { ...form }; if(kind==='appointments') payload.dateTime = new Date(form.dateTime).toISOString(); const saved = await saveCare(kind,payload,editing); setRecords(old=>editing?old.map(r=>r._id===editing?saved:r):[saved,...old]); setSuccess(editing?'Changes saved.':'Record added.'); reset(); onRecordChange?.(); }
    catch(err){setError(err.message || 'Could not save record.');} finally{setBusy(false);}
  }
  function edit(r) { const next={}; for(const key of Object.keys(c.initial)) next[key] = key==='pet'?petId(r)||'':key==='dateTime'?localDateTime(r[key]):r[key]??''; setForm(next); if(kind==='treatments') { const species = pets.find(p=>p._id===next.pet)?.species || ''; setOtherTreatment(treatmentChoice(next.name,treatmentOptions(next.type,species))==='__other__'); } setEditing(r._id); setSuccess(''); document.getElementById('care-form')?.scrollIntoView({behavior:'smooth'}); }
  async function remove(r) { if(!window.confirm('Permanently delete this record?'))return; setBusy(true);setError('');setSuccess(''); try{await deleteCare(kind,r._id);setRecords(old=>old.filter(x=>x._id!==r._id)); if(editing===r._id)reset();setSuccess('Record deleted.');onRecordChange?.();}catch(e){setError(e.message);}finally{setBusy(false);} }
  async function cancel(r) { if(!window.confirm('Mark this appointment as cancelled? This will not notify the clinic.'))return; setBusy(true);setError('');setSuccess(''); try{const updated=await saveCare(kind,{pet:petId(r),clinic:r.clinic,dateTime:r.dateTime,reason:r.reason,notes:r.notes,status:'Cancelled'},r._id);setRecords(old=>old.map(x=>x._id===r._id?updated:x));setSuccess('Appointment marked cancelled. Contact the clinic separately.');onRecordChange?.();}catch(e){setError(e.message);}finally{setBusy(false);} }
  const filtered = records.filter(r=>filter==='all'||petId(r)===filter);
  const groups = kind === 'appointments' ? [ ['Upcoming',filtered.filter(r=>r.status==='Upcoming' && new Date(r.dateTime)>=new Date()).sort((a,b)=>new Date(a.dateTime)-new Date(b.dateTime))], ['Appointment history',filtered.filter(r=>r.status!=='Upcoming'||new Date(r.dateTime)<new Date()).sort((a,b)=>new Date(b.dateTime)-new Date(a.dateTime))] ] : [[kind==='treatments'?'Treatment records':'Records',filtered]];
  const formLabel = { treatments: 'Treatment details', appointments: 'Visit reminder', weights: 'Weight entry', contacts: 'Clinic details' }[kind];
  const recordCount = filtered.length;
  return <div className={`pet-hub-care ${embedded ? 'is-embedded' : 'mx-auto max-w-6xl px-5 py-10'}`}>
    <header className="pet-hub-care-heading">
      <div><p className="pet-hub-kicker">CARE RECORDS</p><h3>{c.title}</h3><p>{c.description}</p></div>
      <div className="pet-hub-care-counter"><strong>{loading ? '—' : recordCount}</strong><span>{recordCount === 1 ? 'record' : 'records'}</span></div>
    </header>
    {kind === 'contacts' && <button type="button" onClick={() => onNavigate?.('Nearby Veterinary Clinics')} disabled={!onNavigate} className="pet-hub-secondary-action pet-hub-find-clinic"><MapPin size={17}/> Find a Clinic</button>}
    {error && <p role="alert" className="pet-hub-alert pet-hub-alert-error">{error}</p>}
    {success && <p role="status" className="pet-hub-alert pet-hub-alert-success">{success}</p>}
    <div className="pet-hub-care-columns">
      <section className="pet-hub-care-form-panel" id="care-form">
        <div className="pet-hub-card-heading"><span className="pet-hub-card-icon"><Plus size={19}/></span><div><h4>{editing ? 'Edit record' : `Add ${formLabel.toLowerCase()}`}</h4><p>{editing ? 'Update the selected information below.' : 'Keep your pet care details organized.'}</p></div></div>
        <form onSubmit={submit} className="pet-hub-care-form">
          {c.fields.map(([key,label,type])=><label key={key} className={`pet-hub-care-field ${type === 'checkbox' ? 'is-checkbox' : ''}`}>
            <span>{label}</span>
            {type==='treatment-name'?<><select required value={nameChoice} onChange={e=>{const value=e.target.value;setOtherTreatment(value==='__other__');setForm({...form,name:value==='__other__'?'':value});}} className={input} aria-label="Choose vaccine or deworming treatment">
              <option value="">{selectedPetSpecies ? 'Choose a vaccine or treatment' : 'Select a pet first'}</option>
              {nameChoices.map(option=><option key={option} value={option}>{option}</option>)}
              <option value="__other__">Other — enter custom name</option>
            </select>
            {(otherTreatment||nameChoice==='__other__')&&<input aria-label="Custom vaccine or treatment name" type="text" required maxLength={120} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Exact name from the vet record" className={input}/>}
            <small>For record keeping only. Use the name supplied by your veterinarian.</small></>:
            type==='checkbox'?<input type="checkbox" checked={Boolean(form[key])} onChange={e=>setForm({...form,[key]:e.target.checked})} className="h-4 w-4"/>:
            type==='pet'?<select required disabled={Boolean(fixedPetId)} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value,...(kind==='treatments'&&!otherTreatment?{name:''}:{})})} className={input}><option value="">Select a pet</option>{pets.map(p=><option key={p._id} value={p._id}>{p.name}</option>)}</select>:
            type==='type'||type==='status'?<select value={form[key]} onChange={e=>{const value=e.target.value;setForm({...form,[key]:value,...(type==='type'?{name:''}:{})});if(type==='type')setOtherTreatment(false);}} className={input}>{(type==='type'?['Vaccination','Deworming']:['Upcoming','Completed','Cancelled']).map(o=><option key={o}>{o}</option>)}</select>:
            type==='textarea'?<textarea rows={3} maxLength={1500} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})} className={input} placeholder="Add helpful details (optional)"/>:
            <input type={type} required={!label.includes('(optional)')} maxLength={type==='text'?key==='reason'?300:160:undefined} min={type==='number'?'0.01':undefined} max={type==='number'?'200':undefined} step={type==='number'?'0.01':undefined} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})} className={input} />}
          </label>)}
          <button disabled={busy||loading} className="pet-hub-main-action pet-hub-care-submit"><Save size={17}/>{busy?'Saving…':editing?'Save changes':'Save record'}</button>
          {editing&&<button type="button" onClick={reset} className="pet-hub-secondary-action pet-hub-care-submit">Cancel editing</button>}
          {kind!=='contacts'&&!loading&&!pets.length&&<p className="pet-hub-care-warning">Register a pet in My Pets first.</p>}
        </form>
      </section>
      <section className="pet-hub-care-record-panel">
        <div className="pet-hub-card-heading"><span className="pet-hub-card-icon"><ClipboardList size={19}/></span><div><h4>{kind === 'contacts' ? 'Your veterinary contacts' : 'Saved records'}</h4><p>Review, edit or manage your entries.</p></div></div>
        {kind !== 'contacts' && !fixedPetId && <label className="pet-hub-care-field pet-hub-care-filter"><span>Show records for</span><select value={filter} onChange={e=>setFilter(e.target.value)} className={input}><option value="all">All pets</option>{pets.map(p=><option key={p._id} value={p._id}>{p.name}</option>)}</select></label>}
        {kind==='weights' && <div className="pet-hub-weight-module"><div className="pet-hub-mini-heading"><TrendingUp size={18}/><h4>Weight trend</h4></div>{filter==='all'?<p>Choose a pet above to display their weight chart.</p>:<WeightChart records={filtered}/>}</div>}
        {loading?<div role="status" className="pet-hub-care-empty">Loading records…</div>:groups.map(([heading,items])=><div key={heading} className="pet-hub-record-group"><div className="pet-hub-record-group-title"><h4>{heading}</h4><span>{items.length}</span></div>
          {items.length===0?<div className="pet-hub-care-empty"><ClipboardList size={24}/><p>No records in this section yet.</p><small>Add your first entry using the form.</small></div>:
          <div className="pet-hub-record-list">{items.map(r=><article key={r._id} className="pet-hub-record-card"><div className="pet-hub-record-head"><div><span className="pet-hub-record-eyebrow">{kind==='treatments'?r.type:kind==='weights'?'WEIGHT RECORD':kind==='contacts'?'VET CONTACT':'APPOINTMENT'}</span><h5>{kind==='treatments'?r.name:kind==='weights'?`${r.weightKg} kg`:r.clinic}</h5></div>
            {kind==='treatments'&&<span className="pet-hub-record-status">{treatmentStatus(r)}</span>}{kind==='appointments'&&<span className="pet-hub-record-status">{r.status}</span>}
          </div>
          {kind!=='contacts'&&<p className="pet-hub-record-detail"><PawPrint size={14}/> Pet: {r.pet?.name || 'Unavailable'}</p>}
          {kind==='treatments'&&<><p className="pet-hub-record-detail"><CalendarDays size={14}/> Given: {r.administeredDate} · Next due: {r.nextDueDate||'Not set'}</p>{r.nextDueCompleted&&<p className="pet-hub-record-detail">Follow-up completed</p>}{r.veterinarian&&<p className="pet-hub-record-detail">Vet: {r.veterinarian}</p>}</>}
          {kind==='appointments'&&<p className="pet-hub-record-detail"><CalendarDays size={14}/> {new Date(r.dateTime).toLocaleString()} · {r.reason}{r.status==='Upcoming'&&new Date(r.dateTime)<new Date()?' · Past date; update status':''}</p>}
          {kind==='weights'&&<p className="pet-hub-record-detail"><CalendarDays size={14}/> Recorded: {r.recordedDate}</p>}
          {kind==='contacts'&&<p className="pet-hub-record-detail"><MapPin size={14}/> {[r.veterinarian,r.phone,r.address].filter(Boolean).join(' · ') || 'No additional contact details'}</p>}
          {r.notes&&<p className="pet-hub-record-notes">{r.notes}</p>}
          <div className="pet-hub-record-actions">{kind==='contacts'&&r.phone&&<a href={callLink(r.phone)} className="pet-hub-record-action"><Phone size={15}/> Call Vet</a>}<button type="button" onClick={()=>edit(r)} disabled={busy} className="pet-hub-record-action"><Pencil size={15}/> Edit</button>{kind==='appointments'&&r.status==='Upcoming'&&<button type="button" onClick={()=>cancel(r)} disabled={busy} className="pet-hub-record-action">Cancel visit</button>}<button type="button" onClick={()=>remove(r)} disabled={busy} className="pet-hub-record-action is-danger"><Trash2 size={15}/> Delete</button></div>
          </article>)}</div>}
        </div>)}
      </section>
    </div>
  </div>;
}
