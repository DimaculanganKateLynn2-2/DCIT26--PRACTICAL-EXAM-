import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, ClipboardList, HeartPulse, PawPrint, Plus, Search, Syringe, Scale, Stethoscope, Trash2, Pencil, ImagePlus, FileHeart, ShieldCheck, ChevronRight } from 'lucide-react';
import PetSpeciesIcon from '../components/PetSpeciesIcon';
import '../styles/pet-hub-refresh.css';
import { getPets, createPet, updatePet, deletePet } from '../services/petApi';
import { listCare } from '../services/careApi';
import CareManager from './CareManager';
import PetHealthHistory from './PetHealthHistory';
import PetJournal from './PetJournal';

const blank = { name: '', species: 'Dog', breed: '', age: '', sex: 'Unknown', dateOfBirth: '', photoDataUrl: '', allergies: '', existingConditions: '', currentMedications: '', notes: '' };
const textInput = 'mt-2 w-full rounded-xl border border-green-200 bg-white p-3 text-gray-800 focus:border-green-600 focus:outline-none';
const tabs = [
  { value: 'overview', label: 'Overview', Icon: PawPrint },
  { value: 'history', label: 'Health History & AI', Icon: HeartPulse },
  { value: 'journal', label: 'Illness / Vet Notes', Icon: FileHeart },
  { value: 'treatments', label: 'Vaccines & Deworming', Icon: Syringe },
  { value: 'appointments', label: 'Vet Visits', Icon: CalendarDays },
  { value: 'weights', label: 'Weight History', Icon: Scale },
  { value: 'contacts', label: 'Vet Contacts', Icon: Stethoscope },
];

function PetPhoto({ pet, size = 'large' }) {
  const sizeClass = size === 'large' ? 'h-28 w-28' : 'h-16 w-16';
  return <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-green-50 text-green-900 ${sizeClass}`}>
    {pet.photoDataUrl ? <img src={pet.photoDataUrl} alt={`Photo of ${pet.name}`} className="h-full w-full object-cover" /> : <PetSpeciesIcon species={pet.species} />}
  </div>;
}
function yearsFromBirth(value) {
  if (!value) return null;
  const d = new Date(`${value}T12:00:00`);
  if (Number.isNaN(d.valueOf())) return null;
  return Math.max(0, Math.round(((Date.now() - d.getTime()) / (365.2425 * 86400000)) * 10) / 10);
}
// Resize the photo before sending it to MongoDB. No third-party upload service.
async function readSmallPhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Choose a JPEG, PNG, or WEBP image smaller than 5 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error('Could not open image.')); img.src = url; });
    const canvas = document.createElement('canvas');
    const maxSide = 240;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing unavailable in this browser.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let data = canvas.toDataURL('image/webp', 0.72);
    if (!data.startsWith('data:image/webp;')) data = canvas.toDataURL('image/jpeg', 0.68);
    if (data.length > 90000) data = canvas.toDataURL('image/jpeg', 0.4);
    if (data.length > 90000) throw new Error('Photo is still too large; try a different one.');
    return data;
  } finally { URL.revokeObjectURL(url); }
}

export default function PetManagement({ onAssessSymptoms, onNavigate, initialTab = 'overview' }) {
  const [pets, setPets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [activeTab, setActiveTab] = useState(tabs.some(t => t.value === initialTab) ? initialTab : 'overview');
  const [search, setSearch] = useState('');
  const [species, setSpecies] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...blank });
  const [editId, setEditId] = useState('');
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [latestWeight, setLatestWeight] = useState(null);
  const selected = pets.find(p => p._id === selectedId);
  const visible = useMemo(() => pets.filter(p => (species === 'All' || p.species === species) && `${p.name} ${p.breed}`.toLowerCase().includes(search.toLowerCase().trim())), [pets, search, species]);

  useEffect(() => {
    const controller = new AbortController();
    getPets(controller.signal)
      .then(items => { if (!controller.signal.aborted) { if (!Array.isArray(items)) throw new Error('Invalid pet response.'); setPets(items); } })
      .catch(err => { if (!controller.signal.aborted && err.name !== 'AbortError') setError(err.message || 'Could not load pets.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!selectedId) { setLatestWeight(null); return; }
    const controller = new AbortController();
    listCare('weights', controller.signal, selectedId)
      .then(records => { if (!controller.signal.aborted) setLatestWeight(records[0] || null); })
      .catch(() => { if (!controller.signal.aborted) setLatestWeight(null); });
    return () => controller.abort();
  }, [selectedId, activeTab]);

  function showPet(pet, tab = 'overview') { setSelectedId(pet._id); setActiveTab(tab); setShowForm(false); setError(''); setNotice(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function openAdd() { setSelectedId(''); setShowForm(true); setEditId(''); setForm({ ...blank }); setError(''); setNotice(''); }
  function openEdit(pet) { setSelectedId(pet._id); setShowForm(true); setEditId(pet._id); setForm({ ...blank, ...pet, age: String(pet.age) }); setError(''); setNotice(''); }
  function change(key, value) { setForm(f => ({ ...f, [key]: value })); setError(''); }
  async function onPhotoChange(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    setPhotoBusy(true); setError('');
    try { change('photoDataUrl', await readSmallPhoto(file)); } catch (err) { setError(err.message); }
    finally { setPhotoBusy(false); }
  }
  async function savePet(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const payload = { ...form, age: Number(form.age) };
      const saved = editId ? await updatePet(editId, payload) : await createPet(payload);
      setPets(items => editId ? items.map(p => p._id === editId ? saved : p) : [saved, ...items]);
      setShowForm(false); setEditId(''); setForm({ ...blank }); setSelectedId(saved._id); setActiveTab('overview'); setNotice('Pet profile saved to MongoDB.');
    } catch (err) { setError(err.message || 'Could not save pet.'); }
    finally { setBusy(false); }
  }
  function startDelete(pet) { setDeleteTarget(pet); setDeletePhrase(''); setError(''); }
  async function confirmDelete() {
    if (!deleteTarget || deletePhrase !== `DELETE ${deleteTarget.name}`) return;
    if (!window.confirm(`Final confirmation: Permanently delete ${deleteTarget.name} AND all linked symptom assessments, health notes, treatments, appointments and weight records? This cannot be undone.`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await deletePet(deleteTarget._id, deletePhrase);
      setPets(items => items.filter(p => p._id !== deleteTarget._id));
      if (selectedId === deleteTarget._id) setSelectedId('');
      setDeleteTarget(null); setDeletePhrase(''); setNotice('Pet and linked records deleted.');
    } catch (err) { setError(err.message || 'Pet deletion failed; no changes should have been committed.'); }
    finally { setBusy(false); }
  }

  const tabInfo = tabs.find(t => t.value === activeTab) || tabs[0];
  const summary = [
    { label: 'Registered pets', value: pets.length, Icon: PawPrint },
    { label: 'Dogs', value: pets.filter(p => p.species === 'Dog').length, Icon: HeartPulse },
    { label: 'Cats', value: pets.filter(p => p.species === 'Cat').length, Icon: ShieldCheck },
  ];

  return <main className="vetcare-pet-hub mx-auto max-w-7xl px-4 py-8 text-gray-800 sm:px-6 sm:py-10">
    <section className="pet-hub-hero">
      <div className="pet-hub-hero-copy">
        <div className="pet-hub-eyebrow"><PawPrint size={15} aria-hidden="true"/> YOUR PET CARE SPACE</div>
        <h1>My Pets <span className="pet-hub-hero-dot">& their wellbeing</span></h1>
        <p>Profiles, daily observations, health notes and important care records—all organized around the pets you love.</p>
        <div className="pet-hub-hero-details"><span><ShieldCheck size={16}/> Private pet records</span><span><HeartPulse size={16}/> Easy health tracking</span></div>
      </div>
      <div className="pet-hub-hero-actions">
        {!showForm && <button type="button" className="pet-hub-main-action" onClick={openAdd}><Plus size={18}/> Add New Pet</button>}
        <span className="pet-hub-hero-note">Dog & cat profiles in one place</span>
      </div>
    </section>

    {error && <p role="alert" className="pet-hub-alert pet-hub-alert-error">{error}</p>}
    {notice && <p role="status" className="pet-hub-alert pet-hub-alert-success">{notice}</p>}

    {showForm ? <section className="pet-hub-panel pet-hub-form-view">
      <div className="pet-hub-panel-head">
        <div><div className="pet-hub-kicker"><ClipboardList size={15}/> PET PROFILE</div><h2>{editId ? 'Edit Pet Profile' : 'Welcome a New Pet'}</h2><p>Add information you know now. You can update these details anytime.</p></div>
        <button type="button" className="pet-hub-secondary-action" onClick={() => { setShowForm(false); setError(''); }}><ArrowLeft size={16}/> Back</button>
      </div>
      <form onSubmit={savePet} className="pet-hub-profile-form">
        <div className="pet-hub-fieldset-heading"><span className="pet-hub-fieldset-icon"><PawPrint size={20}/></span><div><h3>Basic Information</h3><p>Tell us a little about your companion.</p></div></div>
        <div className="pet-hub-form-grid">
          <label>Pet Name <span className="pet-hub-required">*</span><input required maxLength={50} className={textInput} placeholder="e.g. Mochi" value={form.name} onChange={e => change('name', e.target.value)}/></label>
          <label>Species <span className="pet-hub-required">*</span><select className={textInput} value={form.species} onChange={e => change('species', e.target.value)}><option>Dog</option><option>Cat</option></select></label>
          <label>Breed<input maxLength={60} className={textInput} placeholder="e.g. Aspin, Puspin" value={form.breed} onChange={e => change('breed', e.target.value)}/></label>
          <label>Sex<select className={textInput} value={form.sex} onChange={e => change('sex', e.target.value)}><option>Unknown</option><option>Male</option><option>Female</option></select></label>
          <label>Age in years <span className="pet-hub-required">*</span><input type="number" min="0" max="35" step="0.1" required className={textInput} placeholder="e.g. 2" value={form.age} onChange={e => change('age', e.target.value)}/></label>
          <label>Date of birth <small>(optional)</small><input type="date" max={new Date().toISOString().slice(0, 10)} className={textInput} value={form.dateOfBirth} onChange={e => setForm(f => ({ ...f, dateOfBirth: e.target.value, age: e.target.value ? String(yearsFromBirth(e.target.value) ?? f.age) : f.age }))}/></label>
        </div>
        <div className="pet-hub-upload">
          <div className="pet-hub-photo-preview">{form.photoDataUrl ? <img src={form.photoDataUrl} alt="Selected pet preview" /> : <PetSpeciesIcon species={form.species}/>}</div>
          <div className="pet-hub-upload-copy"><h3><ImagePlus size={18}/> Pet Photo <small>(optional)</small></h3><p>Upload a JPEG, PNG or WEBP image up to 5 MB. We resize photos before saving.</p><input type="file" aria-label="Upload pet photo" accept="image/jpeg,image/png,image/webp" onChange={onPhotoChange} disabled={photoBusy || busy}/>{form.photoDataUrl && <button type="button" className="pet-hub-link-action" onClick={() => change('photoDataUrl', '')}>Remove photo</button>}</div>
        </div>
        <div className="pet-hub-fieldset-heading pet-hub-health-heading"><span className="pet-hub-fieldset-icon"><HeartPulse size={20}/></span><div><h3>Health Information</h3><p>Optional information to help you keep useful records.</p></div></div>
        <div className="pet-hub-form-grid">
          {[['allergies', 'Known allergies', 'e.g. certain food or medication'], ['existingConditions', 'Existing conditions', 'Notes provided by your vet'], ['currentMedications', 'Current medications', 'Medications currently prescribed']].map(([key, label, placeholder]) => <label key={key}>{label}<textarea maxLength={500} rows={2} placeholder={placeholder} className={textInput} value={form[key] || ''} onChange={e => change(key, e.target.value)} /></label>)}
          <label>Additional notes<textarea rows={2} maxLength={1000} className={textInput} placeholder="Anything else you want to remember" value={form.notes || ''} onChange={e => change('notes', e.target.value)}/></label>
        </div>
        <div className="pet-hub-form-footer"><p><ShieldCheck size={16}/> Saved to your VetCare Meadow account.</p><button type="submit" disabled={busy || photoBusy} className="pet-hub-main-action"><PawPrint size={17}/>{busy ? 'Saving...' : editId ? 'Save Changes' : 'Create Pet Profile'}</button></div>
      </form>
    </section> : selected ? <section className="pet-hub-selected">
      <button type="button" onClick={() => { setSelectedId(''); setError(''); }} className="pet-hub-back"><ArrowLeft size={17}/> Back to all pets</button>
      <section className="pet-hub-profile-banner">
        <div className="pet-hub-profile-identity"><PetPhoto pet={selected}/><div className="pet-hub-profile-info"><div className="pet-hub-kicker">PET PROFILE <span>·</span> {selected.species}</div><h2>{selected.name}</h2><p>{selected.breed || 'Breed not specified'} <span>·</span> {selected.sex}</p><div className="pet-hub-profile-chips"><span><CalendarDays size={15}/> {selected.age} years old</span><span><Scale size={15}/> {latestWeight ? `${latestWeight.weightKg} kg` : 'No weight yet'}</span></div></div></div>
        <div className="pet-hub-profile-actions"><button type="button" className="pet-hub-secondary-action" onClick={() => openEdit(selected)}><Pencil size={16}/> Edit Profile</button><button type="button" className="pet-hub-danger-action" onClick={() => startDelete(selected)}><Trash2 size={16}/> Delete</button></div>
      </section>
      <nav className="pet-hub-tabs" aria-label="Pet profile sections">{tabs.map(({ value, label, Icon }) => <button key={value} type="button" aria-current={activeTab === value ? 'page' : undefined} aria-pressed={activeTab === value} onClick={() => setActiveTab(value)} className={`pet-hub-tab ${activeTab === value ? 'is-active' : ''}`}><Icon size={17} aria-hidden="true"/><span>{label}</span></button>)}</nav>
      <section className="pet-hub-content"><header className="pet-hub-section-top"><div className="pet-hub-section-icon"><tabInfo.Icon size={21}/></div><div><p className="pet-hub-kicker">{selected.name.toUpperCase()}'S CARE HUB</p><h2>{tabInfo.label}</h2><p>{({overview: 'A simple overview of key details in your pet profile.', history: 'Your symptom observations and saved educational assessments.', journal: 'Keep notes about vet consultations, concerns and care.', treatments: 'Track recorded vaccinations and deworming treatments.', appointments: 'Keep your upcoming and previous vet visit reminders together.', weights: 'Review weight measurements over time.', contacts: 'Keep trusted clinic details easy to find.'})[activeTab]}</p></div></header>
        {activeTab === 'overview' && <div className="pet-hub-overview">
          <div className="pet-hub-overview-main">
            <div className="pet-hub-mini-heading"><ClipboardList size={19}/><h3>Health & profile notes</h3></div>
            <div className="pet-hub-facts">{[['Known allergies', selected.allergies, HeartPulse], ['Existing conditions', selected.existingConditions, ShieldCheck], ['Current medications', selected.currentMedications, Stethoscope], ['Other notes', selected.notes, FileHeart]].map(([label, value, Icon]) => <section key={label} className="pet-hub-fact-card"><div className="pet-hub-fact-icon"><Icon size={18}/></div><div><h4>{label}</h4><p>{value || 'No information added yet.'}</p></div></section>)}</div>
          </div>
          <aside className="pet-hub-next-actions"><div className="pet-hub-next-icon"><HeartPulse size={23}/></div><h3>Keep their health story together</h3><p>Review observations, record vet advice, check preventive care and keep everything organized.</p><button type="button" onClick={() => setActiveTab('history')} className="pet-hub-main-action">View Health History <ChevronRight size={18}/></button><button type="button" onClick={() => setActiveTab('treatments')} className="pet-hub-secondary-action">Vaccines & Deworming <ChevronRight size={17}/></button></aside>
        </div>}
        {activeTab === 'history' && <PetHealthHistory key={selected._id} pet={selected} onAssessSymptoms={onAssessSymptoms}/>}
        {activeTab === 'journal' && <PetJournal key={selected._id} petId={selected._id}/>}
        {['treatments', 'appointments', 'weights', 'contacts'].includes(activeTab) && <CareManager key={`${selected._id}-${activeTab}`} kind={activeTab} fixedPetId={activeTab === 'contacts' ? '' : selected._id} embedded onNavigate={onNavigate} />}
      </section>
    </section> : <section className="pet-hub-directory">
      <div className="pet-hub-directory-heading"><div><p className="pet-hub-kicker"><PawPrint size={15}/> YOUR COMPANIONS</p><h2>Pet profiles</h2><p>Select a pet to open their health and care records.</p></div>{!loading && <span className="pet-hub-total">{pets.length} {pets.length === 1 ? 'pet' : 'pets'}</span>}</div>
      <div className="pet-hub-overview-stats">{summary.map(({label,value,Icon}) => <div key={label} className="pet-hub-stat"><div className="pet-hub-stat-icon"><Icon size={19}/></div><div><strong>{loading ? '—' : value}</strong><span>{label}</span></div></div>)}</div>
      <div className="pet-hub-directory-toolbar"><label className="pet-hub-search"><Search size={19} aria-hidden="true"/><span className="sr-only">Search pets by name or breed</span><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or breed" /></label><label className="pet-hub-select"><span className="sr-only">Filter species</span><select value={species} onChange={e => setSpecies(e.target.value)}><option>All</option><option>Dog</option><option>Cat</option></select></label></div>
      {loading && <div className="pet-hub-state" role="status">Loading pet profiles...</div>}
      {!loading && pets.length === 0 && !error && <div className="pet-hub-state pet-hub-state-empty"><div className="pet-hub-state-icon"><PawPrint size={33}/></div><h3>Every great care journey starts here</h3><p>Add your first pet to create a profile and keep their records together.</p><button type="button" className="pet-hub-main-action" onClick={openAdd}><Plus size={18}/> Add Your First Pet</button></div>}
      {!loading && pets.length > 0 && visible.length === 0 && <div className="pet-hub-state"><Search size={24}/><h3>No matching pets</h3><p>Try another name or change the species filter.</p><button type="button" className="pet-hub-secondary-action" onClick={() => { setSearch(''); setSpecies('All'); }}>Clear filters</button></div>}
      <div className="pet-hub-pet-grid">{visible.map(pet => <article key={pet._id} className="pet-hub-pet-card"><div className="pet-hub-pet-identity"><PetPhoto pet={pet} size="small"/><div><span className="pet-hub-pet-type">{pet.species}</span><h3>{pet.name}</h3><p>{pet.breed || 'Breed not specified'}</p></div></div><div className="pet-hub-pet-meta"><span><CalendarDays size={15}/> {pet.age} years old</span><span><ShieldCheck size={15}/> Profile saved</span></div><div className="pet-hub-pet-note"><h4>Care snapshot</h4><p>{pet.existingConditions || pet.allergies || 'Your pet’s health records and care notes are ready whenever you need them.'}</p></div><button type="button" className="pet-hub-card-open" onClick={() => showPet(pet, tabs.some(t => t.value === initialTab) ? initialTab : 'overview')}>Open pet profile <ChevronRight size={18}/></button></article>)}</div>
    </section>}

    {deleteTarget && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="presentation"><section role="dialog" aria-modal="true" aria-labelledby="delete-pet-title" className="pet-hub-delete-dialog w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"><h2 id="delete-pet-title" className="text-xl font-bold text-red-800">Permanently delete {deleteTarget.name}?</h2><p className="mt-3 text-sm text-gray-700">This also deletes linked symptom assessments, saved AI reports, consultations, vaccination and deworming records, appointments, weight history, and health notes. This cannot be undone.</p><label className="mt-5 block text-sm font-semibold">Type <strong>DELETE {deleteTarget.name}</strong> to confirm<input autoFocus className="mt-2 w-full rounded-xl border border-red-300 p-3" value={deletePhrase} onChange={e => setDeletePhrase(e.target.value)}/></label><div className="mt-6 flex flex-wrap justify-end gap-3"><button type="button" onClick={() => { setDeleteTarget(null); setDeletePhrase(''); }} className="pet-hub-secondary-action">Cancel</button><button type="button" disabled={busy || deletePhrase !== `DELETE ${deleteTarget.name}`} onClick={confirmDelete} className="pet-hub-danger-confirm">{busy ? 'Deleting...' : 'Delete Pet and Records'}</button></div></section></div>}
  </main>;
}
