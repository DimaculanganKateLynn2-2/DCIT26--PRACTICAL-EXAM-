'use strict';
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { respondToAssistant } = require('../services/geminiService');
const { hasEmergencyWarning } = require('../services/aiSafety');
const router = express.Router();

// Protect free-tier quota: publicly available routes can be abused.
const guestLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 3,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { message: 'Guest AI request limit reached. Try again later or log in.' } });

router.post('/assistant', guestLimiter, async (req, res, next) => {
  try {
    if (process.env.PUBLIC_AI_ENABLED !== 'true') {
      return res.status(503).json({ message: 'Public AI is not enabled. Please log in.' });
    }
    const { messages, consent } = req.body || {};
    if (consent !== true) return res.status(400).json({ message: 'Consent is required to send messages to Gemini.' });
    if (!Array.isArray(messages) || messages.length < 1 || messages.length > 8 ||
        messages.some(m => !m || !['user', 'assistant'].includes(m.role) ||
          typeof m.text !== 'string' || !m.text.trim() || m.text.length > 600) ||
        messages[messages.length - 1].role !== 'user') {
      return res.status(400).json({ message: 'Provide a valid guest chat message.' });
    }
    const result = await respondToAssistant(messages);
    return res.json({
      reply: result.text.slice(0, 5000),
      emergencyFlag: hasEmergencyWarning([], messages[messages.length - 1].text),
    });
  } catch (error) { next(error); }
});

module.exports = router;
