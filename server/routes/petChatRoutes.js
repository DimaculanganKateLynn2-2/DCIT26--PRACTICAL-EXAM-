'use strict';
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const PetChat = require('../models/PetChat');
const router = express.Router();

const writeLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { message: 'Too many chat saves. Please try again shortly.' } });

function validMessages(value) {
  return Array.isArray(value) && value.length <= 30 && value.every(m =>
    m && ['user', 'assistant'].includes(m.role) &&
    typeof m.text === 'string' && m.text.trim() &&
    m.text.length <= (m.role === 'user' ? 600 : 5000));
}

// All routes mounted behind requireAuth + requireCsrf in server.js.
router.get('/', async (req, res, next) => {
  try {
    const chat = await PetChat.findOne({ owner: req.user._id }).lean();
    return res.json({ messages: chat?.messages || [] });
  } catch (error) { next(error); }
});

router.put('/', writeLimit, async (req, res, next) => {
  try {
    const messages = req.body?.messages;
    if (!validMessages(messages)) return res.status(400).json({ message: 'Invalid chat history.' });
    await PetChat.updateOne({ owner: req.user._id },
      { $set: { messages: messages.map(m => ({ role: m.role, text: m.text.trim() })) } },
      { upsert: true, runValidators: true });
    return res.json({ saved: true });
  } catch (error) { next(error); }
});

router.delete('/', writeLimit, async (req, res, next) => {
  try {
    await PetChat.deleteOne({ owner: req.user._id });
    return res.json({ deleted: true });
  } catch (error) { next(error); }
});

module.exports = router;
