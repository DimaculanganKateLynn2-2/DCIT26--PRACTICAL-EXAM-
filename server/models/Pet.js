const mongoose = require('mongoose');

const petSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 50 },
  species: { type: String, required: true, enum: ['Dog', 'Cat'] },
  breed: { type: String, trim: true, maxlength: 60, default: '' },
  age: { type: Number, required: true, min: 0, max: 35 },
  dateOfBirth: { type: String, default: '' },
  sex: { type: String, enum: ['Male', 'Female', 'Unknown'], default: 'Unknown' },
  // Photo is client-resized to a small JPEG/WEBP data URL. No external photo hosting required.
  photoDataUrl: { type: String, default: '', maxlength: 95000 },
  allergies: { type: String, trim: true, maxlength: 500, default: '' },
  existingConditions: { type: String, trim: true, maxlength: 500, default: '' },
  currentMedications: { type: String, trim: true, maxlength: 500, default: '' },
  notes: { type: String, trim: true, maxlength: 1000, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('Pet', petSchema);
