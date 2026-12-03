import { apiRequest } from './api';
const url = id => `/api/pets/${encodeURIComponent(id)}/journal`;
export const listPetJournal = (petId, signal) => apiRequest(url(petId), { signal });
export const savePetJournal = (petId, data, entryId) => apiRequest(`${url(petId)}${entryId ? `/${encodeURIComponent(entryId)}` : ''}`, { method: entryId ? 'PUT' : 'POST', body: JSON.stringify(data) });
export const deletePetJournal = (petId, entryId) => apiRequest(`${url(petId)}/${encodeURIComponent(entryId)}`, { method: 'DELETE' });
