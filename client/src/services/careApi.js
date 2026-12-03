import { apiRequest } from './api';
export const listCare = (kind, signal, petId) => apiRequest(`/api/care/${kind}${petId ? `?pet=${encodeURIComponent(petId)}` : ''}`, { signal });
export const saveCare = (kind, record, id) => apiRequest(`/api/care/${kind}${id ? `/${encodeURIComponent(id)}` : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(record) });
export const deleteCare = (kind, id) => apiRequest(`/api/care/${kind}/${encodeURIComponent(id)}`, { method: 'DELETE' });
export function treatmentStatus(record, today = new Date()) {
  if (!record.nextDueDate || record.nextDueCompleted) return 'Completed';
  const local = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const [y,m,d] = record.nextDueDate.split('-').map(Number);
  const days = Math.round((Date.UTC(y,m-1,d) - Date.UTC(local.getFullYear(),local.getMonth(),local.getDate())) / 86400000);
  return days < 0 ? 'Overdue' : days <= 30 ? 'Due Soon' : 'Upcoming';
}

export const callLink = phone => `tel:${phone.replace(/[^\d+]/g, '')}`;
