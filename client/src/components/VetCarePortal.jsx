import { useEffect, useState, useRef } from 'react';
import PublicMarketingPage, { PublicMarketingHeader, PublicMarketingFooter } from './PublicMarketing';
import VetCareIcon from './VetCareIcon';
import { useAuth } from '../context/AuthContext';
import SymptomChecker from '../pages/SymptomChecker';
import SafetyToxins from '../pages/SafetyToxins';
import Dashboard from '../pages/Dashboard';
import AIPetAssistant from '../pages/AIPetAssistant';
import { hasGuestChat } from '../services/guestChat';
import { PawPrint, ClipboardList, ShieldCheck, MessageCircle } from 'lucide-react';
import NearbyVetClinics from '../pages/NearbyVetClinics';
import AccountSettings from '../pages/AccountSettings';
import PasswordRecovery from '../pages/PasswordRecovery';
import { UserRound, ChevronDown, LogOut } from 'lucide-react';
import PetManagement from '../pages/PetManagement';
import CareManager from '../pages/CareManager';


const privatePages = ['Dashboard', 'My Pets', 'Symptom Assessment', 'AI Pet Assistant', 'Safety & Toxins', 'Nearby Veterinary Clinics'];

function Brand({ onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-2 text-xl font-bold text-green-900">
      <VetCareIcon name="paw" size={22} /> VetCare Meadow
    </button>
  );
}

function AuthScreen({ mode, onChangeMode }) {
  const { login, register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'Register') await register(name, email, password);
      else await login(email, password);
      setPassword('');
    } catch (err) {
      setError(err.message || 'Unable to sign in. Check that the backend is running.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      <section className="rounded-3xl border border-green-100 bg-white p-7 shadow-sm sm:p-10">
        <h1 className="text-3xl font-bold text-green-900">{mode === 'Register' ? 'Create an account' : 'Welcome back'}</h1>
        <p className="mt-2 text-gray-600">{mode === 'Register' ? 'Manage your pets and their health observations securely.' : 'Sign in to access your pet-owner dashboard.'}</p>
        <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-green-50 p-1">
          {['Login', 'Register'].map(item => (
            <button key={item} type="button" aria-pressed={mode === item}
              onClick={() => { setError(''); setPassword(''); onChangeMode(item); }}
              className={`rounded-lg px-3 py-3 font-semibold ${mode === item ? 'bg-green-700 text-white' : 'text-green-900 hover:bg-green-100'}`}>
              {item}
            </button>
          ))}
        </div>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'Register' && (
            <div>
              <label htmlFor="auth-name" className="font-medium text-gray-800">Name</label>
              <input id="auth-name" type="text" autoComplete="name" required maxLength={80}
                value={name} onChange={event => setName(event.target.value)}
                className="mt-2 w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-green-600" />
            </div>
          )}
          <div>
            <label htmlFor="auth-email" className="font-medium text-gray-800">Email address</label>
            <input id="auth-email" type="email" autoComplete="email" required maxLength={254}
              value={email} onChange={event => setEmail(event.target.value)}
              className="mt-2 w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-green-600" />
          </div>
          <div>
            <label htmlFor="auth-password" className="font-medium text-gray-800">Password</label>
            <input id="auth-password" type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'Register' ? 'new-password' : 'current-password'}
              required minLength={mode === 'Register' ? 12 : undefined} maxLength={128}
              value={password} onChange={event => setPassword(event.target.value)}
              className="mt-2 w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-green-600" />
            <label className="mt-2 flex items-center gap-2 text-sm text-gray-600">
              <input type="checkbox" checked={showPassword} onChange={event => setShowPassword(event.target.checked)} />
              Show password
            </label>
            {mode === 'Login' && (
              <button type="button" onClick={() => { setError(''); onChangeMode('Forgot Password'); }}
                className="mt-3 text-sm font-semibold text-green-800 underline underline-offset-4 hover:text-green-950">Forgot password?</button>
            )}
            {mode === 'Register' && <p className="mt-2 text-xs text-gray-500">Minimum 12 characters. Use a unique password.</p>}
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="w-full rounded-xl bg-green-700 px-6 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-50">
            {busy ? 'Please wait…' : mode === 'Register' ? 'Create account' : 'Login'}
          </button>
        </form>
        <p className="mt-5 text-xs text-gray-500">Protect your account credentials and avoid entering sensitive details in AI conversations.</p>
      </section>
    </main>
  );
}

function PublicPage({ page, goTo, onGuestShortcut }) {
  if (page === 'Forgot Password') {
    return <PasswordRecovery onBack={() => goTo('Login')} />;
  }
  if (page === 'Login' || page === 'Register') {
    return <AuthScreen mode={page} onChangeMode={goTo} />;
  }
  if (page === 'Safety & Toxins') return <SafetyToxins />;
  if (page === 'Nearby Veterinary Clinics') return <NearbyVetClinics onLoginToSave={() => onGuestShortcut('Vet Contacts', true)} />;
  if (page === 'AI Pet Assistant') return <AIPetAssistant onLogin={() => onGuestShortcut('AI Pet Assistant', true)} onFindClinic={() => onGuestShortcut('Nearby Veterinary Clinics')} />;
  return <PublicMarketingPage page={page} goTo={goTo} onGuestShortcut={onGuestShortcut} />;

}

export default function VetCarePortal() {
  const { user, loading, logout, endLocalSession } = useAuth();
  const [page, setPage] = useState('Home');
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get('reset_token'));
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    setPage(user ? 'Dashboard' : 'Home');
    setLogoutError('');
  }, [user?.id]);

  // A later effect wins over the existing post-login default without deleting its logic.
  const accountIdentity = user?.id ?? user?._id ?? user?.email ?? null;
  const guestRedirectRef = useRef({ account: null, page: null });
  useEffect(() => {
    if (!accountIdentity) {
      guestRedirectRef.current = { account: null, page: null };
      return;
    }
    if (guestRedirectRef.current.account !== accountIdentity) {
      let requested = null;
      try {
        requested = sessionStorage.getItem('vetcare-after-login');
        sessionStorage.removeItem('vetcare-after-login');
      } catch { /* browser storage may be unavailable */ }
      guestRedirectRef.current = {
        account: accountIdentity,
        page: requested || (hasGuestChat() ? 'AI Pet Assistant' : 'Dashboard'),
      };
    }
    setPage(guestRedirectRef.current.page);
  }, [accountIdentity]);

  function handleGuestShortcut(destination, requireLogin = false) {
    if (!requireLogin && (destination === 'Safety & Toxins' || destination === 'AI Pet Assistant' || destination === 'Nearby Veterinary Clinics')) {
      setPage(destination);
      return;
    }
    try { sessionStorage.setItem('vetcare-after-login', destination); } catch { /* optional */ }
    setPage('Login');
  }

  async function handleLogout() {
    setLogoutBusy(true);
    setLogoutError('');
    try { await logout(); }
    catch (error) { setLogoutError(error.message || 'Could not log out.'); }
    finally { setLogoutBusy(false); }
  }

  function clearResetLink() {
    const url = new URL(window.location.href);
    url.searchParams.delete('reset_token');
    window.history.replaceState(window.history.state, '', url);
  }

  function handleResetSuccess() {
    clearResetLink();
    endLocalSession();
  }

  function leaveReset() {
    clearResetLink();
    setResetToken(null);
    setPage(user ? 'Dashboard' : 'Login');
  }

  if (loading) return <main role="status" className="min-h-screen bg-green-50 px-5 py-24 text-center font-semibold text-green-900">Loading VetCare Meadow...</main>;

  if (resetToken !== null) return (
    <div className="min-h-screen bg-green-50 text-gray-800">
      <PasswordRecovery resetToken={resetToken} onResetSuccess={handleResetSuccess} onBack={leaveReset}
        backLabel={user ? 'Back to dashboard' : 'Back to Login'} />
    </div>
  );

  if (!user) return (
    <div className="min-h-screen bg-green-50 text-gray-800">
      <PublicMarketingHeader page={page} onNavigate={setPage} />
      <PublicPage page={page} goTo={setPage} onGuestShortcut={handleGuestShortcut} />
      <PublicMarketingFooter onNavigate={setPage} onGuestShortcut={handleGuestShortcut} />
    </div>
  );

  return (
    <div className="min-h-screen bg-green-50 text-gray-800">
      <header className="border-b border-green-100 bg-white">
        <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4" aria-label="Pet owner navigation">
          <Brand onClick={() => setPage('Dashboard')} />
          <div className="flex flex-wrap items-center gap-1">
            {privatePages.map(item => (
              <button key={item} type="button" onClick={() => setPage(item)} aria-current={page === item ? 'page' : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${page === item ? 'bg-green-100 text-green-900' : 'text-gray-700 hover:bg-green-50'}`}>{item}</button>
            ))}
            <details className="relative ml-1">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm font-semibold text-green-900 hover:bg-green-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-700">
                <UserRound size={17} aria-hidden="true" /> Account <ChevronDown size={15} aria-hidden="true" />
              </summary>
              <div className="absolute right-0 z-50 mt-2 w-48 rounded-xl border border-green-100 bg-white p-2 shadow-lg">
                <button type="button" onClick={() => setPage('My Account')} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-green-900 hover:bg-green-50"><UserRound size={16}/> My Account</button>
                <button type="button" onClick={handleLogout} disabled={logoutBusy} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-red-800 hover:bg-red-50 disabled:opacity-50"><LogOut size={16}/> {logoutBusy ? 'Logging out...' : 'Log Out'}</button>
              </div>
            </details>
          </div>
        </nav>
      </header>
      {logoutError && <p role="alert" className="bg-red-50 px-5 py-2 text-center text-red-800">{logoutError}</p>}
      {page === 'Dashboard' && <Dashboard user={user} onNavigate={setPage} />}

        {page === 'My Pets' && <PetManagement onNavigate={setPage} onAssessSymptoms={() => setPage('Symptom Assessment')} />}
        {page === 'Symptom Assessment' && <SymptomChecker />}
        {page === 'AI Pet Assistant' && <AIPetAssistant onFindClinic={() => setPage('Nearby Veterinary Clinics')} />}
        {page === 'Nearby Veterinary Clinics' && <NearbyVetClinics onGoToContacts={() => setPage('Vet Contacts')} />}
        {page === 'Health History' && <PetManagement key="history" initialTab="history" onNavigate={setPage} onAssessSymptoms={() => setPage('Symptom Assessment')} />}
        {page === 'Safety & Toxins' && <SafetyToxins />}
        {page === 'My Account' && <AccountSettings />}

        {page === 'Vet Contacts' && <CareManager kind="contacts" onNavigate={setPage} />}

        {/* Other legacy navigation aliases still open their tabs within My Pets. */}
        {['Treatments', 'Appointments', 'Weight History'].includes(page) && (
          <PetManagement key={page} initialTab={{ Treatments: 'treatments', Appointments: 'appointments', 'Weight History': 'weights', 'Vet Contacts': 'contacts' }[page]}
            onNavigate={setPage} onAssessSymptoms={() => setPage('Symptom Assessment')} />
        )}


      <footer className="border-t border-green-100 bg-white px-5 py-5 text-center text-sm text-gray-600">VetCare Meadow · Pet health information & records · AI guidance is not a veterinary diagnosis.</footer>
    </div>
  );
}
