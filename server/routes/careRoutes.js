'use strict';
const express = require('express');
const mongoose = require('mongoose');
const Pet = require('../models/Pet');
const { Treatment, Appointment, Weight, VetContact } = require('../models/CareRecords');
const router = express.Router();
const objectId = value => typeof value === 'string' && mongoose.isValidObjectId(value);
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
function stringField(body, name, max, required = false) {
  const value = body[name] ?? '';
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw new Error(`Enter a valid ${name}.`);
  return value.trim();
}
function validate(kind, body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid record.');
  const pet = kind !== 'contacts' ? body.pet : undefined;
  if (kind !== 'contacts' && !objectId(pet)) throw new Error('Select a registered pet.');
  if (kind === 'treatments') {
    if (!['Vaccination', 'Deworming'].includes(body.type)) throw new Error('Select a treatment type.');
    if (!validDate(body.administeredDate) || (body.nextDueDate && !validDate(body.nextDueDate))) throw new Error('Enter valid treatment dates.');
    if (body.nextDueCompleted !== undefined && typeof body.nextDueCompleted !== 'boolean') throw new Error('Invalid completion status.');
    if (body.nextDueDate && body.nextDueDate < body.administeredDate) throw new Error('Next due date cannot be before the administered date.');
    return { pet, type: body.type, name: stringField(body, 'name', 120, true), administeredDate: body.administeredDate, nextDueDate: body.nextDueDate || '', nextDueCompleted: body.nextDueCompleted === true, veterinarian: stringField(body, 'veterinarian', 120), notes: stringField(body, 'notes', 1500) };
  }
  if (kind === 'appointments') {
    if (typeof body.dateTime !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(body.dateTime) || Number.isNaN(Date.parse(body.dateTime))) throw new Error('Enter a valid appointment date and time.');
    if (!['Upcoming', 'Completed', 'Cancelled'].includes(body.status)) throw new Error('Select a valid appointment status.');
    return { pet, clinic: stringField(body, 'clinic', 160, true), dateTime: new Date(body.dateTime), reason: stringField(body, 'reason', 300, true), notes: stringField(body, 'notes', 1500), status: body.status };
  }
  if (kind === 'weights') {
    const weightKg = Number(body.weightKg);
    if (body.weightKg === '' || body.weightKg == null || !Number.isFinite(weightKg) || weightKg < 0.01 || weightKg > 200 || !validDate(body.recordedDate)) throw new Error('Enter a valid weight (0.01–200 kg) and date.');
    return { pet, weightKg, recordedDate: body.recordedDate };
  }
  const phone = stringField(body, 'phone', 40);
  if (phone && (!/^[+\d() .-]+$/.test(phone) || !/\d/.test(phone))) throw new Error('Enter a valid phone number.');
  return { clinic: stringField(body, 'clinic', 160, true), veterinarian: stringField(body, 'veterinarian', 120), phone, address: stringField(body, 'address', 300), notes: stringField(body, 'notes', 1500) };
}
const models = { treatments: Treatment, appointments: Appointment, weights: Weight, contacts: VetContact };
for (const [kind, Model] of Object.entries(models)) {
  router.get(`/${kind}`, async (req, res, next) => {
    try {
      const query = { owner: req.user._id };
      if (req.query.pet && kind !== 'contacts') {
        if (!objectId(req.query.pet)) return res.status(400).json({ message: 'Invalid pet ID.' });
        query.pet = req.query.pet;
      }
      const sort = kind === 'weights' ? { recordedDate: -1, createdAt: -1, _id: -1 } : kind === 'appointments' ? { dateTime: 1, _id: 1 } : { createdAt: -1, _id: -1 };
      let find = Model.find(query).sort(sort);
      if (kind !== 'contacts') find = find.populate('pet', 'name species');
      return res.json(await find);
    } catch (err) { next(err); }
  });
  async function save(req, res, next) {
    try {
      let data;
      try { data = validate(kind, req.body); } catch (error) { return res.status(400).json({ message: error.message }); }
      if (data.pet && !(await Pet.exists({ _id: data.pet, owner: req.user._id }))) return res.status(404).json({ message: 'Pet not found in your account.' });
      let record;
      if (req.params.id) {
        if (!objectId(req.params.id)) return res.status(400).json({ message: 'Invalid record ID.' });
        record = await Model.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, data, { returnDocument: 'after', runValidators: true });
        if (!record) return res.status(404).json({ message: 'Record not found.' });
      } else record = await Model.create({ ...data, owner: req.user._id });
      if (kind !== 'contacts') await record.populate('pet', 'name species');
      return res.status(req.params.id ? 200 : 201).json(record);
    } catch (error) { next(error); }
  }
  router.post(`/${kind}`, save);
  router.put(`/${kind}/:id`, save);
  router.delete(`/${kind}/:id`, async (req, res, next) => {
    try {
      if (!objectId(req.params.id)) return res.status(400).json({ message: 'Invalid record ID.' });
      const record = await Model.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
      return record ? res.json({ message: 'Record deleted.' }) : res.status(404).json({ message: 'Record not found.' });
    } catch (error) { next(error); }
  });
}
module.exports = router;
module.exports.validate = validate;
module.exports.validDate = validDate;
