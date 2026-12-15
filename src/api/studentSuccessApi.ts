import api from './index';
import { API_URL } from '../config/api';

export interface StudentSuccessStory {
  id: string;
  name: string;
  role: string;
  company: string;
  course: string;
  order: number;
  consentApproved: boolean;
  published: boolean;
  hasPhoto: boolean;
}

export interface PublicStudentSuccess {
  id: string;
  name: string;
  role: string;
  company: string;
  course: string;
  photo?: string;
}

export const studentSuccessApi = {
  getAll: () =>
    api.get('/student-success'),

  create: (data: FormData) =>
    api.post('/student-success', data, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    }),

  update: (id: string, data: FormData) =>
    api.put(`/student-success/${id}`, data, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    }),

  remove: (id: string) =>
    api.delete(`/student-success/${id}`),

  getPublic: async (
    signal?: AbortSignal
  ): Promise<PublicStudentSuccess[]> => {
    const response = await fetch(
      `${API_URL}/student-success/public`,
      { signal, cache: 'no-store' }
    );

    if (!response.ok) {
      throw new Error('Unable to load student stories.');
    }

    const result = await response.json();

    if (!Array.isArray(result.data)) {
      throw new Error('Invalid student stories response.');
    }

    return result.data;
  },

  photoUrl: (path: string) =>
    `${API_URL}${path}`,
};
