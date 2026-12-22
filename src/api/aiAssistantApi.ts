import { API_URL } from '../config/api';

export class TutorSessionError extends Error {}

export async function tutorPreview() {
  const response = await fetch(API_URL + '/auth/session-config', { cache: 'no-store' });
  if (!response.ok) throw new Error('Cannot verify the LMS session. Please reconnect.');
  const config = await response.json().catch(() => null);
  if (config?.success !== true) throw new Error('Cannot verify the LMS session. Please reconnect.');
  return config.readOnlyPreview === true;
}

export async function tutor<T>(
  path: string,
  method = 'GET',
  data?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const token = localStorage.getItem('brit_token');
  if (!token) throw new TutorSessionError('Please sign in to use the tutor.');
  const response = await fetch(API_URL + '/ai-assistant' + path, {
    method,
    signal,
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  if (response.status === 401) throw new TutorSessionError('Your session has expired. Please sign in again.');
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    if (typeof result?.message === 'string') throw new Error(result.message);
    throw new Error(
      response.status === 403 ? 'Access restricted for this account.' : 'Tutor unavailable. Please retry.',
    );
  }
  if (!result || typeof result !== 'object') throw new Error('Unexpected tutor response. Please retry.');
  return result;
}
export type Named = { _id: string; name: string; course?: string };
export type Source = { title: string; text: string };
export type Turn = {
  _id: string;
  mode: string;
  question: string;
  answer: string;
  sources: string[];
  feedback?: boolean;
};
export type Chat = { _id: string; batch: string; title: string; turns: Turn[] };
export type Dashboard = {
  history: Chat[];
  batches: (Named & { courseTitle: string; topics: string[] })[];
  enabled: boolean;
  remaining: number;
  modes: string[];
};
