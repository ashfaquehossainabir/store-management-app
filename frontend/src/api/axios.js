import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

api.interceptors.request.use((config) => {
  // Lets the API count "today" by the store's clock rather than the server's.
  if (TIME_ZONE) config.headers['X-Timezone'] = TIME_ZONE;
  const token = localStorage.getItem('sf-token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('sf-token');
      localStorage.removeItem('sf-user');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export default api;
