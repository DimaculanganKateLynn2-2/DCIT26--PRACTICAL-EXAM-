'use strict';
const mongoose = require('mongoose');
const { Schema } = mongoose;
const owner = { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true };
const pet = { type: Schema.Types.ObjectId, ref: 'Pet', required: true, index: true };
const text = (max, required = false) => ({ type: String, trim: true, maxlength: max, required, default: required ? undefined : '' });
// Calendar dates are ISO YYYY-MM-DD strings, avoiding timezone shifts.
const treatmentSchema = new Schema({ owner, pet, type: { type: String, enum: ['Vaccination', 'Deworming'], required: true }, name: text(120, true), administeredDate: text(10, true), nextDueDate: text(10), nextDueCompleted: { type: Boolean, default: false }, veterinarian: text(120), notes: text(1500) }, { timestamps: true });
const appointmentSchema = new Schema({ owner, pet, clinic: text(160, true), dateTime: { type: Date, required: true }, reason: text(300, true), notes: text(1500), status: { type: String, enum: ['Upcoming', 'Completed', 'Cancelled'], default: 'Upcoming' } }, { timestamps: true });
const weightSchema = new Schema({ owner, pet, weightKg: { type: Number, required: true, min: 0.01, max: 200 }, recordedDate: text(10, true) }, { timestamps: true });
const contactSchema = new Schema({ owner, clinic: text(160, true), veterinarian: text(120), phone: text(40), address: text(300), notes: text(1500) }, { timestamps: true });
treatmentSchema.index({ owner: 1, nextDueDate: 1 });
appointmentSchema.index({ owner: 1, dateTime: 1 });
weightSchema.index({ owner: 1, pet: 1, recordedDate: -1, createdAt: -1 });
module.exports = { Treatment: mongoose.model('Treatment', treatmentSchema), Appointment: mongoose.model('Appointment', appointmentSchema), Weight: mongoose.model('Weight', weightSchema), VetContact: mongoose.model('VetContact', contactSchema) };
