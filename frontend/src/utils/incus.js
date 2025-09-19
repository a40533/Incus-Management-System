import axios from './axios';

// Instance Management
export const listInstances = () => axios.get('/instances/');
export const getInstanceDetails = (name) => axios.get(`/instances/${name}/`);
export const createInstance = (data) => axios.post('/instances/', data);
export const bulkCreateInstances = (data) => axios.post('/instances/bulk/', data);
export const updateInstanceState = (name, action) => axios.put(`/instances/${name}/state/`, { action });
export const deleteInstance = (name) => axios.delete(`/instances/${name}/`);

// Profile Management
export const listProfiles = () => axios.get('/profiles/');
export const getProfileDetails = (name) => axios.get(`/profiles/${name}/`);
export const createProfile = (data) => axios.post('/profiles/', data);
export const updateProfile = (name, data) => axios.put(`/profiles/${name}/`, data);
export const deleteProfile = (name) => axios.delete(`/profiles/${name}/`); 