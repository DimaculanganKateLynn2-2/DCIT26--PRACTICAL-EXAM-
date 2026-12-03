const path = require('node:path');
const mongoose = require('mongoose');
const User = require('../models/User');
const { generateRecoveryCode } = require('../services/passwordRecoveryCodes');

require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || process.argv.length !== 3) {
    console.error('Usage: npm --prefix server run issue-recovery-code -- account@example.com');
    process.exitCode = 1;
    return;
  }
  if (!process.env.MONGODB_URI) {
    console.error('Set MONGODB_URI for the application database before issuing a recovery code.');
    process.exitCode = 1;
    return;
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      dbName: process.env.MONGODB_DB || 'vetcare_meadow',
      serverSelectionTimeoutMS: 5000,
    });
    const { code, record } = generateRecoveryCode(new Date(Date.now() + 20 * 60 * 1000));
    const updated = await User.updateOne({ email }, { $set: { recoveryCode: record } });
    if (!updated.matchedCount) {
      console.error('No account found for that email in the configured database.');
      process.exitCode = 1;
      return;
    }
    console.log(`One-time recovery code (expires in 20 minutes): ${code}`);
  } catch {
    console.error('Could not issue a recovery code. Check access to the application database.');
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main();
