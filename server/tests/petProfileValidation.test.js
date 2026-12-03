'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validatePet, validateJournal } = require('../routes/petRoutes');
const pet = { name: 'Max', species: 'Dog', age: 2, sex: 'Male' };

test('legacy pet registration remains valid', () => {
  const result = validatePet(pet);
  assert.ok(result.data);
  assert.equal(result.data.name, 'Max');
  assert.equal(result.data.photoDataUrl, '');
});
test('additional profile notes remain optional and bounded', () => {
  assert.equal(validatePet({ ...pet, allergies: 'Chicken', existingConditions: 'None' }).data.allergies, 'Chicken');
  assert.match(validatePet({ ...pet, notes: 'a'.repeat(1001) }).error, /long/);
});
test('date of birth rejects impossible and future dates', () => {
  assert.match(validatePet({ ...pet, dateOfBirth: '2026-02-30' }).error, /date/);
  assert.match(validatePet({ ...pet, dateOfBirth: '2999-01-01' }).error, /date/);
});
test('photo input prevents external URLs and SVG data', () => {
  assert.match(validatePet({ ...pet, photoDataUrl: 'https://example.com/cat.svg' }).error, /photo/);
  assert.match(validatePet({ ...pet, photoDataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }).error, /photo/);
});
test('manual health journal validates category and dates', () => {
  const valid = { kind: 'Veterinary Consultation', title: 'Follow-up', date: '2026-12-03', notes: 'Discussed owner observations' };
  assert.ok(validateJournal(valid).data);
  assert.match(validateJournal({ ...valid, kind: 'Other' }).error, /category/);
  assert.match(validateJournal({ ...valid, date: '2026-02-30' }).error, /date/);
});
