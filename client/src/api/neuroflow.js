import api from './http.js';
const data = (request) => request.then((response) => response.data);
export const authApi = { register: (payload) => data(api.post('/auth/register', payload)), login: (payload) => data(api.post('/auth/login', payload)), me: () => data(api.get('/auth/me')) };
export const workspaceApi = { list: () => data(api.get('/workspaces')), get: (id) => data(api.get(`/workspaces/${id}`)), create: (payload) => data(api.post('/workspaces', payload)), update: (id, payload) => data(api.patch(`/workspaces/${id}`, payload)), remove: (id) => data(api.delete(`/workspaces/${id}`)) };
export const documentApi = { list: (workspaceId) => data(api.get(`/workspaces/${workspaceId}/documents`)), upload: (workspaceId, file) => { const form = new FormData(); form.append('file', file); return data(api.post(`/workspaces/${workspaceId}/documents/upload`, form)); } };
export const chatApi = { list: (workspaceId) => data(api.get(`/workspaces/${workspaceId}/chat`)), messages: (workspaceId, threadId) => data(api.get(`/workspaces/${workspaceId}/chat/${threadId}/messages`)), send: (workspaceId, payload) => data(api.post(`/workspaces/${workspaceId}/chat`, payload)) };
export const runApi = { list: (workspaceId) => data(api.get(`/workspaces/${workspaceId}/runs`)), create: (workspaceId, type, payload) => data(api.post(`/workspaces/${workspaceId}/runs/${type}`, payload)) };
