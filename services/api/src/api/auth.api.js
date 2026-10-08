import { http } from './http';

export const authApi = {
  login: async (email, password) => (await http.post('/auth/login', { email, password })).data,
  me: async () => (await http.get('/auth/me')).data,
  logout: async () => (await http.post('/auth/logout')).data,
};
