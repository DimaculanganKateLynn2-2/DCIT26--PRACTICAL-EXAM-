import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const NO_ROUTE = [];
const clinicSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3v12a6 6 0 0 0 12 0V3"/><path d="M3 4h6M15 4h6"/><circle cx="18" cy="17" r="2"/></svg>';
const locationSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/></svg>';
function validPoint(lat, lon) { return Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180; }
function pin(clinic, selected = false) {
  const bg = clinic ? (selected ? '#064e3b' : '#0d7848') : '#ffffff';
  const fg = clinic ? '#ffffff' : '#0d7848';
  return L.divIcon({ className: 'vetcare-clinic-marker', html: `<span style="display:grid;place-items:center;width:38px;height:38px;background:${bg};color:${fg};border:2px solid ${clinic ? '#ffffff' : '#0d7848'};border-radius:50%;box-shadow:0 2px 10px #0004">${clinic ? clinicSvg : locationSvg}</span>`, iconSize: [38, 38], iconAnchor: [19, 36] });
}
function movingPin() {
  return L.divIcon({ className: 'vetcare-gps-marker', html: '<span style="display:grid;place-items:center;width:28px;height:28px;background:#dbeafe;border:3px solid #1d4ed8;border-radius:50%;box-shadow:0 3px 10px #0005"><span style="width:12px;height:12px;background:#2563eb;border:2px solid white;border-radius:50%"></span></span>', iconSize: [28, 28], iconAnchor: [14, 14] });
}
function haversine(a, b) {
  const x = Math.PI / 180;
  const dLat = (b[0] - a[0]) * x, dLon = (b[1] - a[1]) * x;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * x) * Math.cos(b[0] * x) * Math.sin(dLon / 2) ** 2;
  return 12742000 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
export default function ClinicMap({ origin, clinics = [], selectedClinicId = null, onSelectClinic, route = NO_ROUTE, routeStart = null, liveGps = null, navigationMode = 'off' }) {
  const containerRef = useRef(null), mapRef = useRef(null), layerRef = useRef(null);
  const movingMarkerRef = useRef(null), accuracyCircleRef = useRef(null), callbackRef = useRef(onSelectClinic), lastPanRef = useRef(0);
  const geometry = useMemo(() => (Array.isArray(route) ? route : []).filter(pair => Array.isArray(pair) && pair.length >= 2 && validPoint(Number(pair[1]), Number(pair[0]))).map(pair => [Number(pair[1]), Number(pair[0])]), [route]);
  useEffect(() => { callbackRef.current = onSelectClinic; }, [onSelectClinic]);
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView([12.8797, 121.7740], 5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' }).addTo(map);
    const layer = L.layerGroup().addTo(map);
    mapRef.current = map; layerRef.current = layer;
    return () => { layer.clearLayers(); map.remove(); mapRef.current = null; layerRef.current = null; movingMarkerRef.current = null; accuracyCircleRef.current = null; };
  }, []);
  useEffect(() => {
    const map = mapRef.current, layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers(); movingMarkerRef.current = null; accuracyCircleRef.current = null;
    const points = [];
    if (origin && validPoint(origin.lat, origin.lon)) {
      L.marker([origin.lat, origin.lon], { icon: pin(false) }).bindTooltip('Clinic search center').addTo(layer);
      points.push([origin.lat, origin.lon]);
    }
    for (const clinic of clinics) {
      if (!validPoint(clinic.lat, clinic.lon)) continue;
      const marker = L.marker([clinic.lat, clinic.lon], { icon: pin(true, clinic.id === selectedClinicId) }).addTo(layer);
      // Build popup text via textContent: clinic names from community data are untrusted.
      const popup = document.createElement('div'), name = document.createElement('strong'), detail = document.createElement('p');
      name.textContent = clinic.name || 'Veterinary facility';
      detail.textContent = Number.isFinite(clinic.distanceKm) ? `${clinic.distanceKm} km straight-line from search center` : 'Veterinary facility';
      popup.append(name, detail); marker.bindPopup(popup);
      marker.on('click', () => callbackRef.current?.(clinic.id));
      if (clinic.id === selectedClinicId) marker.openPopup();
      points.push([clinic.lat, clinic.lon]);
    }
    if (routeStart && validPoint(routeStart.lat, routeStart.lon) && (!origin || haversine([routeStart.lat, routeStart.lon], [origin.lat, origin.lon]) > 80)) {
      L.circleMarker([routeStart.lat, routeStart.lon], { radius: 11, color: '#1d4ed8', weight: 3, fillColor: '#93c5fd', fillOpacity: 0.8 }).bindTooltip('Driving route start').addTo(layer);
    }
    if (geometry.length > 1) {
      L.polyline(geometry, { color: '#176e51', weight: 6, opacity: 0.9, lineJoin: 'round' }).addTo(layer);
      map.fitBounds(L.latLngBounds(geometry), { padding: [35, 35], maxZoom: 16 });
      return;
    }
    if (selectedClinicId) {
      const chosen = clinics.find(c => c.id === selectedClinicId);
      if (chosen && validPoint(chosen.lat, chosen.lon)) { map.panTo([chosen.lat, chosen.lon]); return; }
    }
    if (points.length > 1) map.fitBounds(points, { padding: [35, 35], maxZoom: 14 });
    else if (points.length === 1) map.setView(points[0], 12);
  }, [origin, clinics, selectedClinicId, geometry, routeStart]);
  useEffect(() => {
    const map = mapRef.current, layer = layerRef.current;
    if (!map || !layer) return;
    const position = navigationMode === 'live' && liveGps && validPoint(liveGps.lat, liveGps.lon) ? [liveGps.lat, liveGps.lon] : null;
    if (!position) {
      if (movingMarkerRef.current) { layer.removeLayer(movingMarkerRef.current); movingMarkerRef.current = null; }
      if (accuracyCircleRef.current) { layer.removeLayer(accuracyCircleRef.current); accuracyCircleRef.current = null; }
      return;
    }
    if (!movingMarkerRef.current) movingMarkerRef.current = L.marker(position, { icon: movingPin(), zIndexOffset: 2000 }).bindTooltip('Actual device GPS position').addTo(layer);
    else movingMarkerRef.current.setLatLng(position);
    const accuracy = Number(liveGps.accuracy);
    if (Number.isFinite(accuracy) && accuracy > 0 && accuracy <= 2000) {
      if (!accuracyCircleRef.current) accuracyCircleRef.current = L.circle(position, { radius: accuracy, color: '#60a5fa', fillColor: '#93c5fd', fillOpacity: 0.08, weight: 1 }).addTo(layer);
      else accuracyCircleRef.current.setLatLng(position).setRadius(accuracy);
    }
    const now = Date.now();
    if (now - lastPanRef.current > 900) { map.panTo(position, { animate: true, duration: 0.5 }); lastPanRef.current = now; }
  }, [navigationMode, liveGps, geometry]);
  return <div ref={containerRef} className="h-[460px] w-full overflow-hidden rounded-2xl border border-green-100 sm:h-[520px]" role="region" aria-label="Map with veterinary clinics and actual live device GPS navigation"/>;
}
