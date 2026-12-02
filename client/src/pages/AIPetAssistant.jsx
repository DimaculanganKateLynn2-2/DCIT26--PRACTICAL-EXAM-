import { useEffect, useState } from 'react';
import { MessageCircle, ShieldAlert, LogIn, Save, Trash2, Stethoscope } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { sendPetAssistant } from '../services/aiApi';
import { clearGuestChat, getGuestChat, saveGuestChat } from '../services/guestChat';
import { deleteSavedPetChat, loadSavedPetChat, savePetChat } from '../services/petChatApi';

const warningPattern = /\b(?:can't breathe|cannot breathe|not breathing|seizures?|collapsed|unresponsive|unconscious|bleeding heavily|cannot urinate|unable to urinate)\b/i;
const normalize = items => (Array.isArray(items) ? items : []).filter(m =>
  m && ['user', 'assistant'].includes(m.role) && typeof m.text === 'string' && m.text.trim()).slice(-30);

export default function AIPetAssistant({ onLogin }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState(() => getGuestChat());
  const [accountMessages, setAccountMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [saveEnabled, setSaveEnabled] = useState(false);
  const [needsImport, setNeedsImport] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [serverWarning, setServerWarning] = useState(false);
  const isEmergencyQuestion = warningPattern.test(question);

  useEffect(() => {
    if (!user) {
      setMessages(getGuestChat());
      setNeedsImport(false);
      setSaveEnabled(false);
      setAccountMessages([]);
      return;
    }
    let active = true;
    setLoadingChat(true);
    setError('');
    loadSavedPetChat().then(saved => {
      if (!active) return;
      const account = normalize(saved);
      const guest = getGuestChat();
      setAccountMessages(account);
      setNeedsImport(guest.length > 0);
      setMessages(guest.length ? guest : account);
      setSaveEnabled(!guest.length && account.length > 0);
    }).catch(err => {
      if (active) setError(`Cannot load saved chat: ${err.message}. Please reload before importing.`);
    }).finally(() => { if (active) setLoadingChat(false); });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    if (!user) saveGuestChat(messages);
  }, [messages, user]);

  async function importGuestChat() {
    if (loadingChat || busy) return;
    setBusy(true); setError(''); setNotice('');
    const merged = normalize([...accountMessages, ...messages]);
    try {
      await savePetChat(merged);
      clearGuestChat();
      setMessages(merged);
      setAccountMessages(merged);
      setNeedsImport(false);
      setSaveEnabled(true);
      setNotice('Guest chat saved to your account. New replies will also be saved.');
    } catch (err) { setError(err.message || 'Could not import guest conversation.'); }
    finally { setBusy(false); }
  }

  function skipGuestChat() {
    if (busy) return;
    clearGuestChat();
    setMessages(accountMessages);
    setNeedsImport(false);
    setSaveEnabled(accountMessages.length > 0);
    setNotice('Guest conversation discarded from this tab.');
    setError('');
  }

  async function enableSaving() {
    if (busy || !user || needsImport) return;
    setBusy(true); setError('');
    try {
      await savePetChat(normalize(messages));
      setSaveEnabled(true);
      setNotice('Chat saved to your account. Future replies will be saved.');
    } catch (err) { setError(err.message || 'Could not save the chat.'); }
    finally { setBusy(false); }
  }

  async function clearConversation() {
    if (busy || !window.confirm('Clear this conversation? Saved chat will also be deleted from your account.')) return;
    setBusy(true); setError('');
    try {
      if (user && saveEnabled) await deleteSavedPetChat();
      clearGuestChat();
      setMessages([]); setAccountMessages([]); setNeedsImport(false);
      setSaveEnabled(false); setServerWarning(false); setNotice('Conversation cleared.');
    } catch (err) { setError(err.message || 'Could not clear the saved chat.'); }
    finally { setBusy(false); }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!question.trim() || !consent || busy || loadingChat) return;
    const next = normalize([...messages, { role: 'user', text: question.trim() }]);
    setMessages(next); setQuestion(''); setBusy(true); setError(''); setNotice('');
    try {
      const data = await sendPetAssistant(next.slice(-8).map(m => ({ role: m.role, text: m.text.slice(0, 600) })), { guest: !user });
      const withReply = normalize([...next, { role: 'assistant', text: data.reply }]);
      setMessages(withReply);
      setServerWarning(Boolean(data.emergencyFlag));
      if (user && saveEnabled && !needsImport) {
        try { await savePetChat(withReply); }
        catch (saveError) { setNotice(`Reply received, but chat was not saved: ${saveError.message}`); }
      }
    } catch (err) { setError(err.message || 'Unable to contact Gemini. Your question is still visible above.'); }
    finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-4xl px-5 py-10">
    <div className="flex items-center gap-3"><MessageCircle className="text-green-700" size={28} aria-hidden="true" />
      <h1 className="text-3xl font-bold text-green-900 sm:text-4xl">AI Pet Assistant</h1></div>
    <p className="mt-3 text-gray-600">General educational pet-care questions. This is not a diagnosis tool and does not connect you to a veterinarian.</p>
    <div className="mt-5 flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
      <ShieldAlert className="mt-0.5 shrink-0" aria-hidden="true" size={20} />
      <p>Seek prompt veterinary care for serious signs. Do not give medicines, induce vomiting, or attempt risky treatment based on AI responses.</p>
    </div>
    {!user && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200 bg-white p-4">
      <p className="text-sm text-gray-700">You're chatting as a guest. This conversation stays in this browser tab until you choose to save it to an account.</p>
      {onLogin && <button type="button" onClick={onLogin} className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2 font-semibold text-white transition-colors hover:bg-green-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-700"><LogIn size={16} aria-hidden="true"/> Log in to save</button>}
    </div>}
    {user && needsImport && !loadingChat && <div className="mt-4 rounded-xl border border-green-300 bg-green-50 p-4">
      <p className="font-semibold text-green-900">Continue and save your guest chat?</p>
      <p className="mt-1 text-sm text-gray-700">Your guest messages will be added to this account's saved chat only with your permission.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={importGuestChat} disabled={busy} className="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white hover:bg-green-800 disabled:opacity-50">Yes, save and continue</button>
        <button type="button" onClick={skipGuestChat} disabled={busy} className="rounded-lg border border-green-700 px-4 py-2 font-semibold text-green-900 hover:bg-white disabled:opacity-50">No, use my account chat</button>
      </div>
    </div>}
    {user && !needsImport && !saveEnabled && messages.length > 0 && <div className="mt-4 rounded-xl border border-green-200 bg-white p-4">
      <p className="text-sm text-gray-700">This conversation is not saved to your account yet.</p>
      <button type="button" onClick={enableSaving} disabled={busy} className="mt-2 inline-flex items-center gap-2 rounded-lg border border-green-700 px-4 py-2 text-sm font-semibold text-green-900 transition-colors hover:bg-green-50 disabled:opacity-50"><Save size={16} aria-hidden="true"/> Save chat to account</button>
    </div>}
    <section className="mt-5 rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex min-h-56 flex-col gap-4" aria-live="polite">
        {loadingChat && <p className="text-gray-500">Loading your saved conversation...</p>}
        {!loadingChat && messages.length === 0 && <p className="text-gray-500">Try: “How can I prepare my cat for a vet visit?”</p>}
        {messages.map((m, i) => <div key={`${i}-${m.role}`} className={`rounded-2xl p-4 ${m.role === 'assistant' ? 'bg-green-50' : 'bg-gray-100'}`}>
          <p className="text-xs font-bold uppercase tracking-wide text-gray-500">{m.role === 'user' ? 'You' : 'VetCare AI'}</p>
          <p className="mt-2 whitespace-pre-wrap break-words text-gray-800">{m.text}</p>
        </div>)}
        {busy && <p role="status" className="text-sm text-green-800">Working...</p>}
      </div>
      {(isEmergencyQuestion || serverWarning) && <p role="alert" className="mt-4 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-900">Possible emergency warning sign. Contact an emergency veterinarian immediately; do not wait for the AI response.</p>}
      <form className="mt-5 space-y-3" onSubmit={handleSubmit}>
        <label htmlFor="assistant-question" className="font-semibold text-green-900">Your question</label>
        <textarea id="assistant-question" rows={3} maxLength={600} value={question} disabled={busy || loadingChat} onChange={event => { setQuestion(event.target.value); setServerWarning(false); }}
          placeholder="Ask about dog or cat care, symptoms to discuss with a vet, or preparing for an appointment..." className="w-full rounded-xl border border-gray-300 p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-700" />
        <label className="flex items-start gap-3 text-sm text-gray-700">
          <input type="checkbox" className="mt-1" checked={consent} onChange={event => setConsent(event.target.checked)}/>
          <span>I consent to sending my demo messages to Google's Gemini API. The free tier may use data to improve its services; I will not submit private or sensitive information.</span>
        </label>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
        <button type="submit" disabled={!question.trim() || !consent || busy || loadingChat}
          className="w-full rounded-xl bg-green-700 px-6 py-4 font-bold text-white transition-colors hover:bg-green-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-700 disabled:opacity-50">
          {busy ? 'Working...' : 'Send Question'}
        </button>
      </form>
      {messages.length > 0 && <button type="button" onClick={clearConversation} disabled={busy || loadingChat}
        className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-red-700 hover:underline disabled:opacity-50"><Trash2 size={15} aria-hidden="true"/> Clear conversation</button>}
    </section>
    <a href="https://www.google.com/maps/search/?api=1&query=veterinary+clinics" target="_blank" rel="noopener noreferrer"
      className="mt-5 inline-flex items-center gap-2 rounded-xl border border-green-700 px-4 py-3 font-semibold text-green-900 transition-colors hover:bg-green-50">
      <Stethoscope size={19} aria-hidden="true"/> Find a real veterinary clinic
    </a>
    <p className="mt-3 text-xs text-gray-500">Guest messages remain in this tab only. Saved account chat is separate from Health History. Vet consultations are handled by independent clinics.</p>
  </main>;
}
