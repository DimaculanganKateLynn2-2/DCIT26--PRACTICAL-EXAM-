/** Pure math for GPS-aware navigation; never produces fake movement. */
export const validCoords = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
export function metersBetween(a, b) {
  if (!a || !b || !validCoords(a.lat, a.lon) || !validCoords(b.lat, b.lon)) return Infinity;
  const r = Math.PI / 180;
  const x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 12742000 * Math.atan2(Math.sqrt(x), Math.sqrt(Math.max(0, 1 - x)));
}
/** Distance to the nearest point on a GeoJSON line of [lon,lat] pairs. */
export function distanceFromRouteMeters(point, route) {
  if (!point || !validCoords(point.lat, point.lon) || !Array.isArray(route) || route.length < 2) return Infinity;
  const kLat = 111195;
  const kLon = kLat * Math.cos(point.lat * Math.PI / 180);
  let closestSq = Infinity;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i];
    if (!Array.isArray(a) || !Array.isArray(b) || !validCoords(a[1], a[0]) || !validCoords(b[1], b[0])) continue;
    const ax = (a[0] - point.lon) * kLon, ay = (a[1] - point.lat) * kLat;
    const bx = (b[0] - point.lon) * kLon, by = (b[1] - point.lat) * kLat;
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, (-(ax * dx + ay * dy)) / (dx * dx + dy * dy || 1)));
    const x = ax + t * dx, y = ay + t * dy;
    closestSq = Math.min(closestSq, x * x + y * y);
  }
  return Math.sqrt(closestSq);
}
/**
 * Route request gating: GPS position can update many times per minute, but public
 * route services must not be queried on every fix.
 * - After 30s, reroute if a credible GPS fix is off-route and has moved >= 50m.
 * - After 60s, refresh after >= 500m progress even if still on the road.
 * - Don't reroute on poor fixes (>200m accuracy), so jitter isn't treated as travel.
 */
export function shouldRefreshRoute({ point, route, anchor, lastAt = 0, now = Date.now() }) {
  if (!point || !anchor || !route || !Number.isFinite(lastAt)) return { shouldRefresh: false, reason: 'invalid' };
  const accuracy = Number(point.accuracy);
  if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 200) return { shouldRefresh: false, reason: 'accuracy' };
  const moved = metersBetween(anchor, point);
  const away = distanceFromRouteMeters(point, route);
  const elapsed = Math.max(0, now - lastAt);
  const offRoute = away > Math.max(90, accuracy * 2.5);
  if (offRoute && moved >= 50 && elapsed >= 30000) return { shouldRefresh: true, reason: 'off_route' };
  if (moved >= 500 && elapsed >= 60000) return { shouldRefresh: true, reason: 'progress' };
  return { shouldRefresh: false, reason: elapsed < 30000 ? 'cooldown' : 'not_needed' };
}
