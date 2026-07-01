import { storage } from '@/src/utils/storage';

const BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const TOKEN_KEY = 'plc_session_token';

async function getToken(): Promise<string | null> {
  return (await storage.secureGet<string>(TOKEN_KEY, '')) || null;
}

export async function setToken(token: string) {
  await storage.secureSet(TOKEN_KEY, token);
}

export async function clearToken() {
  await storage.secureRemove(TOKEN_KEY);
}

async function request<T = any>(
  path: string,
  options: { method?: string; body?: any; auth?: boolean } = {},
): Promise<T> {
  const { method = 'GET', body, auth = true } = options;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${BASE_URL}/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status}: ${text}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// --- Auth ---
export const api = {
  // Auth
  createSession: (session_id: string) =>
    request<{ session_token: string; user: any }>('/auth/session', {
      method: 'POST',
      body: { session_id },
      auth: false,
    }),
  me: () => request<any>('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),

  // Pets
  listPets: () => request<any[]>('/pets'),
  createPet: (data: any) => request<any>('/pets', { method: 'POST', body: data }),
  getPet: (id: string) => request<any>(`/pets/${id}`),
  updatePet: (id: string, data: any) => request<any>(`/pets/${id}`, { method: 'PUT', body: data }),
  deletePet: (id: string) => request(`/pets/${id}`, { method: 'DELETE' }),

  // Diary
  listDiary: (petId: string) => request<any[]>(`/pets/${petId}/diary`),
  createDiary: (petId: string, data: any) =>
    request<any>(`/pets/${petId}/diary`, { method: 'POST', body: data }),
  deleteDiary: (id: string) => request(`/diary/${id}`, { method: 'DELETE' }),

  // Reminders
  listReminders: (petId: string) => request<any[]>(`/pets/${petId}/reminders`),
  upcomingReminders: () => request<any[]>('/reminders/upcoming'),
  createReminder: (petId: string, data: any) =>
    request<any>(`/pets/${petId}/reminders`, { method: 'POST', body: data }),
  toggleReminder: (id: string) => request<any>(`/reminders/${id}/toggle`, { method: 'PATCH' }),
  deleteReminder: (id: string) => request(`/reminders/${id}`, { method: 'DELETE' }),

  // Vet visits
  listVisits: (petId: string) => request<any[]>(`/pets/${petId}/visits`),
  createVisit: (petId: string, data: any) =>
    request<any>(`/pets/${petId}/visits`, { method: 'POST', body: data }),

  // Chat
  chat: (session_id: string, message: string, pet_id?: string) =>
    request<{ reply: string }>('/chat', {
      method: 'POST',
      body: { session_id, message, pet_id },
    }),
  chatHistory: (session_id: string) =>
    request<{ role: string; content: string; created_at: string }[]>(`/chat/${session_id}/history`),
};
