// Guest history is private to the current browser tab. It does not sync between devices.
const KEY = 'vetcare-guest-ai-chat-v1';

export function getGuestChat() {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) || '[]');
    if (!Array.isArray(value)) return [];
    return value.slice(-30).filter(m =>
      m && ['user', 'assistant'].includes(m.role) && typeof m.text === 'string' &&
      m.text.length <= (m.role === 'user' ? 600 : 5000));
  } catch { return []; }
}
export function saveGuestChat(messages) {
  try { sessionStorage.setItem(KEY, JSON.stringify(messages.slice(-30))); } catch { /* optional storage */ }
}
export function clearGuestChat() {
  try { sessionStorage.removeItem(KEY); } catch { /* optional storage */ }
}
export function hasGuestChat() { return getGuestChat().length > 0; }
