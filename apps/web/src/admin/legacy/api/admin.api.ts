// @ts-nocheck
import { http } from './http';

const get = async (url, params) => (await http.get(url, { params })).data;
const post = async (url, body, config) => (await http.post(url, body, config)).data;
const patch = async (url, body) => (await http.patch(url, body)).data;
const put = async (url, body) => (await http.put(url, body)).data;
const del = async (url) => (await http.delete(url)).data;

export const adminApi = {
  dashboard: () => get('/admin/dashboard'),

  users: {
    list: (params) => get('/admin/users', params),
    one: (id) => get(`/admin/users/${id}`),
    update: (id, body) => patch(`/admin/users/${id}`, body),
    remove: (id) => del(`/admin/users/${id}`),
    restore: (id) => patch(`/admin/users/${id}/restore`, {}),
    unlock: (id) => patch(`/admin/users/${id}/unlock`, {}),
  },

  perfumes: {
    list: (params) => get('/admin/perfumes', params),
    one: (id) => get(`/admin/perfumes/${id}`),
    create: (body) => post('/admin/perfumes', body),
    update: (id, body) => patch(`/admin/perfumes/${id}`, body),
    activate: (id) => patch(`/admin/perfumes/${id}/activate`, {}),
    deactivate: (id) => patch(`/admin/perfumes/${id}/deactivate`, {}),
    uploadImage: async (id, file) => {
      const form = new FormData();
      form.append('file', file);
      return post(`/admin/perfumes/${id}/image`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    removeImage: (id) => del(`/admin/perfumes/${id}/image`),
  },

  bins: {
    list: (params) => get('/admin/bins', params),
    one: (id) => get(`/admin/bins/${id}`),
    create: (body) => post('/admin/bins', body),
    update: (id, body) => patch(`/admin/bins/${id}`, body),
    assign: (id, perfumeId) => patch(`/admin/bins/${id}/perfume`, { perfumeId }),
    unassign: (id) => patch(`/admin/bins/${id}/perfume/unassign`, {}),
  },

  inventory: {
    list: (params) => get('/admin/inventory', params),
    movements: (params) => get('/admin/inventory/movements', params),
    bin: (binId) => get(`/admin/inventory/bins/${binId}`),
    restock: (binId, body) => post(`/admin/inventory/bins/${binId}/restock`, body),
    reserve: (binId, body) => post(`/admin/inventory/bins/${binId}/reserve`, body),
    release: (binId, body) => post(`/admin/inventory/bins/${binId}/release`, body),
    pick: (binId, body) => post(`/admin/inventory/bins/${binId}/pick`, body),
    adjust: (binId, body) => patch(`/admin/inventory/bins/${binId}/adjust`, body),
  },

  orders: {
    list: (params) => get('/admin/orders', params),
    one: (id) => get(`/admin/orders/${id}`),
    status: (id, status) => patch(`/admin/orders/${id}/status`, { status }),
  },

  payments: {
    list: (params) => get('/admin/payments', params),
    events: (params) => get('/admin/payments/events', params),
    one: (id) => get(`/admin/payments/${id}`),
  },

  qrCodes: {
    list: (params) => get('/admin/qr-codes', params),
    one: (token) => get(`/admin/qr-codes/${token}`),
    assign: (token, orderId) => patch(`/admin/qr-codes/${token}/assign`, { orderId }),
    unassign: (token) => patch(`/admin/qr-codes/${token}/unassign`, {}),
    remove: (token) => del(`/admin/qr-codes/${encodeURIComponent(token)}`),
    removeBatch: (tokens) => post('/admin/qr-codes/batch/delete', { tokens }),
    generatePdf: async (body) =>
      http.post('/admin/qr-codes/batch/pdf', body, { responseType: 'blob' }),
  },

  hardwareJobs: {
    list: (params) => get('/admin/hardware-jobs', params),
    events: (params) => get('/admin/hardware-jobs/events', params),
    one: (id) => get(`/admin/hardware-jobs/${id}`),
    retry: (id) => patch(`/admin/hardware-jobs/${id}/retry`, {}),
    cancel: (id) => patch(`/admin/hardware-jobs/${id}/cancel`, {}),
  },

  aiModels: {
    list: (params) => get('/admin/ai-models', params),
    one: (id) => get(`/admin/ai-models/${id}`),
    create: (body) => post('/admin/ai-models', body),
    update: (id, body) => patch(`/admin/ai-models/${id}`, body),
    enable: (id) => patch(`/admin/ai-models/${id}/enable`, {}),
    disable: (id) => patch(`/admin/ai-models/${id}/disable`, {}),
  },

  supportTickets: {
    list: (params) => get('/admin/support-tickets', params),
    one: (id) => get(`/admin/support-tickets/${id}`),
    status: (id, status) => patch(`/admin/support-tickets/${id}/status`, { status }),
    reply: (id, reply, resolve = false) => patch(`/admin/support-tickets/${id}/reply`, { reply, resolve }),
  },

  contactMessages: {
    list: (params) => get('/admin/contact-messages', params),
    one: (id) => get(`/admin/contact-messages/${id}`),
    status: (id, status) => patch(`/admin/contact-messages/${id}/status`, { status }),
    reply: (id, reply) => patch(`/admin/contact-messages/${id}/reply`, { reply }),
  },

  settings: {
    list: (params) => get('/admin/system-settings', params),
    one: (key) => get(`/admin/system-settings/${encodeURIComponent(key)}`),
    upsert: (key, body) => put(`/admin/system-settings/${encodeURIComponent(key)}`, body),
  },
};
