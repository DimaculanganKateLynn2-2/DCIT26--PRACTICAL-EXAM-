'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { routeToClinic } = require('../services/clinicService');

// Public routing calls are mocked; tests do not require an API key or internet.
test('rejects invalid routing coordinates and distant route requests', async () => {
  await assert.rejects(routeToClinic(NaN,120.9,14.2,121), /Invalid route coordinates/);
  await assert.rejects(routeToClinic(14.1,121,18,121), /within 100 km/);
});

test('converts driving geometry and directions for display inside the site', async () => {
  const oldFetch = global.fetch;
  const oldContact = process.env.OSM_CONTACT_EMAIL;
  process.env.OSM_CONTACT_EMAIL = 'academic-example@example.org';
  let calls = 0;
  global.fetch = async (url) => {
    calls++;
    assert.match(url, /route\/v1\/driving/);
    return { ok: true, json: async () => ({ code: 'Ok', routes: [{
      distance: 1500, duration: 290,
      geometry: { coordinates: [[120.99,14.25],[121.01,14.26]] },
      legs: [{ steps: [{ distance: 250, name: 'Main Road', maneuver: { type: 'turn', modifier: 'right' } }] }],
    }] }) };
  };
  try {
    const route = await routeToClinic(14.25,120.99,14.26,121.01);
    assert.deepEqual(route.coordinates, [[120.99,14.25],[121.01,14.26]]);
    assert.equal(route.distanceKm, 1.5);
    assert.equal(route.durationMin, 5);
    assert.deepEqual(route.steps[0], { type:'turn', modifier:'right', road:'Main Road', distanceM:250 });
    const cached = await routeToClinic(14.25,120.99,14.26,121.01);
    assert.equal(calls,1);
    assert.equal(cached,route);
  } finally {
    global.fetch = oldFetch;
    if (oldContact === undefined) delete process.env.OSM_CONTACT_EMAIL;
    else process.env.OSM_CONTACT_EMAIL = oldContact;
  }
});
