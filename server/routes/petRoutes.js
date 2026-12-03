'use strict';
const express = require('express');
const mongoose = require('mongoose');
const Pet = require('../models/Pet');
const HealthRecord = require('../models/HealthRecord');
const AssessmentDraft = require('../models/AssessmentDraft');
const PetJournal = require('../models/PetJournal');
const { Treatment, Appointment, Weight } = require('../models/CareRecords');
const router = express.Router();

const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const cleanText = (body, key, max) => typeof body[key] === 'string' ? body[key].trim().slice(0, max + 1) : '';
function validatePet(body = {}) {
  const name = cleanText(body, 'name', 50);
  const breed = cleanText(body, 'breed', 60);
  const age = Number(body.age);
  const sex = body.sex ?? 'Unknown';
  if (!name || name.length > 50) return { error: 'Enter a valid pet name.' };
  if (!['Dog', 'Cat'].includes(body.species)) return { error: 'Select Dog or Cat.' };
  if (breed.length > 60) return { error: 'Breed is too long.' };
  if (body.age === '' || body.age == null || !Number.isFinite(age) || age < 0 || age > 35) return { error: 'Enter an age from 0 to 35 years.' };
  if (!['Male', 'Female', 'Unknown'].includes(sex)) return { error: 'Invalid pet sex.' };
  const dateOfBirth = body.dateOfBirth || '';
  if (dateOfBirth && (!validDate(dateOfBirth) || dateOfBirth > new Date().toISOString().slice(0, 10))) return { error: 'Enter a valid date of birth.' };
  const photoDataUrl = body.photoDataUrl || '';
  if (typeof photoDataUrl !== 'string' || (photoDataUrl && (!/^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(photoDataUrl) || photoDataUrl.length > 90000))) {
    return { error: 'Invalid or oversized pet photo. Choose a smaller JPEG, PNG, or WEBP.' };
  }
  const extras = {};
  for (const [field, max] of Object.entries({ allergies: 500, existingConditions: 500, currentMedications: 500, notes: 1000 })) {
    if (body[field] != null && typeof body[field] !== 'string') return { error: `Invalid ${field}.` };
    extras[field] = cleanText(body, field, max);
    if (extras[field].length > max) return { error: `${field} is too long.` };
  }
  return { data: { name, species: body.species, breed, age, sex, dateOfBirth, photoDataUrl, ...extras } };
}

function validateJournal(body = {}) {
  const kind = body.kind;
  if (!['Illness or Concern', 'Veterinary Consultation', 'Medication', 'Other Care Note'].includes(kind)) return { error: 'Choose a valid record category.' };
  const title = cleanText(body, 'title', 120);
  const notes = cleanText(body, 'notes', 1500);
  if (!title || title.length > 120 || notes.length > 1500) return { error: 'Enter a valid title and notes.' };
  if (!validDate(body.date) || body.date > new Date().toISOString().slice(0, 10)) return { error: 'Enter a valid record date.' };
  return { data: { kind, title, notes, date: body.date } };
}
const idValid = id => mongoose.isValidObjectId(id);
async function petForOwner(req) { return Pet.findOne({ _id: req.params.id, owner: req.user._id }); }

router.get('/', async (req, res, next) => {
  try { return res.json(await Pet.find({ owner: req.user._id }).sort({ createdAt: -1 })); } catch (err) { next(err); }
});
router.post('/', async (req, res, next) => {
  try {
    const checked = validatePet(req.body);
    if (checked.error) return res.status(400).json({ message: checked.error });
    return res.status(201).json(await Pet.create({ ...checked.data, owner: req.user._id }));
  } catch (err) { next(err); }
});
router.put('/:id', async (req, res, next) => {
  try {
    if (!idValid(req.params.id)) return res.status(400).json({ message: 'Invalid pet ID.' });
    const checked = validatePet(req.body);
    if (checked.error) return res.status(400).json({ message: checked.error });
    const pet = await Pet.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, checked.data, { new: true, runValidators: true });
    return pet ? res.json(pet) : res.status(404).json({ message: 'Pet not found.' });
  } catch (err) { next(err); }
});

// Distinct owner-entered notes (not AI assessments, vaccinations, or appointments).
router.get('/:id/journal', async (req, res, next) => {
  try {
    if (!idValid(req.params.id)) return res.status(400).json({ message: 'Invalid pet ID.' });
    if (!(await petForOwner(req))) return res.status(404).json({ message: 'Pet not found.' });
    return res.json(await PetJournal.find({ pet: req.params.id, owner: req.user._id }).sort({ date: -1, createdAt: -1 }));
  } catch (err) { next(err); }
});
router.post('/:id/journal', async (req, res, next) => {
  try {
    if (!idValid(req.params.id)) return res.status(400).json({ message: 'Invalid pet ID.' });
    if (!(await petForOwner(req))) return res.status(404).json({ message: 'Pet not found.' });
    const checked = validateJournal(req.body);
    if (checked.error) return res.status(400).json({ message: checked.error });
    return res.status(201).json(await PetJournal.create({ ...checked.data, owner: req.user._id, pet: req.params.id }));
  } catch (err) { next(err); }
});
router.put('/:id/journal/:entryId', async (req, res, next) => {
  try {
    if (!idValid(req.params.id) || !idValid(req.params.entryId)) return res.status(400).json({ message: 'Invalid record ID.' });
    if (!(await petForOwner(req))) return res.status(404).json({ message: 'Pet not found.' });
    const checked = validateJournal(req.body);
    if (checked.error) return res.status(400).json({ message: checked.error });
    const entry = await PetJournal.findOneAndUpdate({ _id: req.params.entryId, owner: req.user._id, pet: req.params.id }, checked.data, { new: true, runValidators: true });
    return entry ? res.json(entry) : res.status(404).json({ message: 'Record not found.' });
  } catch (err) { next(err); }
});
router.delete('/:id/journal/:entryId', async (req, res, next) => {
  try {
    if (!idValid(req.params.id) || !idValid(req.params.entryId)) return res.status(400).json({ message: 'Invalid record ID.' });
    const result = await PetJournal.findOneAndDelete({ _id: req.params.entryId, pet: req.params.id, owner: req.user._id });
    return result ? res.json({ message: 'Record deleted.' }) : res.status(404).json({ message: 'Record not found.' });
  } catch (err) { next(err); }
});

// Explicit typed confirmation and transactional deletion of EVERY pet-linked collection.
router.delete('/:id', async (req, res, next) => {
  try {
    if (!idValid(req.params.id)) return res.status(400).json({ message: 'Invalid pet ID.' });
    const pet = await petForOwner(req);
    if (!pet) return res.status(404).json({ message: 'Pet not found.' });
    if (req.body?.confirmation !== `DELETE ${pet.name}`) {
      return res.status(400).json({ message: `Type DELETE ${pet.name} exactly to delete this pet and all associated records.` });
    }
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const scope = { owner: req.user._id, pet: pet._id };
        await HealthRecord.deleteMany(scope).session(session);
        await AssessmentDraft.deleteMany(scope).session(session);
        await PetJournal.deleteMany(scope).session(session);
        await Treatment.deleteMany(scope).session(session);
        await Appointment.deleteMany(scope).session(session);
        await Weight.deleteMany(scope).session(session);
        const result = await Pet.deleteOne({ _id: pet._id, owner: req.user._id }).session(session);
        if (result.deletedCount !== 1) throw new Error('Pet could not be deleted.');
      });
    } finally { await session.endSession(); }
    return res.json({ message: 'Pet and its linked records permanently deleted.' });
  } catch (error) {
    if (/transaction numbers are only allowed|replica set|does not support transactions/i.test(error.message || '')) {
      return res.status(503).json({ message: 'Pet deletion requires MongoDB transaction support; no records were deleted.' });
    }
    next(error);
  }
});

module.exports = router;
module.exports.validatePet = validatePet;
module.exports.validateJournal = validateJournal;
