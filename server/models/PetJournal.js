'use strict';
const mongoose = require('mongoose');

const petJournalSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  pet: { type: mongoose.Schema.Types.ObjectId, ref: 'Pet', required: true, index: true },
  kind: { type: String, enum: ['Illness or Concern', 'Veterinary Consultation', 'Medication', 'Other Care Note'], required: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  date: { type: String, required: true },
  notes: { type: String, default: '', trim: true, maxlength: 1500 },
}, { timestamps: true });
petJournalSchema.index({ owner: 1, pet: 1, date: -1 });
module.exports = mongoose.model('PetJournal', petJournalSchema);
