'use strict';
const mongoose = require('mongoose');

const entrySchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  text: { type: String, required: true, maxlength: 5000 },
}, { _id: false });

const petChatSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  messages: { type: [entrySchema], default: [] },
}, { timestamps: true });

module.exports = mongoose.model('PetChat', petChatSchema);
