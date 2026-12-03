import { FileHeart, Pencil, Save, ClipboardList, CalendarDays, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listPetJournal, savePetJournal, deletePetJournal } from '../services/petJournalApi';
const initial = { kind: 'Illness or Concern', title: '', date: new Date().toISOString().slice(0, 10), notes: '' };
const kinds = ['Illness or Concern', 'Veterinary Consultation', 'Medication', 'Other Care Note'];
const inputClass = 'mt-1 block w-full rounded-xl border border-green-200 bg-white p-3 focus:border-green-600 focus:outline-none';
export default function PetJournal({ petId }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ ...initial });
  const [editing, setEditing] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setItems([]); setEditing(''); setForm({ ...initial });
    listPetJournal(petId, controller.signal).then(data => { if (!controller.signal.aborted) setItems(data); })
      .catch(err => { if (!controller.signal.aborted && err.name !== 'AbortError') setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [petId, revision]);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setSuccess('');
    try {
      await savePetJournal(petId, form, editing);
      setForm({ ...initial }); setEditing(''); setSuccess('Health note saved.'); setRevision(n => n + 1);
    } catch (err) { setError(err.message || 'Could not save health note.'); }
    finally { setBusy(false); }
  }
  function edit(item) { setEditing(item._id); setForm({ kind: item.kind, title: item.title, date: item.date, notes: item.notes || '' }); document.getElementById('pet-journal-form')?.scrollIntoView({ behavior: 'smooth' }); }
  async function remove(item) {
    if (!window.confirm(`Permanently delete the note “${item.title}”?`)) return;
    setBusy(true); setError(''); setSuccess('');
    try { await deletePetJournal(petId, item._id); setItems(p => p.filter(x => x._id !== item._id)); if (editing === item._id) { setEditing(''); setForm({ ...initial }); } setSuccess('Health note deleted.'); }
    catch (err) { setError(err.message || 'Could not delete note.'); }
    finally { setBusy(false); }
  }
  return <div className="pet-hub-journal">
    <div className="pet-hub-note-banner"><FileHeart size={20}/><p>Keep owner-reported concerns, veterinary consultations and medication notes here. These are not verified medical records or AI diagnoses.</p></div>
    {error && <p role="alert" className="pet-hub-alert pet-hub-alert-error">{error}</p>}
    {success && <p role="status" className="pet-hub-alert pet-hub-alert-success">{success}</p>}
    <div className="pet-hub-care-columns">
      <form onSubmit={submit} id="pet-journal-form" className="pet-hub-care-form-panel pet-hub-journal-form">
        <div className="pet-hub-card-heading"><span className="pet-hub-card-icon"><Pencil size={19}/></span><div><h4>{editing ? 'Edit Health Note' : 'New Health Note'}</h4><p>Write down what matters.</p></div></div>
        <div className="pet-hub-care-form">
          <label className="pet-hub-care-field"><span>Category</span><select className={inputClass} value={form.kind} onChange={e => setForm(f => ({ ...f, kind: e.target.value }))}>{kinds.map(k => <option key={k}>{k}</option>)}</select></label>
          <label className="pet-hub-care-field"><span>Title</span><input className={inputClass} value={form.title} maxLength={120} required onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Follow-up consultation" /></label>
          <label className="pet-hub-care-field"><span>Date</span><input type="date" max={new Date().toISOString().slice(0, 10)} className={inputClass} value={form.date} required onChange={e => setForm(f => ({ ...f, date: e.target.value }))} /></label>
          <label className="pet-hub-care-field"><span>Description / vet-provided instructions</span><textarea className={inputClass} rows={4} maxLength={1500} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="What was observed or advised by the veterinarian?" /></label>
        </div>
        <button type="submit" disabled={busy || loading} className="pet-hub-main-action pet-hub-care-submit"><Save size={16}/>{busy ? 'Saving...' : editing ? 'Save Changes' : 'Save Note'}</button>
        {editing && <button type="button" onClick={() => { setEditing(''); setForm({ ...initial }); }} className="pet-hub-secondary-action pet-hub-care-submit">Cancel Editing</button>}
      </form>
      <section className="pet-hub-care-record-panel">
        <div className="pet-hub-card-heading"><span className="pet-hub-card-icon"><ClipboardList size={19}/></span><div><h4>Saved Health Notes</h4><p>{loading ? 'Loading notes…' : `${items.length} ${items.length === 1 ? 'entry' : 'entries'} in this pet's journal`}</p></div></div>
        {loading ? <div className="pet-hub-care-empty" role="status">Loading notes...</div> : items.length === 0 ? <div className="pet-hub-care-empty"><FileHeart size={24}/><p>No notes for this pet yet.</p><small>Add your first note using the form.</small></div> : <div className="pet-hub-record-list">{items.map(item => <article key={item._id} className="pet-hub-record-card"><div className="pet-hub-record-head"><div><span className="pet-hub-record-eyebrow">{item.kind}</span><h5>{item.title}</h5></div><span className="pet-hub-record-date"><CalendarDays size={14}/>{item.date}</span></div>{item.notes && <p className="pet-hub-record-notes">{item.notes}</p>}<div className="pet-hub-record-actions"><button type="button" disabled={busy} className="pet-hub-record-action" onClick={() => edit(item)}><Pencil size={15}/> Edit</button><button type="button" disabled={busy} className="pet-hub-record-action is-danger" onClick={() => remove(item)}><Trash2 size={15}/> Delete</button></div></article>)}</div>}
      </section>
    </div>
  </div>;
}
