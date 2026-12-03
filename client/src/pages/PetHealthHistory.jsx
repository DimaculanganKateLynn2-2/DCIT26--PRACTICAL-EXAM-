import { useEffect, useState } from 'react';
import { getPetHealthRecords, updateHealthRecord, deleteHealthRecord } from '../services/healthRecordApi';
import PdfDownloadButton from '../components/PdfDownloadButton';
import { HeartPulse, RefreshCw, Plus } from 'lucide-react';

const durationOptions = ['Just started', 'Less than 24 hours', '1-2 days', '3 days or longer', 'Not sure'];
function ReportList({ title, items }) {
  if (!Array.isArray(items) || !items.length) return null;
  return <div className="mt-4"><h4 className="font-bold text-green-950">{title}</h4><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-700">{items.map((item, i) => <li key={i} className="break-words">{item}</li>)}</ul></div>;
}

export default function PetHealthHistory({ pet, onAssessSymptoms }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [expanded, setExpanded] = useState('');
  const [editing, setEditing] = useState('');
  const [form, setForm] = useState({ symptoms: '', duration: '', notes: '' });
  const [reload, setReload] = useState(0);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setRecords([]); setExpanded(''); setEditing('');
    getPetHealthRecords(pet._id, 0, controller.signal, filter)
      .then(items => { if (!controller.signal.aborted) { setRecords(items); setHasMore(items.length === 50); } })
      .catch(err => { if (!controller.signal.aborted && err.name !== 'AbortError') setError(err.message || 'Could not load observations.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [pet._id, reload, filter]);

  async function loadMore() {
    setLoadingMore(true); setError('');
    try {
      const next = await getPetHealthRecords(pet._id, records.length, undefined, filter);
      setRecords(previous => [...previous, ...next.filter(item => !previous.some(r => r._id === item._id))]);
      setHasMore(next.length === 50);
    } catch (err) { setError(err.message || 'Could not load older observations.'); }
    finally { setLoadingMore(false); }
  }
  function beginEdit(record) {
    setEditing(record._id);
    setExpanded(record._id);
    setForm({ symptoms: record.symptoms.join(', '), duration: record.duration, notes: record.notes || '' });
    setSuccess(''); setError('');
  }
  async function saveEdit(record) {
    const symptoms = [...new Set(form.symptoms.split(',').map(x => x.trim()).filter(Boolean))];
    if (!symptoms.length || symptoms.length > 16) return setError('Enter 1 to 16 symptoms separated by commas.');
    setBusy(true); setError(''); setSuccess('');
    try {
      const updated = await updateHealthRecord(record._id, { petId: pet._id, symptoms, duration: form.duration, notes: form.notes });
      setRecords(previous => previous.map(item => item._id === record._id ? updated : item));
      setEditing(''); setSuccess('Observation updated.');
    } catch (err) { setError(err.message || 'Could not update observation.'); }
    finally { setBusy(false); }
  }
  async function remove(record) {
    if (!window.confirm(`Permanently delete this observation for ${pet.name}?`)) return;
    setBusy(true); setError(''); setSuccess('');
    try { await deleteHealthRecord(record._id); setRecords(prev => prev.filter(r => r._id !== record._id)); if (expanded === record._id) setExpanded(''); setEditing(''); setSuccess('Observation removed.'); }
    catch (err) { setError(err.message || 'Could not delete observation.'); }
    finally { setBusy(false); }
  }

  return <div className="pet-hub-history">
    <div className="pet-hub-note-banner"><HeartPulse size={20}/><p>Review owner-reported observations and AI educational assessments for <strong>{pet.name}</strong>. These records belong to this pet only.</p></div>
    <div className="pet-hub-history-toolbar"><div><span className="pet-hub-history-count">{loading ? 'Loading records' : `${records.length} visible ${records.length === 1 ? 'entry' : 'entries'}`}</span><span className="pet-hub-history-caption">Symptom observations & reports</span></div>
      <div className="pet-hub-history-actions"><button type="button" onClick={() => setReload(x => x + 1)} disabled={loading || busy} className="pet-hub-secondary-action"><RefreshCw size={16}/> Refresh</button>
      {onAssessSymptoms && <button type="button" onClick={onAssessSymptoms} className="pet-hub-main-action"><Plus size={16}/> Record Symptoms</button>}</div>
    </div>
    <div role="group" aria-label="Filter health records" className="pet-hub-history-filters">{[['all', 'All Records'], ['observations', 'Observations Only'], ['ai', 'AI Assessments Only']].map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={`rounded-xl border px-4 py-2 text-sm font-semibold ${filter === value ? 'border-green-800 bg-green-800 text-white' : 'border-green-200 bg-white text-green-900 hover:bg-green-50'}`}>{label}</button>)}</div>
    {loading && <p role="status" className="mt-5 text-gray-500">Loading {pet.name}'s observations...</p>}
    {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
    {success && <p role="status" className="mt-5 rounded-xl bg-green-100 p-3 text-green-900">{success}</p>}
    {!loading && records.length === 0 && <p className="pet-hub-care-empty">No symptom observations saved for {pet.name} yet.</p>}
    <div className="pet-hub-history-list">{records.map(record => {
      const report = record.aiReport;
      const open = expanded === record._id;
      return <article key={record._id} className="pet-hub-history-card">
        <div className="flex flex-wrap justify-between gap-3"><div><h3 className="text-lg font-bold text-green-900">{pet.name}: {record.symptoms.join(', ')}</h3><p className="mt-1 text-xs text-gray-500">{new Date(record.createdAt).toLocaleString()}</p></div><span className={`h-fit rounded-full px-3 py-1 text-sm font-semibold ${record.emergencyFlag || report?.urgency === 'High' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-800'}`}>{report ? `AI: ${report.urgency || 'Guidance recorded'}` : record.emergencyFlag ? 'Emergency sign' : 'Observation'}</span></div>
        <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => setExpanded(open ? '' : record._id)} aria-expanded={open} className="rounded-lg border border-green-300 px-3 py-2 text-sm font-semibold text-green-900">{open ? 'Hide Details' : 'View Details'}</button><PdfDownloadButton recordId={record._id} petName={pet.name} />{!report && <button type="button" disabled={busy} onClick={() => beginEdit(record)} className="rounded-lg border border-green-300 px-3 py-2 text-sm font-semibold text-green-900">Edit Observation</button>}<button type="button" disabled={busy} onClick={() => remove(record)} className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-800">Delete</button></div>
        {open && <div className="pet-hub-history-expanded mt-4 border-t border-green-100 pt-4"><p><strong>Duration:</strong> {record.duration}</p>{record.notes && <p className="mt-2 whitespace-pre-wrap text-sm"><strong>Notes:</strong> {record.notes}</p>}{record.symptomDetails?.length > 0 && <ul className="mt-3 list-disc pl-5 text-sm">{record.symptomDetails.map((s,i) => <li key={i}>{s.name}: {s.severity}</li>)}</ul>}
          {report ? <div className="mt-4 rounded-xl bg-green-50 p-5"><h4 className="font-bold text-green-950">AI Educational Assessment</h4><p className="mt-1 text-xs text-green-900">Not a confirmed diagnosis. Generated with {record.aiModel || 'AI'}.</p><ReportList title="Possible concerns" items={report.possibleConcerns} /><ReportList title="Explanations" items={report.explanations} /><ReportList title="Recommended next steps" items={report.nextSteps} /><ReportList title="Warning signs" items={report.warningSigns} /><ReportList title="Questions for your veterinarian" items={report.questionsForVet} /></div> : <p className="mt-3 text-sm text-gray-500">Observation saved without AI analysis.</p>}
          {editing === record._id && <form onSubmit={e => { e.preventDefault(); saveEdit(record); }} className="mt-5 space-y-3 rounded-xl border border-green-200 bg-green-50 p-4"><p className="font-semibold text-green-900">Edit owner-reported observation</p><label className="block text-sm font-semibold">Symptoms (comma-separated)<input required className="mt-1 w-full rounded-lg border border-gray-300 p-3" maxLength={800} value={form.symptoms} onChange={e => setForm(v => ({ ...v, symptoms: e.target.value }))}/></label><label className="block text-sm font-semibold">Duration<select className="mt-1 w-full rounded-lg border border-gray-300 p-3" value={form.duration} onChange={e => setForm(v => ({ ...v, duration: e.target.value }))}>{durationOptions.map(o => <option key={o}>{o}</option>)}</select></label><label className="block text-sm font-semibold">Notes<textarea className="mt-1 w-full rounded-lg border border-gray-300 p-3" maxLength={1500} value={form.notes} onChange={e => setForm(v => ({ ...v, notes: e.target.value }))}/></label><div className="flex gap-2"><button type="submit" disabled={busy} className="rounded-lg bg-green-700 px-4 py-2 text-white">Save Changes</button><button type="button" onClick={() => setEditing('')} className="rounded-lg border border-green-300 px-4 py-2">Cancel</button></div></form>}
        </div>}
      </article>;
    })}</div>
    {!loading && hasMore && <div className="mt-6 text-center"><button onClick={loadMore} disabled={loadingMore} className="rounded-xl border border-green-400 bg-white px-6 py-3 font-semibold text-green-900 disabled:opacity-50">{loadingMore ? 'Loading…' : 'Load older observations'}</button></div>}
  </div>;
}
