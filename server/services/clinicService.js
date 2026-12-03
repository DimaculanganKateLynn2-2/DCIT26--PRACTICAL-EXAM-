'use strict';

/**
 * Non-commercial, small academic demo adapter for OpenStreetMap-based providers.
 * No automatic polling. Only fetch after explicit user actions; provider services
 * are independent, best-effort resources, NOT guaranteed live clinic directories.
 */
// Provider endpoints are configurable so shared services can be changed without code edits.
const NOMINATIM = process.env.OSM_NOMINATIM_URL || 'https://nominatim.openstreetmap.org/search';
// Prefer a community-operated mirror; keep the classic endpoint as a fallback.
// An explicit OSM_OVERPASS_URL in server/.env still takes priority.
const OVERPASS = process.env.OSM_OVERPASS_URL || 'https://overpass.private.coffee/api/interpreter';
// Two independent, free providers with Philippines coverage. The official
// main overpass-api.de server discourages websites and is not a fallback.
const OVERPASS_FALLBACKS = [
  'https://ovp.dresel.systems/api-as/interpreter',
  'https://maps.vk.com/osm/tools/overpass/api/interpreter',
];
const overpassCooldowns = new Map();
const OSRM = process.env.OSM_ROUTING_URL || 'https://routing.openstreetmap.de/routed-car/route/v1/driving';
const routeCache = new Map();
const geocodeCache = new Map();
const clinicCache = new Map();
let lastNominatimAt = 0;
let lastOverpassAt = 0;

function validCoordinates(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}
function distanceKm(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*r)*Math.cos(lat2*r)*Math.sin(dLon/2)**2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)) * 10) / 10;
}
function providerAgent() {
  const email = (process.env.OSM_CONTACT_EMAIL || '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const error = new Error('Map search setup incomplete. Add an OSM_CONTACT_EMAIL project contact in server/.env. See Phase 4 guide.');
    error.status = 503;
    throw error;
  }
  return `VetCareMeadowAcademicDemo/1.0 (${email})`;
}
function overpassQuery(lat, lon, radius) {
  return `[out:json][timeout:20];(nwr["amenity"="veterinary"](around:${radius},${lat},${lon});nwr["healthcare"="veterinary"](around:${radius},${lat},${lon}););out center 100;`;
}
function addressFromTags(tags) {
  const parts = [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'], tags['addr:city'] || tags['addr:town'] || tags['addr:village'], tags['addr:province']].filter(Boolean);
  return tags['addr:full'] || (parts.length ? parts.join(', ') : null);
}
function clinicFromElement(el, originLat, originLon) {
  if (!el || !['node','way','relation'].includes(el.type) || !Number.isSafeInteger(el.id) || el.id < 1) return null;
  const lat = Number(el.lat ?? el.center?.lat);
  const lon = Number(el.lon ?? el.center?.lon);
  if (!validCoordinates(lat,lon)) return null;
  const tags = el.tags || {};
  const label = typeof tags.name === 'string' && tags.name.trim() ? tags.name.trim().slice(0, 140) : 'Unnamed veterinary facility';
  const phone = tags['contact:phone'] || tags.phone || null;
  return {
    id: `${el.type}-${el.id}`, name: label, lat, lon,
    distanceKm: distanceKm(originLat, originLon, lat, lon),
    address: addressFromTags(tags),
    phone: typeof phone === 'string' ? phone.slice(0, 80) : null,
    openingHours: typeof tags.opening_hours === 'string' ? tags.opening_hours.slice(0, 140) : null,
    osmUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
  };
}
function copyCached(cache, key, ms) {
  const existing = cache.get(key);
  if (existing && existing.at + ms > Date.now()) return existing.value;
  cache.delete(key);
  return null;
}
async function requestJson(url, opts, errorLabel, timeoutMs = 25000) {
  let response;
  try { response = await fetch(url, { ...opts, signal: AbortSignal.timeout(timeoutMs) }); }
  catch (_) { const error = new Error(`${errorLabel} is not responding. Please try again later.`); error.status = 503; throw error; }
  if (!response.ok) {
    const error = new Error(`${errorLabel} is temporarily unavailable (HTTP ${response.status}). Try again later.`);
    error.status = [429, 502, 503, 504].includes(response.status) ? 503 : 502;
    throw error;
  }
  try { return await response.json(); }
  catch (_) { const error = new Error(`${errorLabel} returned unreadable map data.`); error.status = 502; throw error; }
}
// Some Overpass servers occasionally return HTML errors with HTTP 200, JSON
// with a top-level remark, or a gateway error. Never interpret these as an
// empty clinic directory; switch sequentially to another independent server.
async function requestOverpassClinics(body, agent) {
  const endpoints = [...new Set([OVERPASS, ...OVERPASS_FALLBACKS])];
  let attempted = 0;
  for (const endpoint of endpoints) {
    // Avoid hitting a struggling community instance repeatedly.
    if ((overpassCooldowns.get(endpoint) || 0) > Date.now()) continue;
    attempted++;
    try {
      const response = await requestJson(endpoint, {
        method: 'POST',
        headers: {
          'User-Agent': agent,
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
        },
        body,
      }, 'Clinic directory', 22000);
      if (!Array.isArray(response?.elements) || (typeof response?.remark === 'string' && response.remark.trim())) {
        const error = new Error('Clinic directory returned incomplete or invalid results.');
        error.status = 503;
        throw error;
      }
      overpassCooldowns.delete(endpoint);
      return response;
    } catch (error) {
      if (![429, 502, 503].includes(error.status)) throw error;
      overpassCooldowns.set(endpoint, Date.now() + 60000);
      let hostname = 'configured clinic provider';
      try { hostname = new URL(endpoint).hostname; } catch (_) { /* avoid logging private configuration */ }
      console.warn(`[VetCare Clinics] ${hostname} (status ${error.status || 'network'}): ${error.message}`);
    }
  }
  const error = new Error(attempted
    ? 'Clinic providers could not respond. Check backend logs or retry after a minute.'
    : 'Clinic providers are cooling down after failed requests. Retry after a minute.');
  error.status = 503;
  throw error;
}

async function geocodePlace(query) {
  const q = String(query || '').trim();
  if (q.length < 3 || q.length > 100) { const error = new Error('Enter a place name with 3–100 characters.'); error.status = 400; throw error; }
  const agent = providerAgent();
  const key = q.toLowerCase();
  const cached = copyCached(geocodeCache,key,86400000);
  if (cached) return cached;
  if (Date.now() - lastNominatimAt < 1200) { const error = new Error('Please allow a moment between place searches.'); error.status = 429; throw error; }
  lastNominatimAt = Date.now();
  const url = `${NOMINATIM}?q=${encodeURIComponent(q)}&format=jsonv2&limit=1&addressdetails=0&countrycodes=ph`;
  const result = await requestJson(url, { headers: { 'User-Agent': agent, 'Accept': 'application/json' } }, 'Place search');
  if (!Array.isArray(result) || !result[0]) { const error = new Error('No matching place was found. Try a city and province, e.g. General Trias, Cavite.'); error.status = 404; throw error; }
  const item = result[0];
  const lat = Number(item.lat), lon = Number(item.lon);
  if (!validCoordinates(lat,lon)) { const error = new Error('The place service returned invalid coordinates.'); error.status = 502; throw error; }
  const place = { lat, lon, label: String(item.display_name || q).slice(0, 220) };
  geocodeCache.set(key, { at: Date.now(), value: place });
  if (geocodeCache.size > 200) geocodeCache.delete(geocodeCache.keys().next().value);
  return place;
}
async function findClinics(lat, lon, radiusKm = 5) {
  if (!validCoordinates(lat,lon) || ![3,5,10].includes(radiusKm)) { const error = new Error('Invalid search coordinates or search radius.'); error.status = 400; throw error; }
  const agent = providerAgent();
  // Round coordinates for the cache to reduce repeated public service requests.
  const key = `${lat.toFixed(3)},${lon.toFixed(3)}:${radiusKm}`;
  const cached = copyCached(clinicCache,key,600000);
  if (cached) return cached;
  if (Date.now() - lastOverpassAt < 5000) { const error = new Error('Please wait five seconds between new clinic searches.'); error.status = 429; throw error; }
  lastOverpassAt = Date.now();
  const body = new URLSearchParams({ data: overpassQuery(Number(lat.toFixed(5)), Number(lon.toFixed(5)), radiusKm * 1000) });
  const response = await requestOverpassClinics(body, agent);
  const unique = new Map();
  for (const el of response.elements) {
    // Defense in depth: never show unrelated businesses returned by a provider.
    if (el?.tags?.amenity !== 'veterinary' && el?.tags?.healthcare !== 'veterinary') continue;
    const clinic = clinicFromElement(el,lat,lon);
    if (clinic && clinic.distanceKm <= radiusKm + 0.2) unique.set(clinic.id,clinic);
  }
  const clinics = [...unique.values()].sort((a,b) => a.distanceKm - b.distanceKm).slice(0,50);
  const result = { clinics, searchedAt: new Date().toISOString(), source: 'OpenStreetMap contributors via Overpass API' };
  clinicCache.set(key,{ at: Date.now(), value: result });
  if (clinicCache.size > 150) clinicCache.delete(clinicCache.keys().next().value);
  return result;
}
/** Driving directions within VetCare Meadow, based on OSM/OSRM road-network data.
 * Both the path and the textual directions are displayed locally in the embedded map.
 * The public OSRM endpoint is a best-effort community service, not a live navigation feed.
 */
async function routeToClinic(fromLat, fromLon, toLat, toLon) {
  if (!validCoordinates(fromLat,fromLon) || !validCoordinates(toLat,toLon)) {
    const error = new Error('Invalid route coordinates.'); error.status = 400; throw error;
  }
  if (distanceKm(fromLat,fromLon,toLat,toLon) > 100) {
    const error = new Error('Choose a clinic within 100 km of your starting point.'); error.status = 400; throw error;
  }
  const agent = providerAgent();
  const key = [fromLat,fromLon,toLat,toLon].map(x=>x.toFixed(4)).join(':');
  const cached = copyCached(routeCache,key,7200000);
  if (cached) return cached;
  const endpoint = OSRM.replace(/\/$/, '');
  const points = `${fromLon},${fromLat};${toLon},${toLat}`;
  const url = `${endpoint}/${points}?overview=full&geometries=geojson&steps=true`;
  const result = await requestJson(url,{ headers: { 'User-Agent':agent, 'Accept':'application/json' } },'Driving directions');
  const first = result?.routes?.[0];
  if (result?.code !== 'Ok' || !first?.geometry || !Array.isArray(first.geometry.coordinates) || !first.geometry.coordinates.length) {
    const error = new Error('No driving route was found for those locations. Try a different starting point.'); error.status = 404; throw error;
  }
  // OSRM uses GeoJSON [longitude, latitude]. Validate the data before sending to the UI.
  const coordinates = first.geometry.coordinates.filter(pair =>
    Array.isArray(pair) && pair.length >= 2 && validCoordinates(Number(pair[1]),Number(pair[0]))
  ).map(pair => [Number(pair[0]),Number(pair[1])]);
  if (coordinates.length < 2 || !Number.isFinite(first.distance) || !Number.isFinite(first.duration)) {
    const error = new Error('Driving directions returned invalid data.'); error.status = 502; throw error;
  }
  const steps = (first.legs || []).flatMap(leg => leg.steps || []).slice(0,80).map(step => ({
    type: String(step.maneuver?.type || 'continue').slice(0,35),
    modifier: step.maneuver?.modifier ? String(step.maneuver.modifier).slice(0,35) : null,
    road: step.name ? String(step.name).slice(0,140) : null,
    distanceM: Math.max(0, Math.round(Number(step.distance) || 0)),
  }));
  const route = {
    coordinates,
    distanceKm: Math.round(first.distance / 100) / 10,
    durationMin: Math.max(1, Math.round(first.duration / 60)),
    steps,
  };
  routeCache.set(key,{at:Date.now(),value:route});
  if (routeCache.size > 100) routeCache.delete(routeCache.keys().next().value);
  return route;
}
module.exports = { validCoordinates, distanceKm, clinicFromElement, overpassQuery, geocodePlace, findClinics, routeToClinic };
