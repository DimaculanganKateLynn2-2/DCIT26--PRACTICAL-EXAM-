'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validate, validDate } = require('../routes/careRoutes');
const pet = '507f1f77bcf86cd799439011';
test('calendar dates reject impossible dates', () => { assert.equal(validDate('2024-02-29'),true); assert.equal(validDate('2023-02-29'),false); assert.equal(validDate('2024-13-10'),false); });
test('treatment dates are owner-entered and ordered', () => { const r={pet,type:'Vaccination',name:'Rabies',administeredDate:'2024-01-01',nextDueDate:'2025-01-01'}; assert.equal(validate('treatments',r).nextDueDate,'2025-01-01'); assert.throws(()=>validate('treatments',{...r,nextDueDate:'2023-01-01'})); });
test('invalid pet, weight, phone and appointment are rejected', () => { assert.throws(()=>validate('weights',{pet:'x',weightKg:5,recordedDate:'2024-01-01'})); assert.throws(()=>validate('weights',{pet,weightKg:-2,recordedDate:'2024-01-01'})); assert.throws(()=>validate('contacts',{clinic:'Vet',phone:'javascript:1'})); assert.throws(()=>validate('appointments',{pet,clinic:'Vet',dateTime:'bad',reason:'Visit',status:'Upcoming'})); });

test('contacts may be saved without a publicly listed phone number', () => { const c = validate('contacts',{clinic:'Example Animal Clinic',phone:'',address:'Metro Manila'}); assert.equal(c.phone,''); assert.equal(c.address,'Metro Manila'); });
