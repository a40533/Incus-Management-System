import axios from "axios";
import { API_BASE_URL } from "./constants";
import Cookies from "js-cookie";

const apiInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

apiInstance.interceptors.request.use(
  (config) => {
    // Get auth token from cookies (matching auth.js implementation)
    const accessToken = Cookies.get('access_token');
    if (accessToken) {
      config.headers['Authorization'] = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
apiInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        const refreshToken = Cookies.get('refresh_token');
        if (refreshToken) {
          const response = await axios.post(`${API_BASE_URL}user/token/refresh/`, {
            refresh: refreshToken
          });
          
          const { access } = response.data;
          const isDevelopment = import.meta.env.DEV;
          const isSecure = !isDevelopment && window.location.protocol === 'https:';
          
          Cookies.set('access_token', access, { 
            expires: 1, 
            secure: isSecure,
            sameSite: 'Lax',
            path: '/'
          });
          
          // Retry the original request with new token
          originalRequest.headers['Authorization'] = `Bearer ${access}`;
          return apiInstance(originalRequest);
        }
      } catch (refreshError) {
        // If refresh fails, redirect to login
        console.error("Token refresh failed in interceptor:", refreshError);
        Cookies.remove('access_token', { path: '/' });
        Cookies.remove('refresh_token', { path: '/' });
        
        // Clear any auth state
        if (window.useAuthStore) {
          window.useAuthStore.getState().clearUser();
        }
        
        // Only redirect if not already on login page
        if (!window.location.pathname.includes('/login')) {
          window.location.href = '/login';
        }
        return Promise.reject(refreshError);
      }
    }
    
    return Promise.reject(error);
  }
);

// --- Instance Management API Functions ---

// == INSTANCES ==
export const getInstances = () => apiInstance.get('/instances/');
export const getInstanceDetails = (id) => apiInstance.get(`/instances/${id}/`);
export const createInstance = (data) => apiInstance.post('/instances/', data);
export const updateInstance = (id, data) => apiInstance.put(`/instances/${id}/`, data);
export const patchInstance = (id, data) => apiInstance.patch(`/instances/${id}/`, data);
export const deleteInstance = (id) => apiInstance.delete(`/instances/${id}/`);

// Instance Actions
export const startInstance = (id) => apiInstance.post(`/instances/${id}/start/`);
export const stopInstance = (id) => apiInstance.post(`/instances/${id}/stop/`);
export const restartInstance = (id) => apiInstance.post(`/instances/${id}/restart/`);
export const updateInstanceStatus = (id, data) => apiInstance.post(`/instances/${id}/update_status/`, data);
export const updateInstanceResources = (id, data) => apiInstance.post(`/instances/${id}/update_resources/`, data);

// Package Management
export const installPackages = (id, data) => apiInstance.post(`/instances/${id}/install_packages/`, data);
export const executeCommand = (id, data) => apiInstance.post(`/instances/${id}/execute_command/`, data);

// Terminal Access
export const getTerminalInfo = (id) => apiInstance.get(`/instances/${id}/terminal/`);
export const terminalOperation = (id, data) => apiInstance.post(`/instances/${id}/terminal/`, data);

// Custom Endpoints
export const getMyInstances = () => apiInstance.get('/instances/my_instances/');
export const refreshInstanceResources = () => apiInstance.post('/instances/refresh_resources/');
export const refreshInstanceNetworkInfo = () => apiInstance.post('/instances/refresh_network_info/');
export const getDashboardStats = () => apiInstance.get('/instances/dashboard_stats/');
export const searchInstances = (query) => apiInstance.get(`/instances/search/?q=${encodeURIComponent(query)}`);

// == INSTANCE EVENTS ==
export const getInstanceEvents = () => apiInstance.get('/instance-events/');
export const getInstanceEventsByInstance = (instanceId) => apiInstance.get(`/instance-events/instance_events/?instance_id=${instanceId}`);

// == INSTANCE RESOURCE USAGE ==
export const getInstanceResourceUsage = () => apiInstance.get('/instance-resource-usage/');
export const getInstanceResourceUsageByInstance = (instanceId) => apiInstance.get(`/instance-resource-usage/instance_usage/?instance_id=${instanceId}`);
export const getRecentResourceUsage = (hours = 24) => apiInstance.get(`/instance-resource-usage/recent_usage/?hours=${hours}`);

// == LEGACY INCUS API FUNCTIONS (keeping for backward compatibility) ==
export const createBulkInstances = (data) => apiInstance.post('/instances/bulk_create/', data);

// == PROFILES ==
// Note: These use the ViewSet endpoints at /api/profiles/
export const getProfiles = () => apiInstance.get('/profiles/');
export const getProfileDetails = (id) => apiInstance.get(`/profiles/${id}/`);
export const createProfile = (data) => apiInstance.post('/profiles/', data);
export const updateProfile = (id, data) => apiInstance.put(`/profiles/${id}/`, data);
export const deleteProfile = (id) => apiInstance.delete(`/profiles/${id}/`);

// == NETWORKS ==
export const getNetworks = () => apiInstance.get('/networks/');
export const getNetworkDetails = (id) => apiInstance.get(`/networks/${id}/`);
export const createNetwork = (data) => apiInstance.post('/networks/', data);
export const updateNetwork = (id, data) => apiInstance.put(`/networks/${id}/`, data);
export const deleteNetwork = (id) => apiInstance.delete(`/networks/${id}/`);

// == USER PROFILE ==
export const getUserProfile = () => apiInstance.get('/user/profile/');
export const updateUserProfile = (data) => apiInstance.put('/user/profile/', data);

export default apiInstance;
