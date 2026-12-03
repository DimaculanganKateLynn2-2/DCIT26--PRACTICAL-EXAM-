import { useState } from 'react';
import { apiRequest } from '../services/api';

export default function PasswordRecovery({ resetToken = null, onResetSuccess, onBack, backLabel = 'Back to Login' }) {
  const fromLink = resetToken !== null;
  const invalidLink = fromLink && !/^[a-f0-9]{64}$/.test(resetToken);
  const [emailReset, setEmailReset] = useState(false);
  const useCode = !fromLink && !emailReset;
  const isReset = fromLink || useCode;
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (isReset && password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      let path = '/api/auth/forgot-password';
      let payload = { email: email.trim() };
      if (fromLink) {
        path = '/api/auth/reset-password';
        payload = { token: resetToken, password };
      } else if (useCode) {
        path = '/api/auth/reset-with-code';
        payload = { ...payload, code: code.trim(), password };
      }
      const result = await apiRequest(path, { method: 'POST', body: JSON.stringify(payload) });
      setMessage(result.message || (isReset ? 'Your password has been reset.' : 'If an account exists, an email will be sent.'));
      setComplete(isReset);
      setCode('');
      setPassword('');
      setConfirm('');
      if (isReset) onResetSuccess?.();
    } catch (err) {
      setError(err.message || 'Request failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function switchMethod() {
    setEmailReset(!emailReset);
    setError('');
    setMessage('');
    setCode('');
    setPassword('');
    setConfirm('');
    setShowPassword(false);
  }

  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      <section className="rounded-3xl border border-green-100 bg-white p-7 shadow-sm sm:p-10">
        <h1 className="text-3xl font-bold text-green-900">{fromLink ? 'Reset your password' : 'Forgot password?'}</h1>
        {!complete && <p className="mt-2 text-gray-600">
          {fromLink && 'Create a new password for your account.'}
          {useCode && 'Enter your account email and recovery code. If you need a code, contact the project administrator.'}
          {emailReset && 'Enter your registered email to receive a reset link.'}
        </p>}
        {invalidLink ? (
          <p role="alert" className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">This password reset link is invalid. Request a new one from the login screen.</p>
        ) : !complete && (
          <form onSubmit={submit} className="mt-6 space-y-4">
            {!fromLink && (
              <div>
                <label htmlFor="recovery-email" className="font-medium text-gray-800">Email address</label>
                <input id="recovery-email" type="email" autoComplete="email" required maxLength={254} value={email}
                  onChange={event => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-green-600" />
              </div>
            )}
            {useCode && (
              <div>
                <label htmlFor="recovery-code" className="font-medium text-gray-800">Recovery code</label>
                <input id="recovery-code" type="password" autoComplete="off" required value={code}
                  onChange={event => setCode(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-green-600" />
              </div>
            )}
            {isReset && (
              <>
                <div>
                  <label htmlFor="recovery-password" className="font-medium text-gray-800">New password (12 characters minimum)</label>
                  <input id="recovery-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={12} maxLength={128} required
                    value={password} onChange={event => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-green-600" />
                </div>
                <div>
                  <label htmlFor="recovery-confirm" className="font-medium text-gray-800">Confirm new password</label>
                  <input id="recovery-confirm" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={12} maxLength={128} required
                    value={confirm} onChange={event => setConfirm(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-green-600" />
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-600">
                  <input type="checkbox" checked={showPassword} onChange={event => setShowPassword(event.target.checked)} /> Show passwords
                </label>
              </>
            )}
            <button disabled={busy} type="submit" className="w-full rounded-xl bg-green-700 px-6 py-3 font-semibold text-white transition hover:bg-green-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:opacity-50">
              {busy ? 'Please wait…' : isReset ? 'Reset password' : 'Email me a reset link'}
            </button>
          </form>
        )}
        {message && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex flex-wrap gap-4 text-sm font-semibold text-green-800">
          <button type="button" onClick={onBack} disabled={busy} className="underline underline-offset-4 hover:text-green-950 disabled:opacity-50">{backLabel}</button>
          {!fromLink && !complete && (
            <button type="button" onClick={switchMethod} disabled={busy} className="underline underline-offset-4 hover:text-green-950 disabled:opacity-50">
              {emailReset ? 'Use a recovery code' : 'Use an email reset link'}
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
