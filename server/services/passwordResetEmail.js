const FROM_NAME = 'VetCare Meadow';

function getEmailSettings() {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
  const production = process.env.NODE_ENV === 'production';
  const clientOrigin = process.env.CLIENT_ORIGIN?.trim() || (production ? '' : 'http://localhost:5173');
  if (!apiKey || !senderEmail || !clientOrigin) return null;

  try {
    const url = new URL(clientOrigin);
    if (url.username || url.password) return null;
    if (url.protocol !== 'https:' && (production || url.protocol !== 'http:')) return null;
    return { apiKey, senderEmail, resetUrl: new URL('/', url.origin) };
  } catch {
    return null;
  }
}

function emailConfigured() {
  return Boolean(getEmailSettings());
}

async function sendPasswordResetEmail(recipientEmail, rawToken) {
  const settings = getEmailSettings();
  if (!settings) throw new Error('Password reset email is not configured.');
  const { apiKey, senderEmail, resetUrl } = settings;
  resetUrl.searchParams.set('reset_token', rawToken);
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 12000);
  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: { name: FROM_NAME, email: senderEmail },
        to: [{ email: recipientEmail }],
        subject: 'Reset your VetCare Meadow password',
        htmlContent: `<p>Someone requested a password reset for your VetCare Meadow account.</p>
          <p><a href="${resetUrl}">Reset my password</a></p>
          <p>This link expires in 20 minutes and can be used only once.</p>
          <p>If you didn't request this, you can ignore this message.</p>`,
        textContent: `Open this link to reset your password (expires in 20 minutes): ${resetUrl}\n\nIf you didn't request this, ignore this email.`,
      }),
      signal: abort.signal,
    });
    if (!response.ok) throw new Error(`Brevo email API returned ${response.status}`);
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { emailConfigured, sendPasswordResetEmail };
