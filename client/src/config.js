// Environment-aware API configuration
const API_BASE = import.meta.env.VITE_API_URL || (window.location.hostname === 'localhost' ? '' : 'https://YOUR-RAILWAY-APP.railway.app');

export const API_URL = API_BASE ? `${API_BASE}/api` : '/api';
