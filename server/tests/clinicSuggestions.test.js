'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { toSuggestion, suggestClinicPlaces } = require('../services/clinicSuggestions');

test('only Philippine coordinates become suggestions', () => {
  const inPh = toSuggestion({ geometry: { coordinates: [120.9822, 14.6042] }, properties: { name: 'Manila', state: 'Metro Manila', country: 'Philippines', type: 'city' } });
  assert.equal(inPh.label, 'Manila, Metro Manila, Philippines');
  assert.equal(inPh.type, 'city');
  assert.equal(toSuggestion({ geometry: { coordinates: [-74.0, 40.7] }, properties: { name: 'New York' } }), null);
  assert.equal(toSuggestion({ geometry: { coordinates: ['bad', 14.6] }, properties: { name: 'Bad location' } }), null);
});
test('suggestions validate input before contacting provider', async () => {
  await assert.rejects(suggestClinicPlaces('ab'), { status: 400 });
  await assert.rejects(suggestClinicPlaces('x'.repeat(91)), { status: 400 });
});
test('suggestions keep valid deduplicated places and cache repeat queries', async () => {
  const previous = global.fetch;
  let requests = 0;
  global.fetch = async () => { requests++; return { ok: true, json: async () => ({ features: [
    { geometry: { coordinates: [120.9822, 14.6042] }, properties: { name: 'Manila', state: 'Metro Manila', country: 'Philippines' } },
    { geometry: { coordinates: [120.9822, 14.6042] }, properties: { name: 'Duplicate Manila' } },
    { geometry: { coordinates: [120.99, 14.6] }, properties: { name: 'Manila City Hall', country: 'Philippines' } },
    { geometry: { coordinates: [-74.0, 40.7] }, properties: { name: 'New York' } },
  ] }) }; };
  try {
    const first = await suggestClinicPlaces('Manila');
    assert.equal(first.suggestions.length, 2);
    assert.match(first.suggestions[0].label, /Manila/);
    assert.equal((await suggestClinicPlaces('manila')).suggestions.length, 2);
    assert.equal(requests, 1);
  } finally { global.fetch = previous; }
});
test('provider failure becomes clear service error rather than fake locations', async () => {
  const previous = global.fetch;
  global.fetch = async () => ({ ok: false, status: 503 });
  try { await assert.rejects(suggestClinicPlaces('Trece Martires'), { status: 503 }); }
  finally { global.fetch = previous; }
});
