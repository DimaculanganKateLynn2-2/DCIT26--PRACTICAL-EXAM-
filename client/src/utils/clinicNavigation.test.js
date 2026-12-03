import test from 'node:test';
import assert from 'node:assert/strict';
import { metersBetween, distanceFromRouteMeters, shouldRefreshRoute } from './clinicNavigation.js';
const anchor = { lat: 14.60, lon: 120.98, accuracy: 12 };
const route = [[120.98,14.60],[120.99,14.60],[121.00,14.60],[121.01,14.60]];
test('moving along route near start keeps no refresh', () => {
  const result = shouldRefreshRoute({ point: { lat:14.60, lon:120.981, accuracy:12 }, route, anchor, lastAt:0, now:120000 });
  assert.equal(result.shouldRefresh,false);
});
test('move 500 meters triggers route refresh after a minute', () => {
  const result = shouldRefreshRoute({ point: { lat:14.60, lon:120.986, accuracy:12 }, route, anchor, lastAt:0, now:61000 });
  assert.equal(result.shouldRefresh,true); assert.equal(result.reason,'progress');
});
test('off-route triggers after cooldown and movement', () => {
  const result = shouldRefreshRoute({ point: { lat:14.602, lon:120.982, accuracy:15 }, route, anchor, lastAt:0, now:31000 });
  assert.equal(result.shouldRefresh,true); assert.equal(result.reason,'off_route');
});
test('GPS jitter does not trigger reroutes', () => {
  const result = shouldRefreshRoute({ point: { lat:14.602, lon:120.982, accuracy:500 }, route, anchor, lastAt:0, now:31000 });
  assert.equal(result.shouldRefresh,false); assert.equal(result.reason,'accuracy');
});
test('route service cooldown is respected', () => {
  const result = shouldRefreshRoute({ point: { lat:14.602, lon:120.982, accuracy:10 }, route, anchor, lastAt:0, now:5000 });
  assert.equal(result.shouldRefresh,false);
});
test('distance to route uses actual lines, not just start point', () => {
  assert.ok(distanceFromRouteMeters({ lat: 14.6, lon: 120.995 }, route) < 2);
  assert.ok(distanceFromRouteMeters({ lat: 14.602, lon: 120.995 }, route) > 200);
  assert.ok(metersBetween(anchor, { lat: 14.6, lon:120.99 }) > 1000);
});
