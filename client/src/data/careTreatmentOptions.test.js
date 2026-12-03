import test from 'node:test';
import assert from 'node:assert/strict';
import { treatmentOptions, treatmentChoice } from './careTreatmentOptions.js';
test('dog and cat vaccine lists do not cross species', () => {
  const dog = treatmentOptions('Vaccination', 'Dog');
  const cat = treatmentOptions('Vaccination', 'Cat');
  assert.ok(dog.some(n => n.includes('DHPP')));
  assert.ok(!cat.some(n => n.includes('DHPP')));
  assert.ok(cat.some(n => n.includes('FVRCP')));
  assert.ok(!dog.some(n => n.includes('FVRCP')));
});
test('deworming suggestions stay separate from vaccines', () => {
  const items = treatmentOptions('Deworming', 'Cat');
  assert.ok(items.includes('Praziquantel'));
  assert.ok(!items.some(n => n.includes('FVRCP')));
});
test('existing custom or brand treatments remain Other when editing', () => {
  assert.equal(treatmentChoice('Specific vet product', treatmentOptions('Vaccination', 'Dog')), '__other__');
  assert.equal(treatmentChoice('', treatmentOptions('Vaccination', 'Dog')), '');
  assert.equal(treatmentChoice('Rabies vaccine (dog)', treatmentOptions('Vaccination', 'Dog')), 'Rabies vaccine (dog)');
});
