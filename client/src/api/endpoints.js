import { apiClient } from './client.js';

export const authApi = {
  register: (payload) => apiClient.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data),
};

export const productsApi = {
  meta: (signal) => apiClient.get('/products/meta', { signal }).then((r) => r.data),
  list: (params, signal) => apiClient.get('/products', { params, signal }).then((r) => r.data),
  search: (params, signal) =>
    apiClient.get('/products/search', { params, signal }).then((r) => r.data),
  suggestions: (q, limit = 6, signal) =>
    apiClient.get('/products/suggestions', { params: { q, limit }, signal }).then((r) => r.data),
  getById: (id, signal) => apiClient.get(`/products/${id}`, { signal }).then((r) => r.data),
  create: (payload) => apiClient.post('/products', payload).then((r) => r.data),
  update: (id, payload) => apiClient.put(`/products/${id}`, payload).then((r) => r.data),
  remove: (id) => apiClient.delete(`/products/${id}`).then((r) => r.data),
};

export const cartApi = {
  get: () => apiClient.get('/cart').then((r) => r.data),
  add: (productId, quantity = 1) =>
    apiClient.post('/cart', { productId, quantity }).then((r) => r.data),
  update: (productId, quantity) =>
    apiClient.put(`/cart/${productId}`, { quantity }).then((r) => r.data),
  remove: (productId) => apiClient.delete(`/cart/${productId}`).then((r) => r.data),
};

export const performanceApi = {
  benchmark: (params, signal) =>
    apiClient.get('/performance/benchmark', { params, signal }).then((r) => r.data),
  queryStats: (params, signal) =>
    apiClient.get('/performance/query-stats', { params, signal }).then((r) => r.data),
};
