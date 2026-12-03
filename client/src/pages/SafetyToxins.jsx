import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpRight, BookOpen, CheckCircle2, ChevronDown, ClipboardList, Search, ShieldAlert, ShieldCheck, Stethoscope } from 'lucide-react';
import { safetyHazards, safetyReferences } from '../data/toxinEducation';

const speciesOptions = ['All', 'Dog', 'Cat'];
const categories = ['All', 'Foods & Drinks', 'Plants', 'Medicines', 'Household'];

export default function SafetyToxins() {
  const [query, setQuery] = useState('');
  const [species, setSpecies] = useState('All');
  const [category, setCategory] = useState('All');
  const [expanded, setExpanded] = useState(null);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return safetyHazards.filter(h =>
      (species === 'All' || h.pets.includes(species)) &&
      (category === 'All' || h.category === category) &&
      (!q || [h.name, h.summary, h.signs, h.prevention].some(s => s.toLowerCase().includes(q)))
    );
  }, [query, species, category]);

  return <main className="min-h-screen bg-[#e7f5eb] px-4 py-10 text-slate-800 sm:px-6">
    <div className="mx-auto max-w-6xl">
      <header className="overflow-hidden rounded-3xl bg-[#125c3a] px-6 py-9 text-white sm:px-10">
        <p className="flex items-center gap-2 text-sm font-bold tracking-wide text-green-100"><ShieldCheck size={18}/> PET SAFETY LIBRARY</p>
        <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">Safety & Toxins</h1>
        <p className="mt-3 max-w-3xl text-green-50">Understand common hazards around the home, learn what signs to watch for, and take safer next steps when an exposure is suspected.</p>
        <p className="mt-4 text-sm text-green-100">Information is educational and does not replace veterinary assessment or poison-control advice.</p>
      </header>

      <section aria-labelledby="safety-emergency" className="mt-6 rounded-2xl border border-rose-300 bg-rose-50 p-6">
        <div className="flex items-start gap-3"><ShieldAlert size={27} className="mt-1 shrink-0 text-rose-800"/><div>
          <h2 id="safety-emergency" className="text-xl font-bold text-rose-900">Think your pet swallowed something harmful?</h2>
          <p className="mt-2 leading-relaxed text-rose-950">Call a veterinarian or an emergency animal clinic promptly, even if your pet seems normal. Do not induce vomiting, give medicine, or try home remedies unless a veterinary professional directs you.</p>
          <p className="mt-2 text-sm text-rose-900">If safe, keep the product packaging and note the substance, approximate time, amount, and your pet's weight to share with the clinic.</p>
        </div></div>
      </section>

      <section className="mt-7 grid gap-4 sm:grid-cols-3" aria-label="Safety reminders">
        {[
          [CheckCircle2, 'Prevent exposure', 'Store foods, medicines, plants, and chemicals where pets cannot reach them.'],
          [ClipboardList, 'Know what was involved', 'Keep labels and ingredient lists so a veterinary professional can identify the substance.'],
          [Stethoscope, 'Act early', 'Certain toxins cause delayed symptoms. Do not wait for a visible reaction before seeking help.'],
        ].map(([Icon,heading,copy]) => <article key={heading} className="rounded-2xl border border-green-200 bg-white p-5 shadow-sm"><Icon className="text-green-700" size={24}/><h3 className="mt-3 font-bold text-green-950">{heading}</h3><p className="mt-2 text-sm leading-relaxed text-gray-600">{copy}</p></article>)}
      </section>

      <section className="mt-8 rounded-3xl border border-green-100 bg-white p-5 shadow-sm sm:p-7" aria-label="Search pet hazards">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-2xl font-bold text-green-950">Explore pet hazards</h2><p className="mt-1 text-sm text-gray-600">Search by hazard, signs, or prevention advice.</p></div><span className="rounded-full bg-green-100 px-4 py-2 text-sm font-semibold text-green-900">{filtered.length} of {safetyHazards.length} items</span></div>
        <label htmlFor="safety-search" className="mt-5 block text-sm font-bold text-green-950">Search this guide</label>
        <div className="relative mt-2"><Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-green-700" size={20}/><input id="safety-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Try chocolate, lilies, weakness, medication..." className="w-full rounded-xl border border-green-200 py-3 pl-12 pr-4 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-200" /></div>
        <div className="mt-5 grid gap-4 md:grid-cols-2"><div><p className="mb-2 text-sm font-bold text-green-950">Pet type</p><div className="flex flex-wrap gap-2">{speciesOptions.map(s=><button type="button" key={s} aria-pressed={species===s} onClick={()=>setSpecies(s)} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${species===s?'bg-green-800 text-white':'bg-green-50 text-green-900 hover:bg-green-100'}`}>{s==='All'?'All pets':s}</button>)}</div></div><div><p className="mb-2 text-sm font-bold text-green-950">Category</p><div className="flex flex-wrap gap-2">{categories.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>setCategory(c)} className={`rounded-full px-3 py-2 text-sm font-semibold transition ${category===c?'bg-green-800 text-white':'bg-green-50 text-green-900 hover:bg-green-100'}`}>{c}</button>)}</div></div></div>
      </section>

      <section className="mt-8" aria-labelledby="hazard-results">
        <div className="flex items-start justify-between gap-4"><div><h2 id="hazard-results" className="text-2xl font-bold text-green-950">Common hazards & prevention</h2><p className="mt-1 max-w-3xl text-sm text-gray-600">An item not listed here—or not listed for a particular species—is not necessarily safe. Toxicity depends on the substance and circumstances.</p></div></div>
        {filtered.length===0 ? <div className="mt-5 rounded-2xl bg-white p-9 text-center"><p className="font-semibold">No matching items found.</p><button type="button" onClick={()=>{setQuery('');setSpecies('All');setCategory('All');}} className="mt-3 rounded-lg bg-green-800 px-5 py-2 font-semibold text-white">Clear filters</button></div> :
          <div className="mt-5 grid items-start gap-5 md:grid-cols-2">{filtered.map(h => <article key={h.id} className="self-start overflow-hidden rounded-2xl border border-[#b7d8bf] bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
            <div className="flex items-start gap-3"><span className="rounded-xl bg-green-50 p-3 text-green-800"><AlertTriangle size={22} aria-hidden="true"/></span><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wider text-green-700">{h.category}</p><h3 className="mt-1 text-xl font-bold text-green-950">{h.name}</h3><p className="mt-1 text-xs text-gray-500">Potential concern for: {h.pets.join(' & ')}</p></div></div>
            <p className="mt-4 leading-relaxed text-gray-700">{h.summary}</p>
            <button type="button" aria-expanded={expanded===h.id} onClick={()=>setExpanded(prev=>prev===h.id?null:h.id)} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800">{expanded===h.id?'Hide details':'View details'}<ChevronDown size={18} className={expanded===h.id?'rotate-180 transition-transform':'transition-transform'}/></button>
            {expanded===h.id && <div className="mt-4 space-y-4 border-t border-green-100 pt-4 text-sm leading-relaxed"><div><h4 className="font-bold text-green-950">Possible warning signs</h4><p className="mt-1 text-gray-700">{h.signs}</p></div><div><h4 className="font-bold text-green-950">How to help prevent exposure</h4><p className="mt-1 text-gray-700">{h.prevention}</p></div><div className="rounded-xl bg-amber-50 p-4"><h4 className="font-bold text-amber-900">If exposure may have happened</h4><p className="mt-1 text-amber-950">{h.action}</p></div></div>}
          </article>)}</div>}
      </section>

      <section className="mt-9 rounded-3xl border border-green-200 bg-white p-6 sm:p-8"><div className="flex items-center gap-2"><BookOpen size={23} className="text-green-700"/><h2 className="text-xl font-bold text-green-950">Further reading & references</h2></div><p className="mt-2 text-sm text-gray-600">Explore veterinary and animal-safety resources for more detail. This guide is not exhaustive.</p><ul className="mt-4 grid gap-3 md:grid-cols-2">{safetyReferences.map(r=><li key={r.url}><a className="inline-flex items-start gap-1 text-sm font-semibold text-green-800 underline-offset-4 hover:underline" target="_blank" rel="noopener noreferrer" href={r.url}>{r.name}<ArrowUpRight size={15}/></a></li>)}</ul></section>
    </div>
  </main>;
}
