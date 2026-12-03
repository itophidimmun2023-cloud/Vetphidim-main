import axios from 'axios';
import { auth } from '../config/firebase.js';

const baseURL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api`
  : '/api';

const MONGO_TOKEN_KEY = 'phidim-mongo-auth-token';

export const getMongoAccessToken = () => window.sessionStorage.getItem(MONGO_TOKEN_KEY);

export const setMongoAccessToken = (token) => {
  window.sessionStorage.setItem(MONGO_TOKEN_KEY, token);
};

export const clearMongoAccessToken = () => {
  window.sessionStorage.removeItem(MONGO_TOKEN_KEY);
};

const api = axios.create({
  baseURL,
  timeout: 20000,
});

api.interceptors.request.use(async (config) => {
  if (config.skipAuth) {
    delete config.skipAuth;
    return config;
  }

  const mongoToken = getMongoAccessToken();
  if (mongoToken) {
    config.headers.Authorization = `Bearer ${mongoToken}`;
  } else if (auth && auth.currentUser) {
    const token = await auth.currentUser.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected error occurred.';
    return Promise.reject({
      ...error,
      friendlyMessage: message,
      status: error.response?.status,
      data: error.response?.data,
    });
  }
);

export default api;
