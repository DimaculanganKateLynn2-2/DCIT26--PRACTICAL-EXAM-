const mongoose = require('mongoose');

const recoveryCodeSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true },
  expiresAt: Date,
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  recoveryCode: { type: recoveryCodeSchema, select: false },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
