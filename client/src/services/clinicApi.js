import { apiRequest } from './api';

export function findNearbyClinics({ lat, lon, radius = 5 }, signal) {
  const qs = new URLSearchParams({ lat: String(lat), lon: String(lon), radius: String(radius) });
  return apiRequest(`/api/clinics/search?${qs}`, { signal });
}
export function searchClinicPlace(q, signal) {
  return apiRequest(`/api/clinics/geocode?q=${encodeURIComponent(q)}`, { signal });
}

// Driving route displayed on the in-website Leaflet map (no third-party tab).
export function findDrivingRoute({ fromLat, fromLon, toLat, toLon }, signal) {
  const qs = new URLSearchParams({
    fromLat: String(fromLat), fromLon: String(fromLon),
    toLat: String(toLat), toLon: String(toLon),
  });
  return apiRequest(`/api/clinics/route?${qs}`, { signal });
}

// Debounced autocomplete powered by Photon through our own Express server.
export function suggestClinicPlaces(q, signal) {
  return apiRequest(`/api/clinics/suggest?q=${encodeURIComponent(q)}`, { signal });
}
