import { API_URL } from '../config/api';

export async function tutor<T>(
  path: string,
  method = 'GET',
  data?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(API_URL + '/ai-assistant' + path, {
    method,
    signal,
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + localStorage.getItem('brit_token'),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || 'Tutor unavailable.');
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
  batches: Named[];
  enabled: boolean;
  remaining: number;
  modes: string[];
};
