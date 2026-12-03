import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CircleAlert, Clock3, LocateFixed, MapPin, Navigation, Phone, Route, Search, Stethoscope, BookmarkPlus, X } from 'lucide-react';
import ClinicMap from '../components/ClinicMap';
import { findDrivingRoute, findNearbyClinics, searchClinicPlace, suggestClinicPlaces } from '../services/clinicApi';
import { validCoords, metersBetween, shouldRefreshRoute } from '../utils/clinicNavigation';
import { useAuth } from '../context/AuthContext';
import { saveCare, listCare } from '../services/careApi';

const radii = [3, 5, 10];
const fmtDistance = meters => meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters || 0)} m`;
function directionText(step) {
  if (step.type === 'arrive') return 'Arrive at the veterinary clinic';
  if (step.type === 'depart') return `Start${step.road ? ` on ${step.road}` : ' your journey'}`;
  if (step.type === 'roundabout' || step.type === 'rotary') return `Enter the roundabout${step.road ? ` toward ${step.road}` : ''}`;
  if (step.type === 'end of road') return `At the end of the road, turn ${step.modifier || 'as indicated'}${step.road ? ` onto ${step.road}` : ''}`;
  if (['turn', 'fork', 'on ramp', 'off ramp', 'merge'].includes(step.type)) {
    const actions = { turn: 'Turn', fork: 'Keep', 'on ramp': 'Take the ramp', 'off ramp': 'Exit', merge: 'Merge' };
    return `${actions[step.type]} ${step.modifier || 'ahead'}${step.road ? ` onto ${step.road}` : ''}`;
  }
  if (step.type === 'new name') return `Continue${step.road ? ` on ${step.road}` : ''}`;
  return `Continue ${step.modifier || 'ahead'}${step.road ? ` on ${step.road}` : ''}`;
}
function currentDeviceLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error('Device location is unavailable in this browser.')); return; }
    navigator.geolocation.getCurrentPosition(position => {
      const { latitude: lat, longitude: lon, accuracy } = position.coords;
      if (!validCoords(lat, lon)) { reject(new Error('Your device returned an invalid location.')); return; }
      resolve({ lat, lon, accuracy, timestamp: position.timestamp || Date.now(), label: 'Current GPS location', source: 'device' });
    }, error => reject(new Error(error.code === 1 ? 'Location permission denied. Enable location access to use GPS navigation.' : 'Could not read your device location. Try again outdoors or use the search center.')),
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  });
}

function contactDraftFromClinic(clinic) {
  const rawPhone = String(clinic.phone || '').split(/[;,/]/)[0].trim().slice(0, 40);
  const safePhone = /^[+\d() .-]+$/.test(rawPhone) && /\d/.test(rawPhone) ? rawPhone : '';
  return {
    clinic: String(clinic.name || '').slice(0, 160),
    veterinarian: '',
    phone: safePhone,
    address: String(clinic.address || '').slice(0, 300),
    notes: clinic.openingHours ? `Opening hours (unverified listing): ${clinic.openingHours}`.slice(0, 1500) : '',
  };
}

export default function NearbyVetClinics({ onLoginToSave, onGoToContacts }) {
  const { user } = useAuth();
  const [contactFormOpen, setContactFormOpen] = useState(false);
  const [contactForm, setContactForm] = useState({ clinic:'', veterinarian:'', phone:'', address:'', notes:'' });
  const [contactBusy, setContactBusy] = useState(false);
  const [contactError, setContactError] = useState('');
  const [contactMessage, setContactMessage] = useState('');

  const [place, setPlace] = useState('');
  const [pickedPlace, setPickedPlace] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestBusy, setSuggestBusy] = useState(false);
  const [suggestError, setSuggestError] = useState('');
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [origin, setOrigin] = useState(null); // Clinic search center; independent from actual GPS start.
  const [radius, setRadius] = useState(5);
  const [clinics, setClinics] = useState([]);
  const [selected, setSelected] = useState(null);
  const [routeData, setRouteData] = useState(null);
  const [routeStart, setRouteStart] = useState(null);
  const [gpsPoint, setGpsPoint] = useState(null);
  const [gpsUpdatedAt, setGpsUpdatedAt] = useState(null);
  const [navigationMode, setNavigationMode] = useState('off'); // off, starting, live
  const [routeUpdating, setRouteUpdating] = useState(false);
  const [routeUpdateNotice, setRouteUpdateNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [routeBusy, setRouteBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [routeError, setRouteError] = useState('');
  const searchRef = useRef(null), searchSeq = useRef(0);
  const routeRef = useRef(null);
  const navigationSessionRef = useRef(0);
  const liveWatchRef = useRef(null);
  const lastRerouteRef = useRef(0);
  const rerouteRef = useRef(null);
  const routeAnchorRef = useRef(null);

  // Search as you type. The backend uses Photon, which permits autocomplete, not Nominatim.
  useEffect(() => {
    const q = place.trim();
    if (!suggestOpen || q.length < 3 || (pickedPlace && pickedPlace.label === q)) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSuggestBusy(true); setSuggestError('');
      try {
        const response = await suggestClinicPlaces(q, controller.signal);
        if (!controller.signal.aborted) { setSuggestions(Array.isArray(response.suggestions) ? response.suggestions : []); setActiveSuggestion(-1); }
      } catch (e) {
        if (!controller.signal.aborted) { setSuggestError(e.message || 'Suggestions unavailable. You can still press Search.'); setSuggestions([]); }
      } finally { if (!controller.signal.aborted) setSuggestBusy(false); }
    }, 550);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [place, suggestOpen, pickedPlace]);

  // Stop GPS immediately when leaving the page; do not keep tracking in the background.
  useEffect(() => () => {
    searchRef.current?.abort();
    routeRef.current?.abort();
    if (liveWatchRef.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(liveWatchRef.current);
    rerouteRef.current?.abort();
    navigationSessionRef.current++;
  }, []);

  function stopLive() {
    navigationSessionRef.current++;
    if (liveWatchRef.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(liveWatchRef.current);
    liveWatchRef.current = null;
    routeRef.current?.abort(); routeRef.current = null;
    rerouteRef.current?.abort(); rerouteRef.current = null;
    setRouteUpdating(false);
    setNavigationMode('off');
  }
  function cancelRoute() {
    stopLive();
    setRouteBusy(false);
    setRouteData(null); setRouteStart(null); setRouteError('');
    setGpsPoint(null); setGpsUpdatedAt(null); setRouteUpdateNotice('');
    routeAnchorRef.current = null;
    lastRerouteRef.current = 0;
  }
  function newSearch() {
    searchSeq.current++; searchRef.current?.abort();
    const request = new AbortController(); searchRef.current = request;
    setBusy(true); setError(''); setSearched(false);
    setClinics([]); setSelected(null); cancelRoute();
    return { request, sequence: searchSeq.current };
  }
  async function loadClinics(point, range, state) {
    setOrigin(point);
    try {
      const result = await findNearbyClinics({ lat: point.lat, lon: point.lon, radius: range }, state.request.signal);
      if (state.request.signal.aborted || state.sequence !== searchSeq.current) return;
      setClinics(Array.isArray(result.clinics) ? result.clinics : []); setSearched(true);
    } catch (e) {
      if (!state.request.signal.aborted && state.sequence === searchSeq.current) setError(e.message || 'Clinic directory is unavailable. Please try again.');
    } finally { if (!state.request.signal.aborted && state.sequence === searchSeq.current) setBusy(false); }
  }
  async function searchAtSuggestion(suggestion) {
    setPlace(suggestion.label); setPickedPlace(suggestion); setSuggestions([]); setSuggestOpen(false);
    const state = newSearch();
    await loadClinics({ lat: suggestion.lat, lon: suggestion.lon, label: suggestion.label, source: 'place' }, radius, state);
  }
  async function submitPlace(e) {
    e.preventDefault(); setSuggestOpen(false);
    if (place.trim().length < 3) { setError('Enter a place with at least three characters.'); return; }
    const state = newSearch(); setOrigin(null);
    try {
      const found = pickedPlace && pickedPlace.label === place.trim() ? pickedPlace : await searchClinicPlace(place.trim(), state.request.signal);
      if (state.request.signal.aborted || state.sequence !== searchSeq.current) return;
      if (!validCoords(found.lat, found.lon)) throw new Error('Location search returned invalid coordinates.');
      await loadClinics({ lat: found.lat, lon: found.lon, label: found.label || place.trim(), source: 'place' }, radius, state);
    } catch (e) {
      if (!state.request.signal.aborted && state.sequence === searchSeq.current) { setError(e.message || 'Location search unavailable.'); setBusy(false); }
    }
  }
  async function locateMe() {
    const state = newSearch(); setOrigin(null); setSuggestOpen(false);
    try {
      const point = await currentDeviceLocation();
      if (state.sequence !== searchSeq.current) return;
      setGpsPoint(point); setPlace(''); setPickedPlace(null);
      await loadClinics(point, radius, state);
    } catch (e) { if (state.sequence === searchSeq.current) { setError(e.message); setBusy(false); } }
  }
  function changeRadius(e) {
    const next = Number(e.target.value); setRadius(next);
    if (origin) loadClinics(origin, next, newSearch());
  }
  function chooseClinic(id) { setSelected(id); cancelRoute(); setContactFormOpen(false); setContactMessage(''); setContactError(''); }
  function openContactForm(clinic) {
    setSelected(clinic.id);
    setContactForm(contactDraftFromClinic(clinic));
    setContactFormOpen(true); setContactError(''); setContactMessage('');
  }
  async function saveSelectedContact(event) {
    event.preventDefault();
    setContactError(''); setContactMessage('');
    if (!user) {
      try { sessionStorage.setItem('vetcare-pending-vet-contact', JSON.stringify(contactForm)); } catch { /* optional browser storage */ }
      onLoginToSave?.();
      return;
    }
    setContactBusy(true);
    try {
      const existing = await listCare('contacts');
      const same = existing.find(item => item.clinic.toLowerCase().trim() === contactForm.clinic.toLowerCase().trim() && (item.address || '').toLowerCase().trim() === contactForm.address.toLowerCase().trim());
      if (same) { setContactMessage('This clinic is already saved in Vet Contacts. You can open the saved record to edit it.'); return; }
      await saveCare('contacts', contactForm);
      setContactMessage('Saved to Vet Contacts in your account.');
      setContactFormOpen(false);
    } catch (error) { setContactError(error.message || 'Could not save this clinic.'); }
    finally { setContactBusy(false); }
  }
  // Every driving route starts at the visitor's real GPS position, regardless
  // of which city they searched for clinics in. Permission is requested on click.
  async function startNavigation(clinic) {
    cancelRoute();
    const session = ++navigationSessionRef.current;
    const controller = new AbortController();
    routeRef.current = controller;
    setSelected(clinic.id);
    setNavigationMode('starting'); setRouteBusy(true); setRouteError('');
    setRouteUpdateNotice('');
    try {
      const gps = await currentDeviceLocation();
      if (controller.signal.aborted || session !== navigationSessionRef.current) return;
      setGpsPoint(gps); setGpsUpdatedAt(gps.timestamp);
      const route = await findDrivingRoute({ fromLat: gps.lat, fromLon: gps.lon, toLat: clinic.lat, toLon: clinic.lon }, controller.signal);
      if (controller.signal.aborted || session !== navigationSessionRef.current) return;
      if (!Array.isArray(route.coordinates) || route.coordinates.length < 2) throw new Error('Driving route data is unavailable.');
      routeAnchorRef.current = gps;
      setRouteStart(gps); setRouteData(route);
      lastRerouteRef.current = Date.now();
      const watchId = navigator.geolocation.watchPosition(position => {
        if (session !== navigationSessionRef.current) return;
        const { latitude: lat, longitude: lon, accuracy } = position.coords;
        if (!validCoords(lat, lon)) return;
        const point = { lat, lon, accuracy, timestamp: position.timestamp || Date.now(), source: 'device', label: 'Live GPS position' };
        setGpsPoint(point); setGpsUpdatedAt(point.timestamp);
        setRouteUpdateNotice('');
      }, error => {
        if (session !== navigationSessionRef.current) return;
        if (error.code === 1) {
          stopLive();
          setRouteError('Location permission was revoked. Live navigation stopped.');
        } else {
          // Browser watchPosition may recover automatically. Keep the last
          // valid route and location visible instead of inventing movement.
          setRouteUpdateNotice('GPS signal unavailable. Waiting for a new position from your device.');
        }
      }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
      if (session !== navigationSessionRef.current) {
        navigator.geolocation.clearWatch(watchId); return;
      }
      liveWatchRef.current = watchId;
      setNavigationMode('live');
    } catch (e) {
      if (session === navigationSessionRef.current && !controller.signal.aborted) {
        setNavigationMode('off'); setRouteData(null);
        setRouteError(e.message || 'Could not start GPS navigation.');
      }
    } finally {
      if (routeRef.current === controller) {
        routeRef.current = null;
        setRouteBusy(false);
      }
    }
  }

  // Recalculate from a *new actual GPS position* when progress or a road
  // deviation warrants it. Requests are rate-limited for public free services.
  useEffect(() => {
    if (navigationMode !== 'live' || !gpsPoint || !routeData || !selected || rerouteRef.current) return;
    const clinic = clinics.find(c => c.id === selected);
    if (!clinic) return;
    const decision = shouldRefreshRoute({
      point: gpsPoint, route: routeData.coordinates, anchor: routeAnchorRef.current,
      lastAt: lastRerouteRef.current, now: Date.now(),
    });
    if (!decision.shouldRefresh) return;
    lastRerouteRef.current = Date.now();
    const controller = new AbortController();
    const session = navigationSessionRef.current;
    const actualGps = { ...gpsPoint };
    rerouteRef.current = controller;
    setRouteUpdating(true);
    findDrivingRoute({ fromLat: actualGps.lat, fromLon: actualGps.lon, toLat: clinic.lat, toLon: clinic.lon }, controller.signal)
      .then(updated => {
        if (controller.signal.aborted || session !== navigationSessionRef.current || !Array.isArray(updated.coordinates) || updated.coordinates.length < 2) return;
        routeAnchorRef.current = actualGps;
        setRouteStart(actualGps); setRouteData(updated);
        setRouteUpdateNotice('');
      })
      .catch(() => {
        if (!controller.signal.aborted && session === navigationSessionRef.current) {
          setRouteUpdateNotice('Your GPS marker is live, but route recalculation is temporarily unavailable. The displayed route may be outdated.');
        }
      })
      .finally(() => {
        if (rerouteRef.current === controller) {
          rerouteRef.current = null;
          if (session === navigationSessionRef.current) setRouteUpdating(false);
        }
      });
  }, [navigationMode, gpsPoint, routeData, selected, clinics]);

  const selectedClinic = clinics.find(c => c.id === selected);
  function onSearchKeyDown(e) {
    if (!suggestOpen || !suggestions.length) { if (e.key === 'Escape') setSuggestOpen(false); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveSuggestion(i => (i + 1) % suggestions.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveSuggestion(i => i <= 0 ? suggestions.length - 1 : i - 1); }
    else if (e.key === 'Enter' && activeSuggestion >= 0) { e.preventDefault(); searchAtSuggestion(suggestions[activeSuggestion]); }
    else if (e.key === 'Escape') { e.preventDefault(); setSuggestOpen(false); }
  }
  return <main className="mx-auto max-w-7xl px-4 py-7 text-gray-800 sm:px-6 sm:py-10">
    <header className="rounded-3xl bg-gradient-to-br from-[#0c5137] via-[#166e48] to-[#2b8a61] px-6 py-9 text-white shadow-sm sm:px-10">
      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.15em] text-green-100"><Stethoscope size={18}/> VetCare Meadow · Clinic Finder</div>
      <h1 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">Find veterinary care anywhere in the Philippines.</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-green-50 sm:text-base">Search any city with location suggestions. Directions always start at your actual GPS location and follow your movement inside VetCare Meadow.</p>
    </header>
    <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950">
      <div className="flex items-start gap-3"><CircleAlert size={21} className="mt-0.5 shrink-0"/><p><strong>Before visiting:</strong> Call to verify services, address, hours, and emergency availability. This academic map does not provide live traffic, verified turn-by-turn guidance, or guaranteed clinic listings. Do not operate your phone while driving.</p></div>
    </section>
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(300px,0.85fr)_minmax(0,1.5fr)] lg:items-start">
      <aside className="space-y-5">
        <section className="rounded-3xl border border-green-100 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-xl font-extrabold text-green-950">Search for a clinic</h2>
          <p className="mt-2 text-sm text-gray-600">You can find Manila clinics even while in Cavite. Driving directions always start from your actual GPS location, not from the place you searched.</p>
          <form onSubmit={submitPlace} className="mt-5 space-y-4">
            <label htmlFor="clinic-place" className="block text-sm font-semibold text-green-950">City, municipality or place</label>
            <div className="relative">
              <input id="clinic-place" type="search" minLength={3} maxLength={100} required role="combobox" aria-autocomplete="list" aria-expanded={suggestOpen && (suggestions.length > 0 || suggestBusy)} aria-controls="vetcare-place-suggestions" aria-activedescendant={suggestOpen && activeSuggestion >= 0 ? `vetcare-place-${activeSuggestion}` : undefined} value={place} onChange={e => { setPlace(e.target.value); setPickedPlace(null); setSuggestOpen(true); setSuggestions([]); setActiveSuggestion(-1); setSuggestError(''); }} onFocus={() => { if (place.trim().length >= 3 && !pickedPlace) setSuggestOpen(true); }} onBlur={() => window.setTimeout(() => setSuggestOpen(false), 160)} onKeyDown={onSearchKeyDown} disabled={busy} placeholder="Try Manila, Makati, or Dasmariñas" autoComplete="off" className="block w-full rounded-xl border border-green-200 bg-white p-3 pr-10 text-sm text-gray-800 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100"/>
              {suggestBusy && <span className="absolute right-4 top-3.5 text-xs text-green-800">…</span>}
              {suggestOpen && (suggestions.length > 0 || suggestBusy || suggestError) && <div id="vetcare-place-suggestions" role="listbox" aria-label="Recommended locations" className="absolute z-[1000] mt-2 max-h-72 w-full overflow-y-auto rounded-xl border border-green-200 bg-white py-1 shadow-xl">
                {suggestBusy && <p className="px-4 py-2 text-xs text-gray-500">Finding locations…</p>}
                {!suggestBusy && suggestions.map((suggestion, index) => <button id={`vetcare-place-${index}`} role="option" aria-selected={activeSuggestion === index} key={`${suggestion.id}-${index}`} type="button" onMouseDown={event => event.preventDefault()} onClick={() => searchAtSuggestion(suggestion)} className={`flex w-full items-start gap-2 px-3 py-3 text-left text-sm hover:bg-green-50 ${activeSuggestion === index ? 'bg-green-50' : ''}`}>
                  <MapPin size={17} className="mt-0.5 shrink-0 text-green-700"/><span><span className="block font-semibold text-green-950">{suggestion.label}</span><span className="block text-xs capitalize text-gray-500">{suggestion.type || 'Place'}</span></span>
                </button>)}
                {suggestError && <p className="px-3 py-2 text-xs text-amber-800">{suggestError}</p>}
              </div>}
            </div>
            <p className="text-xs text-gray-500">Suggestions load as you type. Click one to search immediately, or press Enter to search your own text.</p>
            <label className="block text-sm font-semibold text-green-950">Search radius
              <select value={radius} onChange={changeRadius} disabled={busy} className="mt-2 block w-full rounded-xl border border-green-200 bg-white p-3 font-normal text-gray-800">
                {radii.map(km => <option key={km} value={km}>{km} kilometers</option>)}
              </select>
            </label>
            <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-800 px-4 py-3 text-sm font-bold text-white hover:bg-green-900 disabled:opacity-60"><Search size={18}/>{busy ? 'Searching…' : 'Search clinics'}</button>
          </form>
          <button type="button" disabled={busy} onClick={locateMe} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-green-300 bg-green-50 px-4 py-3 text-sm font-bold text-green-900 hover:bg-green-100 disabled:opacity-60"><LocateFixed size={18}/> Search around my GPS location</button>
          <p className="mt-3 text-xs text-gray-500">Location permission is requested only when you click a GPS feature. GPS requires HTTPS or localhost.</p>
          {origin && <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-950"><MapPin size={16} className="mr-1 inline"/> Clinic search center: <strong>{origin.label}</strong></p>}
          {busy && <p role="status" className="mt-3 text-sm text-green-800">Looking up veterinary clinics…</p>}
          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        </section>
        <section className="rounded-3xl border border-green-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-2"><h2 className="text-xl font-extrabold text-green-950">Nearby clinics</h2><span className="rounded-full bg-green-100 px-3 py-1 text-sm font-bold text-green-900">{clinics.length}</span></div>
          {!origin && !busy && <p className="mt-4 rounded-xl bg-green-50 p-4 text-sm text-gray-700">Search a location to find clinics on the map.</p>}
          {searched && !clinics.length && <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-gray-700">No mapped veterinary clinic was returned within {radius} km. Try a bigger radius or nearby town.</p>}
          <div className="mt-4 max-h-[560px] space-y-3 overflow-y-auto pr-1">
            {clinics.map(clinic => <article key={clinic.id} className={`rounded-2xl border p-4 transition ${selected === clinic.id ? 'border-green-700 bg-green-50' : 'border-green-100 bg-white hover:border-green-300'}`}>
              <h3 className="font-bold text-green-950">{clinic.name}</h3>
              <p className="mt-2 text-sm text-gray-700"><MapPin size={14} className="mr-1 inline text-green-800"/>{Number.isFinite(clinic.distanceKm) ? `${clinic.distanceKm.toFixed(1)} km straight-line from search center` : 'Distance unavailable'}</p>
              <p className="mt-2 text-sm text-gray-600">{clinic.address || 'Address not listed in OpenStreetMap'}</p>
              {clinic.phone && <p className="mt-2 flex gap-2 text-sm text-gray-600"><Phone size={15} className="shrink-0 text-green-800"/>{clinic.phone}</p>}
              {clinic.openingHours && <p className="mt-2 flex gap-2 text-xs text-gray-500"><Clock3 size={15} className="shrink-0"/>Hours listed: {clinic.openingHours} (unverified)</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => chooseClinic(clinic.id)} className="rounded-lg border border-green-700 px-3 py-2 text-xs font-bold text-green-900 hover:bg-green-100"><MapPin size={14} className="mr-1 inline"/> Show on map</button>
                <button type="button" onClick={() => startNavigation(clinic)} disabled={routeBusy || busy} className="rounded-lg bg-green-800 px-3 py-2 text-xs font-bold text-white hover:bg-green-900 disabled:opacity-60"><Navigation size={14} className="mr-1 inline"/> Get directions</button>
                <button type="button" onClick={() => openContactForm(clinic)} className="rounded-lg border border-emerald-600 bg-white px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"><BookmarkPlus size={14} className="mr-1 inline"/> Save contact</button>
              </div>
            </article>)}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-gray-500">Veterinary-only OpenStreetMap clinic records. Coverage depends on community data, and the clinic service must be online.</p>
        </section>
      </aside>
      <div className="space-y-5">
        <section className="rounded-3xl border border-green-100 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-1"><h2 className="text-xl font-extrabold text-green-950">Interactive clinic map</h2><span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">Inside VetCare Meadow</span></div>
          <ClinicMap origin={origin} clinics={clinics} selectedClinicId={selected} onSelectClinic={chooseClinic} route={routeData?.coordinates} routeStart={routeStart} liveGps={navigationMode === 'live' ? gpsPoint : null} navigationMode={navigationMode}/>
          <p className="mt-3 text-xs leading-relaxed text-gray-500">Map © OpenStreetMap contributors. The blue position marker uses actual device GPS updates. Directions have no live traffic, lane-level guidance, or voice navigation.</p>
        </section>
        {selectedClinic && <section className="rounded-3xl border border-green-100 bg-white p-5 shadow-sm sm:p-6" aria-live="polite">
          <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-extrabold uppercase tracking-wider text-green-700">Selected veterinary clinic</p><h2 className="mt-2 text-xl font-extrabold text-green-950">{selectedClinic.name}</h2><p className="mt-2 text-sm text-gray-600">{selectedClinic.address || 'Full address unavailable'}</p></div><button type="button" aria-label="Close clinic details" onClick={() => chooseClinic(null)} className="rounded-lg p-2 text-gray-500 hover:bg-green-50"><X size={19}/></button></div>
          <div className="mt-4 flex flex-wrap gap-3 text-sm text-gray-700"><span>Phone: <strong>{selectedClinic.phone || 'Not listed'}</strong></span><span>Hours: <strong>{selectedClinic.openingHours || 'Not listed'}</strong></span></div>
          <div className="mt-4 rounded-2xl border border-green-200 bg-green-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-bold text-green-950">Preferred veterinary contact</p>
              {!contactFormOpen && <button type="button" onClick={() => openContactForm(selectedClinic)} className="inline-flex items-center gap-2 rounded-xl border border-green-700 bg-white px-4 py-2 text-sm font-bold text-green-900 hover:bg-green-100"><BookmarkPlus size={16}/> Save to Vet Contacts</button>}
            </div>
            {contactMessage && <p role="status" className="mt-3 rounded-lg bg-white px-3 py-2 text-sm text-green-900">{contactMessage} {user && onGoToContacts && <button type="button" className="ml-2 font-bold underline" onClick={onGoToContacts}>View Vet Contacts</button>}</p>}
            {contactError && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{contactError}</p>}
            {contactFormOpen && <form onSubmit={saveSelectedContact} className="mt-4 space-y-3">
              <p className="text-xs text-green-950">Review and edit the community-listed details before saving. Empty phone numbers are allowed. Save requires login.</p>
              {[['clinic','Clinic name',160,true],['veterinarian','Veterinarian (optional)',120,false],['phone','Phone (optional)',40,false],['address','Address (optional)',300,false]].map(([field,label,max,required]) => <label key={field} className="block text-xs font-bold text-green-950">{label}<input type={field==='phone'?'tel':'text'} required={required} maxLength={max} value={contactForm[field]} onChange={e=>setContactForm(old=>({...old,[field]:e.target.value}))} className="mt-1 block w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-green-700" /></label>)}
              <label className="block text-xs font-bold text-green-950">Notes (optional)<textarea rows={2} maxLength={1500} value={contactForm.notes} onChange={e=>setContactForm(old=>({...old,notes:e.target.value}))} className="mt-1 block w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-green-700"/></label>
              <div className="flex flex-wrap gap-2"><button type="submit" disabled={contactBusy} className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{contactBusy?'Saving…':user?'Confirm and save to Vet Contacts':'Log in to save this clinic'}</button><button type="button" className="rounded-lg border border-green-400 bg-white px-4 py-2 text-sm font-bold text-green-900" onClick={()=>setContactFormOpen(false)}>Cancel</button></div>
            </form>}
          </div>
          <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-4">
            <p className="text-sm font-extrabold text-blue-950">Navigation starts from your GPS location</p>
            <p className="mt-2 text-xs leading-relaxed text-blue-900">Search area: {origin?.label || 'selected area'}. Your starting point will be determined by your device GPS when you tap the button. Location permission and an HTTPS/localhost page are required.</p>
            <button type="button" onClick={() => startNavigation(selectedClinic)} disabled={routeBusy} className="mt-3 flex items-center gap-2 rounded-xl bg-green-800 px-4 py-3 text-sm font-bold text-white hover:bg-green-900 disabled:opacity-60"><Navigation size={18}/>{routeBusy ? 'Getting your GPS and route…' : navigationMode === 'live' ? 'Restart navigation from current GPS' : 'Get directions from my current location'}<ArrowRight size={16}/></button>
            {navigationMode === 'live' && <div className="mt-3 space-y-2 text-xs text-blue-950" role="status">
              <p><strong>Live GPS tracking active.</strong> Position updates when your device sends a GPS fix. {routeUpdating ? 'Recalculating your driving route…' : 'Route auto-refreshes when you travel or deviate from the planned road.'}</p>
              {gpsPoint && <p>Last GPS fix: {gpsUpdatedAt ? new Date(gpsUpdatedAt).toLocaleTimeString() : 'Waiting'} · Accuracy ±{Math.round(gpsPoint.accuracy || 0)} m · {fmtDistance(metersBetween(gpsPoint, { lat: selectedClinic.lat, lon: selectedClinic.lon }))} straight-line to clinic</p>}
              {gpsPoint?.accuracy > 200 && <p className="text-amber-900">Your current GPS accuracy is low. Route recalculation will wait for a better fix.</p>}
              <button type="button" onClick={stopLive} className="rounded-lg border border-blue-700 bg-white px-3 py-2 text-xs font-bold text-blue-950">Stop live navigation</button>
            </div>}
          </div>
          {routeError && <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{routeError}</p>}
          {routeUpdateNotice && <p role="status" className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{routeUpdateNotice}</p>}
          {routeData && <div className="mt-5 border-t border-green-100 pt-5">
            <h3 className="text-lg font-bold text-green-950">Driving route from your GPS location</h3>
            <p className="mt-1 text-sm text-gray-700"><strong>{routeData.distanceKm.toFixed(1)} km</strong> · About <strong>{routeData.durationMin} minutes</strong> (estimate, no live traffic)</p>
            <p className="mt-2 text-xs text-gray-500">Last route start: your actual device GPS position. The blue marker follows your latest GPS fix; route line and directions refresh after significant progress or deviation, subject to provider availability.</p>
          <ol className="mt-4 max-h-[340px] space-y-2 overflow-y-auto" aria-label="Driving steps">{(routeData.steps || []).map((step, index) => <li key={index} className="flex items-start justify-between gap-4 rounded-xl bg-green-50 px-4 py-3 text-sm"><span><strong className="mr-2 text-green-800">{index + 1}.</strong>{directionText(step)}</span><span className="shrink-0 text-xs text-green-800">{fmtDistance(step.distanceM)}</span></li>)}</ol>
          </div>}
        </section>}
      </div>
    </div>
  </main>;
}
