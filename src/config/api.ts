export const API_URL = (import.meta.env.VITE_API_URL?.trim() ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5001/api')).replace(/\/$/, '');
