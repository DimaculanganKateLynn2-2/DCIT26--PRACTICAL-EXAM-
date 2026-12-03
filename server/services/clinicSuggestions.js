'use strict';
// Photon supports search-as-you-type. Never use the public Nominatim server for autocomplete.
// This public Photon instance is for small demo usage and may throttle requests.
const PHOTON = (process.env.OSM_AUTOCOMPLETE_URL || 'https://photon.komoot.io/api/').trim();
const cache = new Map();
const TTL = 12 * 60 * 60 * 1000;
const BOX = [116, 4.0, 127.5, 21.3]; // Philippines bounding box, western islands included

function validPoint(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= 4 && lat <= 21.3 && lon >= 116 && lon <= 127.5;
}
function toSuggestion(feature) {
  const [lon, lat] = Array.isArray(feature?.geometry?.coordinates) ? feature.geometry.coordinates.map(Number) : [];
  if (!validPoint(lat, lon)) return null;
  const props = feature?.properties || {};
  const rawParts = [props.name, props.street, props.district, props.city || props.county, props.state, props.country].filter(x => typeof x === 'string' && x.trim());
  const parts = rawParts.map(x => x.trim()).filter((x, idx, all) => all.findIndex(y => y.toLowerCase() === x.toLowerCase()) === idx);
  const label = parts.join(', ').slice(0, 220);
  if (!label) return null;
  return { id: String(props.osm_id || `${lat}:${lon}`).slice(0, 60), label, lat, lon, type: String(props.type || props.osm_value || 'Place').slice(0, 40) };
}
async function suggestClinicPlaces(rawQuery) {
  const query = String(rawQuery || '').trim();
  if (query.length < 3 || query.length > 90) {
    const error = new Error('Type at least 3 characters (maximum 90).'); error.status = 400; throw error;
  }
  const key = query.toLocaleLowerCase('en');
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return { suggestions: hit.items };
  const url = new URL(PHOTON);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '8');
  url.searchParams.set('lang', 'en');
  url.searchParams.set('bbox', BOX.join(','));
  const email = (process.env.OSM_CONTACT_EMAIL || '').trim();
  const agent = email ? `VetCareMeadow/1.0 (${email})` : 'VetCareMeadowAcademicDemo/1.0';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch(url, { headers: { 'User-Agent': agent, 'Accept': 'application/json' }, signal: controller.signal });
    if (!response.ok) throw new Error(`Location suggestions provider status ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data?.features)) throw new Error('Unexpected location suggestions response');
    const seen = new Set();
    const items = data.features.map(toSuggestion).filter(item => {
      if (!item) return false;
      const unique = `${item.lat.toFixed(5)},${item.lon.toFixed(5)}`;
      if (seen.has(unique)) return false;
      seen.add(unique);
      return true;
    }).slice(0, 6);
    cache.set(key, { at: Date.now(), items });
    if (cache.size > 240) cache.delete(cache.keys().next().value);
    return { suggestions: items };
  } catch (cause) {
    const error = new Error('Location suggestions are temporarily unavailable. You can still enter a place and press Search clinics.');
    error.status = 503;
    // Don't log geolocation search queries to protect user privacy.
    console.warn('[VetCare Clinics] Photon autocomplete unavailable:', cause.name || 'Error');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
module.exports = { suggestClinicPlaces, toSuggestion };
