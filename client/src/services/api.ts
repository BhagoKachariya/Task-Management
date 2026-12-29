import axios from 'axios';
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
export const errorMessage = (e: unknown) =>
  (axios.isAxiosError(e) && e.response?.data?.message) || 'Cannot reach the server. Try again.';
