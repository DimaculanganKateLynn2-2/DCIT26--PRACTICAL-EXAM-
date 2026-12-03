# DCIT26--PRACTICAL-EXAM-

## Password recovery

In **My Account → Password Recovery Code**, enter your current password and generate a code. Save it somewhere private. To reset your password, open **Login → Forgot password?** and enter your account email, recovery code, and new password. The code can be used once, and changing your password or generating a new code invalidates the previous code.

If you are already locked out without a saved code, a project administrator can verify your identity and issue a temporary code from the project root. The command uses the application database configured in `server/.env` and replaces the account's previous recovery code.

```powershell
npm --prefix server run issue-recovery-code -- account@example.com
```

The administrator should share the code privately with the account owner. It expires after 20 minutes. Recovery codes work without an email service.

### Optional email reset links

For email delivery, set `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` to a Brevo API key and verified sender. Add both to `server/.env` or the backend hosting environment. To load `server/.env` locally, run `npm --prefix server start` from the project root. Keep the API key private.

`CLIENT_ORIGIN` is the public frontend origin used to build reset links. Local development defaults to `http://localhost:5173`. Set it explicitly if the frontend uses a different origin. In production, set it to the deployed frontend's HTTPS origin, such as `https://vetcare.example.com`.
