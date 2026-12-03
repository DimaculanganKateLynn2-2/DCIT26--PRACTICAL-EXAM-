import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CalendarClock, ClipboardList, HeartPulse, MapPin, MessageCircle, PawPrint, ShieldCheck, Stethoscope, Syringe } from 'lucide-react';
import { getPets } from '../services/petApi';
import { getHealthRecords } from '../services/healthRecordApi';
import { listCare } from '../services/careApi';

const shortcuts = [
  [PawPrint, 'Manage pets', 'My Pets', 'View pet profiles and individual records'],
  [Stethoscope, 'Record symptoms', 'Symptom Assessment', 'Start an owner-reported assessment'],
  [MessageCircle, 'Ask AI Pet Assistant', 'AI Pet Assistant', 'Learn about everyday dog and cat care'],
  [MapPin, 'Find a veterinary clinic', 'Nearby Veterinary Clinics', 'Explore veterinary facilities on the map'],
];
const today = () => new Date().toISOString().slice(0,10);
const petId = record => typeof record?.pet === 'object' ? record.pet?._id : record?.pet;
const readableDate = value => {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? 'Date unavailable' : date.toLocaleDateString(undefined, { year:'numeric', month:'short', day:'numeric' });
};

export default function Dashboard({ user, onNavigate }) {
  const [pets, setPets] = useState([]);
  const [records, setRecords] = useState([]);
  const [treatments, setTreatments] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [careError, setCareError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [p,h] = await Promise.all([getPets(controller.signal), getHealthRecords(controller.signal)]);
        if (controller.signal.aborted) return;
        setPets(Array.isArray(p) ? p : []);
        setRecords(Array.isArray(h) ? h : []);
        setError('');
        const results = await Promise.allSettled([listCare('treatments', controller.signal), listCare('appointments', controller.signal)]);
        if (controller.signal.aborted) return;
        if (results[0].status==='fulfilled') setTreatments(Array.isArray(results[0].value) ? results[0].value : []);
        if (results[1].status==='fulfilled') setAppointments(Array.isArray(results[1].value) ? results[1].value : []);
        if (results.some(r=>r.status==='rejected')) setCareError('Care reminders are temporarily unavailable. Your pet profiles and saved observations are still accessible.');
      } catch (err) {
        if (!controller.signal.aborted && err.name!=='AbortError') setError(err.message || 'Could not load dashboard information.');
      } finally { if (!controller.signal.aborted) setBusy(false); }
    }
    load();
    return () => controller.abort();
  }, []);

  const now = today();
  const upcomingAppointments = useMemo(() => appointments.filter(a=>a.status==='Upcoming' && a.dateTime && new Date(a.dateTime)>=new Date()).sort((a,b)=>new Date(a.dateTime)-new Date(b.dateTime)),[appointments]);
  const dueTreatments = useMemo(()=>treatments.filter(t=>t.nextDueDate && !t.nextDueCompleted && t.nextDueDate <= new Date(Date.now()+30*86400000).toISOString().slice(0,10)).sort((a,b)=>a.nextDueDate.localeCompare(b.nextDueDate)),[treatments]);
  const latestRecords = useMemo(()=>[...records].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).slice(0,4),[records]);
  const petName = id => pets.find(p=>p._id===id)?.name || 'Pet';
  const card = 'rounded-2xl border border-green-100 bg-white p-5 shadow-sm sm:p-6';

  return <main className="mx-auto max-w-6xl px-4 py-8 text-gray-800 sm:px-6 sm:py-10">
    <header className="rounded-3xl bg-gradient-to-br from-[#095d38] to-[#128052] px-6 py-9 text-white sm:px-9">
      <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-green-100"><PawPrint size={18}/> Pet owner dashboard</p>
      <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">Welcome back, {user?.name || 'Pet Owner'}!</h1>
      <p className="mt-3 max-w-2xl text-green-50">Everything you have recorded about your pets, in one place. Review recent observations and stay on top of upcoming care dates.</p>
      <div className="mt-6 flex flex-wrap gap-3"><button type="button" onClick={()=>onNavigate('My Pets')} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-bold text-green-900 transition hover:bg-green-50">Open My Pets <ArrowRight size={18}/></button><button type="button" onClick={()=>onNavigate('Symptom Assessment')} className="inline-flex items-center gap-2 rounded-xl border border-green-200 px-5 py-3 font-bold text-white transition hover:bg-green-700">Record symptoms</button></div>
    </header>

    {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{error}</p>}
    {careError && !error && <p role="status" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">{careError}</p>}
    <section aria-label="Your pet care overview" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[
        [PawPrint,'Registered pets',busy?'—':pets.length,'Profiles you manage'],
        [ClipboardList,'Saved observations',busy?'—':records.length,'Latest records returned by the API'],
        [Syringe,'Due / overdue care',busy?'—':dueTreatments.length,'Entered next-due dates within 30 days'],
        [CalendarClock,'Upcoming visits',busy?'—':upcomingAppointments.length,'Owner-entered appointment reminders'],
      ].map(([Icon,label,value,description])=><article key={label} className={card}><div className="flex items-center justify-between"><p className="text-sm font-semibold text-gray-600">{label}</p><Icon className="text-green-700" size={22}/></div><p className="mt-3 text-4xl font-extrabold text-green-900" aria-live="polite">{value}</p><p className="mt-2 text-xs text-gray-500">{description}</p></article>)}
    </section>

    <section className="mt-9"><div className="flex items-center justify-between gap-3"><h2 className="text-2xl font-bold text-green-950">Your pets</h2><button type="button" onClick={()=>onNavigate('My Pets')} className="inline-flex items-center gap-1 text-sm font-bold text-green-800 hover:underline">View all <ArrowRight size={16}/></button></div>
      {!busy && pets.length===0 && !error ? <div className={`${card} mt-4`}><h3 className="font-bold text-green-950">Add your first pet</h3><p className="mt-2 text-sm text-gray-600">Create a profile to connect observations, vaccinations, and other care records to the right pet.</p><button onClick={()=>onNavigate('My Pets')} className="mt-4 rounded-xl bg-green-700 px-5 py-3 font-bold text-white hover:bg-green-800">Manage pets</button></div> :
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{pets.slice(0,6).map(p=><button type="button" key={p._id} onClick={()=>onNavigate('My Pets')} className="rounded-2xl border border-green-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-green-400 hover:shadow-md"><div className="flex items-center gap-3"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-green-50"><PawPrint className="text-green-700" size={22}/></div><div className="min-w-0"><h3 className="truncate text-lg font-bold text-green-950">{p.name}</h3><p className="text-sm text-gray-600">{[p.species,p.breed].filter(Boolean).join(' · ')}</p></div></div><p className="mt-3 text-sm text-gray-600">{records.filter(r=>petId(r)===p._id).length} saved observation(s)</p><span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-green-800">Open pet management <ArrowRight size={15}/></span></button>)}</div>}
    </section>

    <section className="mt-9 grid gap-5 lg:grid-cols-2">
      <div className={card}><div className="flex items-center gap-2"><HeartPulse size={22} className="text-green-700"/><h2 className="text-xl font-bold text-green-950">Recent observations</h2></div>{busy?<p role="status" className="mt-5 text-sm text-gray-600">Loading observations…</p>:latestRecords.length===0?<p className="mt-5 text-sm text-gray-600">No observations saved yet. You can add one through Symptom Assessment.</p>:<ul className="mt-3 divide-y divide-green-100">{latestRecords.map(r=><li key={r._id} className="py-3"><p className="font-bold text-green-950">{r.pet?.name || petName(petId(r))}</p><p className="mt-1 break-words text-sm text-gray-700">{Array.isArray(r.symptoms)?r.symptoms.join(', '):'Owner-reported observation'}</p><p className="mt-1 text-xs text-gray-500">{readableDate(r.createdAt)}</p></li>)}</ul>}<button type="button" onClick={()=>onNavigate('My Pets')} className="mt-4 text-sm font-bold text-green-800 hover:underline">Review pet health history →</button></div>
      <div className={card}><div className="flex items-center gap-2"><CalendarClock size={22} className="text-green-700"/><h2 className="text-xl font-bold text-green-950">Upcoming care</h2></div>{busy?<p className="mt-5 text-sm text-gray-600">Loading care reminders…</p>:!upcomingAppointments.length&&!dueTreatments.length?<p className="mt-5 text-sm text-gray-600">No upcoming visits or due dates recorded. Add reminders under a pet's profile when needed.</p>:<ul className="mt-3 divide-y divide-green-100">{dueTreatments.slice(0,3).map(t=><li key={t._id} className="py-3"><p className="font-bold text-green-950">{petName(petId(t))} · {t.type}</p><p className="text-sm text-gray-700">{t.name} · Due {t.nextDueDate}{t.nextDueDate < now?' (past due)':''}</p></li>)}{upcomingAppointments.slice(0,3).map(a=><li key={a._id} className="py-3"><p className="font-bold text-green-950">{petName(petId(a))} · Vet visit</p><p className="text-sm text-gray-700">{a.clinic} · {readableDate(a.dateTime)}</p></li>)}</ul>}<p className="mt-4 text-xs text-gray-500">Dates are owner-entered reminders, not confirmed veterinary bookings or clinical schedules.</p></div>
    </section>

    <section className="mt-10"><h2 className="text-2xl font-bold text-green-950">Quick actions</h2><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{shortcuts.map(([Icon,title,page,description])=><button type="button" key={title} onClick={()=>onNavigate(page)} className="rounded-2xl border border-green-200 bg-white p-5 text-left shadow-sm transition duration-150 hover:-translate-y-0.5 hover:border-green-400 hover:shadow-md"><Icon className="text-green-700" size={26}/><h3 className="mt-3 font-bold text-green-950">{title}</h3><p className="mt-1 text-sm text-gray-600">{description}</p></button>)}</div></section>
    <aside className="mt-8 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-950"><ShieldCheck size={20} className="shrink-0"/><p>Health observations and AI-generated explanations are informational. For severe or worsening symptoms, seek professional veterinary care.</p></aside>
  </main>;
}
