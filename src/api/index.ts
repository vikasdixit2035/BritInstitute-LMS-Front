import { API_URL } from '../config/api';
import type { PlaybackAcknowledgement, PlaybackEvent } from '../utils/recordingHeartbeat';
import axios from 'axios';


const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Auto-attach token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('brit_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auth
export const authApi = {
  requestPasswordReset: (username: string) => api.post('/auth/forgot-password', { username }),
  resetPassword: (username: string, otp: string, newPassword: string) =>
    api.post('/auth/reset-password', { username, otp, newPassword }),
  login: (username: string, password: string) =>
    api.post('/auth/login', { username, password }),
  getMe: () => api.get('/auth/me'),
  getSessionConfig: () => api.get('/auth/session-config'),
  heartbeat: () => api.post('/auth/heartbeat'),
  changePassword: (data: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
    api.put('/auth/password', data),
  logout: (reason: 'manual' | 'inactivity' = 'manual') => api.post('/auth/logout', { reason }),
};

// Admin
export const adminApi = {
  // Users
  getUsers: (search?: string) => api.get('/admin/users', { params: search ? { search } : undefined }),
  createUser: (data: object) => api.post('/admin/users', data),
  updateUser: (id: string, data: object) => api.put(`/admin/users/${id}`, data),
  deleteUser: (id: string) => api.delete(`/admin/users/${id}`),
  getTeachers: () => api.get('/admin/teachers'),
  // Courses
  getCourses: () => api.get('/admin/courses'),
  createCourse: (data: object) => api.post('/admin/courses', data),
  updateCourse: (id: string, data: object) => api.put(`/admin/courses/${id}`, data),
  deleteCourse: (id: string) => api.delete(`/admin/courses/${id}`),
  // Stats
  getStats: () => api.get('/admin/stats'),
  getActivity: () => api.get('/admin/activity'),
  getStudentClassReport: (studentId: string) =>
  api.get(`/admin/students/${encodeURIComponent(studentId)}/class-report`),
};

export const superAdminApi = {
  getStats: () => api.get('/superadmin/stats'),
  getEngagement: (params: object, signal?: AbortSignal) => api.get('/superadmin/engagement', { params, signal }),
  getEngagementSummary: () => api.get('/superadmin/engagement/summary'),
  getEngagementDetails: (studentId: string) => api.get(`/superadmin/engagement/students/${studentId}`),
  exportEngagement: (params: object) => api.get('/superadmin/engagement/export', { params, responseType: 'blob' }),
  verifyMentoringAttendance: (bookingId: string, attendedAt: string) =>
    api.put(`/superadmin/engagement/mentoring/${bookingId}`, { attendedAt }),

  getTeachers: () => api.get('/superadmin/teachers'),

  createTeacher: (data: object) =>
    api.post('/superadmin/teachers', data),

  updateTeacher: (id: string, data: object) =>
    api.put(`/superadmin/teachers/${id}`, data),

  deleteTeacher: (id: string) =>
    api.delete(`/superadmin/teachers/${id}`),

  getAttendanceReconciliation: (params: { page: number; batch: string }, signal?: AbortSignal) =>
    api.get('/superadmin/attendance-reconciliation', { params, signal }),
  getAttendanceCases: (classId: string, signal?: AbortSignal) =>
    api.get(`/superadmin/attendance-reconciliation/${classId}`, { signal }),
  reconcileAttendance: (classId: string, decisions: { studentId: string; status: string; reason: string; evidence: string }[]) =>
    api.post(`/superadmin/attendance-reconciliation/${classId}`, { decisions }),
  getZoomAttendanceReview: (classId: string) => api.get(`/superadmin/live-classes/${classId}/attendance-review`),
  retryZoomAttendance: (classId: string) => api.post(`/superadmin/live-classes/${classId}/attendance-retry`),
  verifyZoomIdentity: (classId: string, data: { studentId: string; zoomName: string; zoomEmail?: string }) =>
    api.put(`/superadmin/live-classes/${classId}/zoom-identity`, data),

  updateStudentAttendance: (
    studentId: string,
    liveClassId: string,
    data: {
      status: 'present' | 'absent';
      reason: string;
    }
  ) =>
    api.patch(
      `/superadmin/students/${studentId}/attendance/${liveClassId}`,
      data
    ),
};

// Live Classes
export const liveClassApi = {
  getAll: () => api.get('/live-classes'),
  getByBatch: (batchId: string) => api.get(`/live-classes/batch/${batchId}`),
  getMine: () => api.get('/live-classes/me'),
  getOngoing: () => api.get('/live-classes/ongoing'),
  create: (data: object) => api.post('/live-classes', data),
  update: (id: string, data: object) => api.put(`/live-classes/${id}`, data),
  start: (id: string) => api.patch(`/live-classes/${id}/start`),
  end: (id: string) => api.patch(`/live-classes/${id}/end`),
  delete: (id: string) => api.delete(`/live-classes/${id}`),
  attend: (id: string) => api.post(`/live-classes/${encodeURIComponent(id)}/attend`),
  getClassAttendance: (classId: string) => api.get(`/live-classes/attendance/class/${classId}`),
};

export const attendanceApi = {
  getRevision: async (studentId?: string, signal?: AbortSignal): Promise<string> => {
    const suffix = studentId ? `/${encodeURIComponent(studentId)}` : '';
    const { data } = await api.get(`/live-classes/attendance/revision${suffix}`, { signal, timeout: 8_000 });
    return data.attendanceRevision;
  },
};

// Recorded Lectures
export const recordedApi = {
  getAll: () => api.get('/recorded'),
  getByBatch: (batchId: string) => api.get(`/recorded/batch/${batchId}`),
  getMine: () => api.get('/recorded/me'),
  getStreamToken: (id: string) => api.post(`/recorded/${id}/stream-token`),
  create: (data: object) => api.post('/recorded', data),
  update: (id: string, data: object) => api.put(`/recorded/${id}`, data),
  delete: (id: string) => api.delete(`/recorded/${id}`),
  syncZoom: () => api.post('/recorded/sync-zoom'),
  updateProgress: (id: string, data: { watchDuration: number, isCompleted: boolean, playbackPosition?: number }) =>
    api.post(`/recorded/${id}/progress`, data),
  startPlayback: (id: string, takeOver = false) =>
    api.post(`/recorded/${id}/playback-session`, { takeOver }, { timeout: 8000 }),
  savePlayback: async (id: string, playbackToken: string, events: PlaybackEvent[], keepalive = false): Promise<PlaybackAcknowledgement> => {
    const path = `/recorded/${id}/progress`;
    const body = { playbackToken, events };
    if (!keepalive) return (await api.post(path, body, { timeout: 8000 })).data;
    const token = localStorage.getItem('brit_token');
    if (!token) throw new Error('Playback authentication expired');
    const result = await fetch(API_URL.replace(/\/$/, '') + path, {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    if (!result.ok) throw new Error('Unable to save the final playback interval');
    return result.json();
  },
};

export const foundationApi = {
  getAll: () => api.get('/foundation'),
  getStreamToken: (id: string) => api.post(`/foundation/${id}/stream-token`),
  create: (data: object) => api.post('/foundation', data),
  update: (id: string, data: object) => api.put(`/foundation/${id}`, data),
  delete: (id: string) => api.delete(`/foundation/${id}`),
};

export const studyMaterialApi = {
  getAll: (batch?: string) => api.get('/study-materials', { params: batch ? { batch } : undefined }),
  create: (data: object) => api.post('/study-materials', data),
  update: (id: string, data: object) => api.put(`/study-materials/${id}`, data),
  delete: (id: string) => api.delete(`/study-materials/${id}`),
};

export const projectApi = {
  getAll: (batch?: string) => api.get('/projects', { params: batch ? { batch } : undefined }),
  create: (data: FormData) => api.post('/projects', data),
  update: (id: string, data: FormData) => api.put(`/projects/${id}`, data),
  delete: (id: string) => api.delete(`/projects/${id}`),
  download: (id: string) => api.get(`/projects/${id}/download`, { responseType: 'blob' }),
};

export type ResourceCollection = 'study-materials' | 'projects';

export interface ResourceAccess {
  firstOpenedAt: string | null;
  firstDownloadedAt: string | null;
}

export interface LearnerResourceAccess extends ResourceAccess {
  _id: string;
  name: string;
  username: string;
}

export const resourceAccessApi = {
  open: (collection: ResourceCollection, id: string) =>
    api.post<{ access: ResourceAccess }>(`/${collection}/${id}/access`),
  report: (collection: ResourceCollection, id: string) =>
    api.get<{ learners: LearnerResourceAccess[] }>(`/${collection}/${id}/access`),
};

// Assignments
export const assignmentApi = {
  getAll: (batch?: string) => api.get('/assignments', { params: batch ? { batch } : undefined }),
  getByBatch: (batchId: string) => api.get(`/assignments/batch/${batchId}`),
  getMine: () => api.get('/assignments/me'),
  create: (data: object) => api.post('/assignments', data),
  update: (id: string, data: object) => api.put(`/assignments/${id}`, data),
  delete: (id: string) => api.delete(`/assignments/${id}`),
  submit: (id: string, data: object) => api.post(`/assignments/${id}/submit`, data),
  getSubmissions: (id: string, search?: string) => api.get(`/assignments/${id}/submissions`, { params: search ? { search } : undefined }),
};

// Batches
export const batchApi = {
  getAll: () => api.get('/admin/batches'),
  getOne: (id: string) => api.get(`/admin/batches/${id}`),
  create: (data: object) => api.post('/admin/batches', data),
  update: (id: string, data: object) => api.put(`/admin/batches/${id}`, data),
  delete: (id: string, pin: string) => api.delete(`/admin/batches/${id}`, { data: { pin } }),
  addStudent: (batchId: string, studentId: string) =>
    api.post(`/admin/batches/${batchId}/students`, { studentId }),
  transferStudent: (batchId: string, studentId: string, targetBatchId: string) =>
    api.post(`/admin/batches/${batchId}/students/transfer`, { studentId, targetBatchId }),
  removeStudent: (batchId: string, studentId: string) =>
    api.delete(`/admin/batches/${batchId}/students/${studentId}`),
  getFormerStudents: (batchId: string) => api.get(`/admin/batches/${batchId}/students/former`),
  getStudentReport: (batchId: string, studentId: string) =>
    api.get(`/admin/batches/${batchId}/students/${studentId}/report`),
};

// Sessions (One-to-One)
export const sessionApi = {
  getAll: () => api.get('/sessions/me'),
  getMentors: () => api.get('/sessions/mentors'),
  getAvailability: (mentorId: string, date: string) =>
    api.get(`/sessions/mentors/${mentorId}/availability`, { params: { date } }),
  create: (data: object) => api.post('/sessions', data),
  reschedule: (id: string, data: object) => api.patch(`/sessions/${id}/reschedule`, data),
  cancel: (id: string) => api.patch(`/sessions/${id}/cancel`),
  submitFeedback: (
  id: string,
  data: {
    rating: number;
    queryResolved: 'yes' | 'partially' | 'no';
    comment: string;
  }
) => api.post(`/sessions/${id}/feedback`, data),
  // Admin methods
  adminGetAll: () => api.get('/sessions/admin'),
  adminUpdate: (id: string, data: object) => api.patch(`/sessions/admin/${id}`, data),
};

export const curriculumApi = {
  getDefaults: (includeArchived = false) => api.get('/curriculums/defaults', { params: includeArchived ? { includeArchived: true } : undefined }),
  createDefault: (data: object) => api.post('/curriculums/defaults', data),
  updateDefault: (id: string, data: object) => api.put(`/curriculums/defaults/${id}`, data),
  duplicateDefault: (id: string) => api.post(`/curriculums/defaults/${id}/duplicate`),
  archiveDefault: (id: string) => api.patch(`/curriculums/defaults/${id}/archive`),
  deleteDefault: (id: string) => api.delete(`/curriculums/defaults/${id}`),
  getByBatch: (batchId: string) => api.get(`/curriculums/batch/${batchId}`),
  assignTemplate: (batchId: string, data: object) => api.put(`/curriculums/batch/${batchId}/assign-template`, data),
  updateByBatch: (batchId: string, data: object) => api.put(`/curriculums/batch/${batchId}`, data),
  getMine: () => api.get('/curriculums/me'),
};

export const studentPortalApi = {
  getSummary: () => api.get('/student-portal/summary'),
  createStudyPlan: (data: { prompt: string }) => api.post('/student-portal/study-plan', data),
  requestCertificate: () => api.post('/student-portal/certificate-request'),
};

export const placementDriveApi = {
  downloadResume: (id: string) => api.get<Blob>(`/placement-drive/resume/${encodeURIComponent(id)}`, { responseType: 'blob' }),
  getMine: () => api.get('/placement-drive/mine'),
  saveMine: (formData: FormData) =>
    api.post('/placement-drive/mine', formData, {
      headers: { 'Content-Type': undefined },
    }),
  getAllAdmin: () => api.get('/placement-drive/admin/all'),
  updateAdminReview: (
    id: string,
    data: { status: string; adminNotes: string; optimizedResumeUrl?: string }
  ) => api.patch(`/placement-drive/admin/${id}`, data),
};

export const chatbotAPI = {
  ask: (
    message: string,
    history: {
      role: 'user' | 'assistant';
      content: string;
    }[] = []
  ) =>
    api.post('/chatbot/ask', {
      message,
      history,
    }),
};

export default api;
