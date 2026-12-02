import { apiRequest } from './api';

export async function loadSavedPetChat() {
  const response = await apiRequest('/api/pet-chat');
  return response.messages || [];
}
export function savePetChat(messages) {
  return apiRequest('/api/pet-chat', { method: 'PUT', body: JSON.stringify({ messages }) });
}
export function deleteSavedPetChat() {
  return apiRequest('/api/pet-chat', { method: 'DELETE' });
}
