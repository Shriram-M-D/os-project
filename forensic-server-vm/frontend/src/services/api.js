import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000
});

export const fetchSummary = async () => {
  const response = await api.get('/api/summary');
  return response.data;
};

export const fetchIncidents = async (limit = 1000, filters = {}) => {
  const params = { limit, ...filters };
  const response = await api.get('/api/incidents', { params });
  return response.data;
};

export const fetchTimeline = async () => {
  const response = await api.get('/api/timeline');
  return response.data;
};

export const fetchHeatmap = async () => {
  const response = await api.get('/api/heatmap');
  return response.data;
};

export const fetchEvents = async (limit = 500, filters = {}) => {
  const params = { limit, ...filters };
  const response = await api.get('/api/events', { params });
  return response.data;
};

export const fetchSnapshots = async (limit = 100, filters = {}) => {
  const params = { limit, ...filters };
  const response = await api.get('/api/snapshots', { params });
  return response.data;
};

export const fetchStats = async () => {
  const response = await api.get('/api/stats');
  return response.data;
};

export default api;
