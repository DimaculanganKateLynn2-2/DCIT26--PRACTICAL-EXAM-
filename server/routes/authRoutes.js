const express = require('express');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');
const User = require('../models/User');
const PasswordResetToken = require('../models/PasswordResetToken');
const { emailConfigured, sendPasswordResetEmail } = require('../services/passwordResetEmail');
const { hashRecoveryCode } = require('../services/passwordRecoveryCodes');
const Session = require('../models/Session');
const { createSession, requireAuth, requireCsrf, clearSessionCookie } = require('../middleware/auth');

const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again later.' },
});

function validEmail(email) {
  return typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 80 ||
        !validEmail(email) || typeof password !== 'string' || password.length < 12 || password.length > 128) {
      return res.status(400).json({ message: 'Enter a name, valid email and password of 12–128 characters.' });
    }
    const normalizedEmail = email.toLowerCase().trim();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'Email is already registered.' });
    }
    const user = await User.create({
      name: name.trim(), email: normalizedEmail, passwordHash: await bcrypt.hash(password, 12),
    });
    res.status(201).json(await createSession(res, user));
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Email is already registered.' });
    next(error);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!validEmail(email) || typeof password !== 'string') {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }
    res.json(await createSession(res, user));
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({
    user: { id: String(req.user._id), name: req.user.name, email: req.user.email },
    csrfToken: req.session.csrfToken,
  });
});

router.post('/logout', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    await Session.deleteOne({ _id: req.session._id });
    clearSessionCookie(res);
    res.json({ message: 'Logged out.' });
  } catch (error) {
    next(error);
  }
});

const forgotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 4, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { message: 'Too many password-reset attempts. Please try again later.' },
});
const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again later.' },
});
const RECOVERY_MESSAGE = 'If the email matches an account, a password-reset link will be sent. Check your inbox and spam folder.';
const INVALID_RECOVERY_CODE = 'Recovery code is invalid, expired, or already used.';

async function finishPasswordReset(res, userId) {
  await Session.deleteMany({ user: userId });
  await PasswordResetToken.deleteMany({ user: userId });
  clearSessionCookie(res);
  return res.json({ message: 'Password reset successfully. You can now sign in with your new password.' });
}

router.post('/forgot-password', forgotLimiter, async (req, res, next) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : null;
    if (!validEmail(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (!emailConfigured()) {
      return res.status(503).json({ message: 'Email recovery is unavailable. Use a recovery code or contact the project administrator.' });
    }
    const user = await User.findOne({ email: email.toLowerCase() });
    if (user) {
      const recentlyRequested = await PasswordResetToken.exists({
        user: user._id, createdAt: { $gte: new Date(Date.now() - 60 * 1000) },
      });
      if (!recentlyRequested) {
        const rawToken = crypto.randomBytes(32).toString('hex');
        const record = await PasswordResetToken.create({
          user: user._id,
          tokenHash: crypto.createHash('sha256').update(rawToken).digest('hex'),
          expiresAt: new Date(Date.now() + 20 * 60 * 1000),
        });
        try {
          await sendPasswordResetEmail(user.email, rawToken);
        } catch (error) {
          await PasswordResetToken.deleteOne({ _id: record._id });
          console.error('Password-reset email delivery failed:', error.message);
          return res.json({ message: RECOVERY_MESSAGE });
        }
        await PasswordResetToken.deleteMany({ user: user._id, createdAt: { $lt: record.createdAt } });
      }
    }
    return res.json({ message: RECOVERY_MESSAGE });
  } catch (error) { return next(error); }
});

router.post('/reset-password', resetLimiter, async (req, res, next) => {
  try {
    const { token, password } = req.body || {};
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) ||
        typeof password !== 'string' || password.length < 12 || password.length > 128) {
      return res.status(400).json({ message: 'Invalid or expired reset link, or invalid password (12–128 characters required).' });
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const record = await PasswordResetToken.findOneAndDelete({
      tokenHash, expiresAt: { $gt: new Date() },
    });
    if (!record) return res.status(400).json({ message: 'Reset link is invalid, expired, or already used.' });
    const user = await User.findByIdAndUpdate(record.user, {
      $set: { passwordHash: await bcrypt.hash(password, 12) },
      $unset: { recoveryCode: 1 },
    });
    if (!user) return res.status(400).json({ message: 'Reset link is invalid or expired.' });
    return await finishPasswordReset(res, user._id);
  } catch (error) { return next(error); }
});

router.post('/reset-with-code', resetLimiter, async (req, res, next) => {
  try {
    const { email, code, password } = req.body || {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedCode = typeof code === 'string' ? code.trim().toLowerCase() : '';
    if (!validEmail(normalizedEmail) || !/^[a-f0-9]{32}$/.test(normalizedCode) ||
        typeof password !== 'string' || password.length < 12 || password.length > 128) {
      return res.status(400).json({ message: 'Enter your email, recovery code, and a password of 12 to 128 characters.' });
    }

    const filter = { email: normalizedEmail, 'recoveryCode.tokenHash': hashRecoveryCode(normalizedCode) };
    const user = await User.exists(filter);
    if (!user) return res.status(400).json({ message: INVALID_RECOVERY_CODE });

    const passwordHash = await bcrypt.hash(password, 12);
    const updated = await User.updateOne({
      ...filter,
      _id: user._id,
      $or: [{ 'recoveryCode.expiresAt': null }, { 'recoveryCode.expiresAt': { $gt: new Date() } }],
    }, { $set: { passwordHash }, $unset: { recoveryCode: 1 } });
    if (!updated.matchedCount) return res.status(400).json({ message: INVALID_RECOVERY_CODE });
    return await finishPasswordReset(res, user._id);
  } catch (error) { return next(error); }
});

module.exports = router;
