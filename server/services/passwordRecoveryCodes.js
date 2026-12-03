const crypto = require('node:crypto');

function hashRecoveryCode(code) {
  return crypto.createHash('sha256').update(code).digest('hex');
}

function generateRecoveryCode(expiresAt = null) {
  const code = crypto.randomBytes(16).toString('hex');
  return { code, record: { tokenHash: hashRecoveryCode(code), expiresAt } };
}

module.exports = { generateRecoveryCode, hashRecoveryCode };
