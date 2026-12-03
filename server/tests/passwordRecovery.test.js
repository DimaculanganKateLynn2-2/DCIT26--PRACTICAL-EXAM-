const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { once } = require('node:events');
const test = require('node:test');
const bcrypt = require('bcryptjs');
const cookieParser = require('cookie-parser');
const express = require('express');
const User = require('../models/User');
const Session = require('../models/Session');
const PasswordResetToken = require('../models/PasswordResetToken');
const { enforceOrigin, requireAuth, requireCsrf } = require('../middleware/auth');
const authRoutes = require('../routes/authRoutes');
const accountRoutes = require('../routes/accountRoutes');
const { generateRecoveryCode } = require('../services/passwordRecoveryCodes');

async function startRoutes(t) {
  const request = globalThis.fetch;
  const app = express();
  app.use(express.json(), cookieParser(), enforceOrigin);
  app.use('/api/auth', authRoutes);
  app.use('/api/account', requireAuth, requireCsrf, accountRoutes);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));

  return (path, body, headers) => request(`http://127.0.0.1:${server.address().port}/api/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', ...headers },
    body: JSON.stringify(body),
  });
}

test('password recovery preserves a prior link when email fails and consumes a sent link once', async t => {
  const originalEnv = process.env;
  const env = { ...originalEnv, NODE_ENV: 'development' };
  delete env.CLIENT_ORIGIN;
  delete env.BREVO_API_KEY;
  delete env.BREVO_SENDER_EMAIL;
  t.mock.method(console, 'error', () => {});
  process.env = env;
  t.after(() => { process.env = originalEnv; });

  const user = {
    _id: 'user-1',
    email: 'owner@example.com',
    recoveryCode: { tokenHash: 'unused-code-hash' },
  };
  const previousLink = {
    _id: 'previous-token', user: user._id, createdAt: new Date(Date.now() - 120_000),
  };
  const tokens = new Map([[previousLink._id, previousLink]]);
  t.mock.method(User, 'findOne', async ({ email }) => email === user.email ? user : null);
  t.mock.method(User, 'findByIdAndUpdate', async (id, update) => {
    assert.equal(id, user._id);
    user.passwordHash = update.$set.passwordHash;
    assert.equal(update.$unset.recoveryCode, 1);
    delete user.recoveryCode;
    return user;
  });
  t.mock.method(Session, 'deleteMany', async filter => assert.deepEqual(filter, { user: user._id }));
  t.mock.method(PasswordResetToken, 'exists', async ({ user, createdAt }) =>
    [...tokens.values()].some(token => token.user === user && token.createdAt >= createdAt.$gte));
  t.mock.method(PasswordResetToken, 'create', async data => {
    const record = { ...data, _id: crypto.randomUUID(), createdAt: new Date() };
    tokens.set(record._id, record);
    return record;
  });
  t.mock.method(PasswordResetToken, 'deleteOne', async ({ _id }) => tokens.delete(_id));
  t.mock.method(PasswordResetToken, 'deleteMany', async ({ user, createdAt }) => {
    for (const token of tokens.values()) {
      if (token.user === user && (!createdAt || token.createdAt < createdAt.$lt)) tokens.delete(token._id);
    }
  });
  t.mock.method(PasswordResetToken, 'findOneAndDelete', async ({ tokenHash, expiresAt }) => {
    const record = [...tokens.values()].find(token => token.tokenHash === tokenHash && token.expiresAt > expiresAt.$gt);
    if (record) tokens.delete(record._id);
    return record;
  });

  const post = await startRoutes(t);
  const deliveries = [];
  t.mock.method(globalThis, 'fetch', async (_url, { body }) => {
    deliveries.push(JSON.parse(body));
    return deliveries.length === 1 ? { ok: false, status: 500 } : { ok: true };
  });

  const unavailable = await post('auth/forgot-password', { email: user.email });
  assert.equal(unavailable.status, 503);
  env.BREVO_API_KEY = 'test-api-key';
  env.BREVO_SENDER_EMAIL = 'sender@example.com';

  const unknown = await post('auth/forgot-password', { email: 'unknown@example.com' });
  assert.equal(unknown.status, 200);
  const publicReply = await unknown.json();
  const failed = await post('auth/forgot-password', { email: user.email });
  assert.equal(failed.status, 200);
  assert.deepEqual(await failed.json(), publicReply);
  assert.deepEqual([...tokens.values()], [previousLink]);

  const sent = await post('auth/forgot-password', { email: ` ${user.email.toUpperCase()} ` });
  assert.equal(sent.status, 200);
  assert.deepEqual(await sent.json(), publicReply);
  assert.equal(tokens.has(previousLink._id), false);
  assert.equal(deliveries.length, 2);
  assert.deepEqual(deliveries[1].to, [{ email: user.email }]);
  const link = new URL(deliveries[1].htmlContent.match(/href="([^"]+)"/)[1]);
  assert.equal(link.origin, 'http://localhost:5173');
  const token = link.searchParams.get('reset_token');
  const [record] = tokens.values();
  assert.equal(record.tokenHash, crypto.createHash('sha256').update(token).digest('hex'));

  const password = 'a new test password';
  const reset = await post('auth/reset-password', { token, password });
  assert.equal(reset.status, 200);
  assert.match(reset.headers.get('set-cookie'), /^vetcare_session=;/);
  assert.equal(await bcrypt.compare(password, user.passwordHash), true);
  assert.equal(user.recoveryCode, undefined);
  assert.equal(Session.deleteMany.mock.callCount(), 1);
  const reused = await post('auth/reset-password', { token, password });
  assert.equal(reused.status, 400);
  assert.equal(User.findByIdAndUpdate.mock.callCount(), 1);
});

test('recovery codes require password confirmation to issue and work only once without an email provider', async t => {
  const post = await startRoutes(t);
  const emailProvider = t.mock.method(globalThis, 'fetch', async () => { throw new Error('No email provider'); });
  const currentPassword = 'old test password';
  const user = { _id: 'user-1', email: 'owner@example.com', passwordHash: await bcrypt.hash(currentPassword, 4) };
  const session = { user: user._id, csrfToken: 'b'.repeat(64) };
  const cookie = { Cookie: `vetcare_session=${'a'.repeat(64)}` };
  const authorized = { ...cookie, 'X-CSRF-Token': session.csrfToken };

  t.mock.method(User, 'findById', () => Object.assign(Promise.resolve(user), { select: async () => user }));
  t.mock.method(User, 'findOne', ({ email }) => ({ select: async () => email === user.email ? user : null }));
  t.mock.method(Session, 'findOne', async () => session);
  t.mock.method(Session, 'create', async () => {});
  t.mock.method(Session, 'deleteMany', async filter => assert.deepEqual(filter, { user: user._id }));
  t.mock.method(PasswordResetToken, 'deleteMany', async filter => assert.deepEqual(filter, { user: user._id }));

  const matchesCode = filter => filter.email === user.email &&
    filter['recoveryCode.tokenHash'] === user.recoveryCode?.tokenHash;
  t.mock.method(User, 'exists', async filter => matchesCode(filter) ? { _id: user._id } : null);
  t.mock.method(User, 'updateOne', async (filter, update) => {
    assert.equal(filter._id, user._id);
    if (update.$set.recoveryCode) {
      assert.equal(filter.passwordHash, user.passwordHash);
      user.recoveryCode = update.$set.recoveryCode;
    } else {
      assert.equal(update.$unset.recoveryCode, 1);
      const cutoff = filter.$or[1]['recoveryCode.expiresAt'].$gt;
      if (!matchesCode(filter) || (user.recoveryCode.expiresAt && user.recoveryCode.expiresAt <= cutoff)) {
        return { matchedCount: 0 };
      }
      user.passwordHash = update.$set.passwordHash;
      delete user.recoveryCode;
    }
    return { matchedCount: 1 };
  });

  const issue = (password, headers) => post('account/recovery-code', { currentPassword: password }, headers);
  assert.equal((await issue(currentPassword)).status, 401);
  assert.equal((await issue(currentPassword, cookie)).status, 403);
  assert.equal((await issue('wrong password', authorized)).status, 403);

  const issued = await issue(currentPassword, authorized);
  assert.equal(issued.status, 200);
  assert.equal(issued.headers.get('cache-control'), 'no-store');
  const initialCode = (await issued.json()).code;
  assert.match(initialCode, /^[a-f0-9]{32}$/);
  assert.equal(user.recoveryCode.tokenHash, crypto.createHash('sha256').update(initialCode).digest('hex'));

  const password = 'replacement test password';
  const reset = (code, email = user.email) => post('auth/reset-with-code', { email, code, password });
  const rotated = await issue(currentPassword, authorized);
  assert.equal(rotated.status, 200);
  const { code } = await rotated.json();
  assert.equal((await reset(initialCode)).status, 400);
  assert.equal((await reset(code, 'another@example.com')).status, 400);
  const activeRecord = user.recoveryCode;
  const expired = generateRecoveryCode(new Date(Date.now() - 1000));
  user.recoveryCode = expired.record;
  assert.equal((await reset(expired.code)).status, 400);
  assert.equal(await bcrypt.compare(currentPassword, user.passwordHash), true);
  user.recoveryCode = activeRecord;

  const attempts = await Promise.all([reset(code), reset(code.toUpperCase(), ` ${user.email.toUpperCase()} `)]);
  assert.deepEqual(attempts.map(attempt => attempt.status).sort(), [200, 400]);
  assert.match(attempts.find(attempt => attempt.ok).headers.get('set-cookie'), /^vetcare_session=;/);
  assert.equal((await reset(code)).status, 400);
  assert.equal(Session.deleteMany.mock.callCount(), 1);
  assert.equal((await post('auth/login', { email: user.email, password: currentPassword })).status, 401);
  assert.equal((await post('auth/login', { email: user.email, password })).status, 200);
  assert.equal(emailProvider.mock.callCount(), 0);
});
