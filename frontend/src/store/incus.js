/**
 * Incus Store - Centralized state management for Incus resources
 * 
 * Features implemented:
 * - Automatic UI updates when creating instances, networks, and profiles
 * - Optimistic updates for better UX (items appear immediately)
 * - Rate limiting to prevent API spam
 * - Caching with configurable timeout
 * - Event broadcasting for cross-component communication
 * - Debounced refresh functions to prevent rapid successive API calls
 * 
 * Usage:
 * - Instance creation: Automatically updates instances list via optimistic update
 * - Network creation: Broadcasts 'networkCreated' event + optimistic update
 * - Profile creation: Broadcasts 'profileCreated' event + optimistic update
 * - Components can listen to these events for automatic refresh
 */
import { create } from 'zustand';
import * as api from '../utils/axios';
import notificationService from '../services/notificationService';
import { apiRateLimiter } from '../utils/rateLimiter';

const useIncusStore = create((set, get) => ({
  // State
  instances: [],
  profiles: [],
  networks: [],
  instanceEvents: [],
  resourceUsage: [],
  selectedInstance: null,
  loading: false,
  error: null,
  searchQuery: '',
  
  // Cache timestamps to prevent too frequent API calls
  lastInstancesFetch: 0,
  lastProfilesFetch: 0,
  lastNetworksFetch: 0,
  lastEventsFetch: 0,
  cacheTimeout: 60000, // 1 minute cache timeout

  // Actions
  fetchInstances: async (force = false) => {
    const now = Date.now();
    const state = get();
    
    // Check if we have cached data and it's still fresh (unless forced)
    if (!force && state.instances.length > 0 && (now - state.lastInstancesFetch) < state.cacheTimeout) {
      return; // Use cached data
    }
    
    // Check rate limiting
    if (!apiRateLimiter.canMakeRequest()) {
      console.warn('API rate limit reached, using cached data');
      return;
    }
    
    set({ loading: true, error: null });
    try {
      apiRateLimiter.recordRequest();
      const response = await api.getInstances();
      // Ensure we have a valid array response to prevent UI errors
      const instances = Array.isArray(response.data) ? response.data : [];
      set({ instances, loading: false, lastInstancesFetch: now });
    } catch (error) {
      set({ error: 'Failed to fetch instances', loading: false, instances: [] });
      console.error('Error fetching instances:', error);
    }
  },

  fetchMyInstances: async (force = false) => {
    const now = Date.now();
    const state = get();
    
    // Check if we have cached data and it's still fresh (unless forced)
    if (!force && state.instances.length > 0 && (now - state.lastInstancesFetch) < state.cacheTimeout) {
      console.log('Using cached instances data');
      return; // Use cached data
    }
    
    // Check rate limiting
    if (!apiRateLimiter.canMakeRequest()) {
      console.warn('API rate limit reached, using cached data');
      return;
    }
    
    // Prevent rapid successive calls
    if (state.loading) {
      console.log('Already loading instances, skipping duplicate call');
      return;
    }

    set({ loading: true, error: null });
    try {
      apiRateLimiter.recordRequest();
      console.log('Fetching instances from API');
      const response = await api.getMyInstances();
      // Ensure we have a valid array response to prevent UI errors
      const instances = Array.isArray(response.data) ? response.data : [];
      set({ instances, loading: false, lastInstancesFetch: now });
    } catch (error) {
      set({ error: 'Failed to fetch your instances', loading: false, instances: [] });
      console.error('Error fetching instances:', error);
    }
  },

  fetchInstanceDetails: async (id) => {
    set({ loading: true, error: null });
    try {
      const response = await api.getInstanceDetails(id);
      set({ selectedInstance: response.data, loading: false });
      return response.data;
    } catch (error) {
      set({ error: 'Failed to fetch instance details', loading: false });
      console.error(error);
      throw error;
    }
  },

  createInstance: async (instanceData) => {
    set({ loading: true, error: null });
    try {
      const response = await api.createInstance(instanceData);
      const newInstance = response.data;
      set(state => ({
        instances: [newInstance, ...state.instances],
        loading: false,
        lastInstancesFetch: Date.now() // Update cache timestamp
      }));
      
      // Send notification about instance creation
      notificationService.createNotification({
        title: 'Instance Created',
        message: `Instance "${newInstance.name}" has been created successfully`,
        type: 'success',
        severity: 'info',
        instance: newInstance.name,
        metadata: {
          action: 'create',
          instance: newInstance,
          source: 'incus_store'
        },
        persistent: false
      });
      
      // Broadcast event to trigger UI updates globally
      window.dispatchEvent(new CustomEvent('instanceCreated', { 
        detail: { instance: newInstance } 
      }));
      
      return newInstance;
    } catch (error) {
      set({ error: 'Failed to create instance', loading: false });
      
      // Send error notification
      notificationService.createNotification({
        title: 'Instance Creation Failed',
        message: `Failed to create instance: ${error.message || 'Unknown error'}`,
        type: 'error',
        severity: 'error',
        metadata: {
          action: 'create',
          error: error.message,
          source: 'incus_store'
        },
        persistent: true
      });
      
      console.error(error);
      throw error;
    }
  },

  updateInstance: async (id, updateData) => {
    set({ loading: true, error: null });
    try {
      const response = await api.updateInstance(id, updateData);
      const updatedInstance = response.data;
      set(state => ({
        instances: state.instances.map(instance => 
          instance.id === id ? updatedInstance : instance
        ),
        selectedInstance: state.selectedInstance?.id === id ? updatedInstance : state.selectedInstance,
        loading: false
      }));
      return updatedInstance;
    } catch (error) {
      set({ error: 'Failed to update instance', loading: false });
      console.error(error);
      throw error;
    }
  },

  deleteInstance: async (id) => {
    set({ loading: true, error: null });
    try {
      // Get instance name before deletion
      const instanceToDelete = get().instances.find(instance => instance.id === id);
      const instanceName = instanceToDelete?.name || `instance-${id}`;
      
      await api.deleteInstance(id);
      set(state => ({
        instances: state.instances.filter(instance => instance.id !== id),
        selectedInstance: state.selectedInstance?.id === id ? null : state.selectedInstance,
        loading: false
      }));
      
      // Send notification about instance deletion
      notificationService.createNotification({
        title: 'Instance Deleted',
        message: `Instance "${instanceName}" has been deleted successfully`,
        type: 'info',
        severity: 'info',
        instance: instanceName,
        metadata: {
          action: 'delete',
          instanceId: id,
          source: 'incus_store'
        },
        persistent: false
      });
      
    } catch (error) {
      set({ error: 'Failed to delete instance', loading: false });
      
      // Send error notification
      notificationService.createNotification({
        title: 'Instance Deletion Failed',
        message: `Failed to delete instance: ${error.message || 'Unknown error'}`,
        type: 'error',
        severity: 'error',
        metadata: {
          action: 'delete',
          instanceId: id,
          error: error.message,
          source: 'incus_store'
        },
        persistent: true
      });
      
      console.error(error);
      throw error;
    }
  },

  startInstance: async (id) => {
    try {
      // Get instance name before starting
      const instance = get().instances.find(instance => instance.id === id);
      const instanceName = instance?.name || `instance-${id}`;
      
      const response = await api.startInstance(id);
      const updatedInstance = response.data;
      set(state => ({
        instances: state.instances.map(instance => 
          instance.id === id ? updatedInstance : instance
        ),
        selectedInstance: state.selectedInstance?.id === id ? updatedInstance : state.selectedInstance
      }));
      
      // Send notification about instance start
      notificationService.createNotification({
        title: 'Instance Started',
        message: `Instance "${instanceName}" has been started successfully`,
        type: 'success',
        severity: 'info',
        instance: instanceName,
        metadata: {
          action: 'start',
          instance: updatedInstance,
          source: 'incus_store'
        },
        persistent: false
      });
      
      return updatedInstance;
    } catch (error) {
      const instance = get().instances.find(instance => instance.id === id);
      const instanceName = instance?.name || `instance-${id}`;
      
      set({ error: 'Failed to start instance' });
      
      // Send error notification
      notificationService.createNotification({
        title: 'Instance Start Failed',
        message: `Failed to start instance "${instanceName}": ${error.message || 'Unknown error'}`,
        type: 'error',
        severity: 'error',
        instance: instanceName,
        metadata: {
          action: 'start',
          instanceId: id,
          error: error.message,
          source: 'incus_store'
        },
        persistent: true
      });
      
      console.error(error);
      throw error;
    }
  },

  stopInstance: async (id) => {
    try {
      // Get instance name before stopping
      const instance = get().instances.find(instance => instance.id === id);
      const instanceName = instance?.name || `instance-${id}`;
      
      const response = await api.stopInstance(id);
      const updatedInstance = response.data;
      set(state => ({
        instances: state.instances.map(instance => 
          instance.id === id ? updatedInstance : instance
        ),
        selectedInstance: state.selectedInstance?.id === id ? updatedInstance : state.selectedInstance
      }));
      
      // Send notification about instance stop
      notificationService.createNotification({
        title: 'Instance Stopped',
        message: `Instance "${instanceName}" has been stopped successfully`,
        type: 'info',
        severity: 'info',
        instance: instanceName,
        metadata: {
          action: 'stop',
          instance: updatedInstance,
          source: 'incus_store'
        },
        persistent: false
      });
      
      return updatedInstance;
    } catch (error) {
      const instance = get().instances.find(instance => instance.id === id);
      const instanceName = instance?.name || `instance-${id}`;
      
      set({ error: 'Failed to stop instance' });
      
      // Send error notification
      notificationService.createNotification({
        title: 'Instance Stop Failed',
        message: `Failed to stop instance "${instanceName}": ${error.message || 'Unknown error'}`,
        type: 'error',
        severity: 'error',
        instance: instanceName,
        metadata: {
          action: 'stop',
          instanceId: id,
          error: error.message,
          source: 'incus_store'
        },
        persistent: true
      });
      
      console.error(error);
      throw error;
    }
  },

  restartInstance: async (id) => {
    try {
      const response = await api.restartInstance(id);
      const updatedInstance = response.data;
      set(state => ({
        instances: state.instances.map(instance => 
          instance.id === id ? updatedInstance : instance
        ),
        selectedInstance: state.selectedInstance?.id === id ? updatedInstance : state.selectedInstance
      }));
      return updatedInstance;
    } catch (error) {
      set({ error: 'Failed to restart instance' });
      console.error(error);
      throw error;
    }
  },

  updateInstanceResources: async (id, resourceData) => {
    try {
      const response = await api.updateInstanceResources(id, resourceData);
      const updatedInstance = response.data;
      set(state => ({
        instances: state.instances.map(instance => 
          instance.id === id ? updatedInstance : instance
        ),
        selectedInstance: state.selectedInstance?.id === id ? updatedInstance : state.selectedInstance
      }));
      return updatedInstance;
    } catch (error) {
      set({ error: 'Failed to update instance resources' });
      console.error(error);
      throw error;
    }
  },

  searchInstances: async (query) => {
    if (!query.trim()) {
      get().fetchInstances();
      return;
    }
    
    set({ loading: true, error: null, searchQuery: query });
    try {
      const response = await api.searchInstances(query);
      set({ instances: response.data, loading: false });
    } catch (error) {
      set({ error: 'Failed to search instances', loading: false });
      console.error(error);
    }
  },

  fetchInstanceEvents: async (instanceId = null, force = false) => {
    const now = Date.now();
    const state = get();
    
    // Check if we have cached events and they're still fresh (unless forced)
    if (!force && state.instanceEvents.length > 0 && (now - state.lastEventsFetch) < state.cacheTimeout) {
      return; // Use cached data
    }
    
    set({ loading: true, error: null });
    try {
      let response;
      if (instanceId) {
        response = await api.getInstanceEventsByInstance(instanceId);
      } else {
        response = await api.getInstanceEvents();
      }
      set({ instanceEvents: response.data, loading: false, lastEventsFetch: now });
    } catch (error) {
      set({ error: 'Failed to fetch instance events', loading: false });
      console.error(error);
    }
  },

  fetchResourceUsage: async (instanceId = null, hours = 24) => {
    set({ loading: true, error: null });
    try {
      console.log("Fetching resource usage...", { instanceId, hours });
      let response;
      if (instanceId) {
        response = await api.getInstanceResourceUsageByInstance(instanceId);
      } else {
        // First try to refresh resources to get latest data
        try {
          await api.refreshInstanceResources();
        } catch (refreshError) {
          console.warn("Could not refresh resources:", refreshError);
        }
        
        // Then get recent usage
        response = await api.getRecentResourceUsage(hours);
      }
      console.log("Resource usage response:", response);
      set({ resourceUsage: response.data, loading: false });
    } catch (error) {
      console.error("Error fetching resource usage:", error);
      // Don't set error for resource usage since it's optional
      set({ resourceUsage: [], loading: false });
    }
  },

  refreshResources: async () => {
    try {
      const response = await api.refreshInstanceResources();
      console.log("Resources refreshed:", response.data);
      // Refresh instances to get updated resource data
      await get().fetchMyInstances(true);
      return response.data;
    } catch (error) {
      console.error("Error refreshing resources:", error);
      throw error;
    }
  },

  refreshNetworkInfo: async () => {
    try {
      const response = await api.refreshInstanceNetworkInfo();
      console.log("Network info refreshed:", response.data);
      // Refresh instances to get updated network data
      await get().fetchMyInstances(true);
      return response.data;
    } catch (error) {
      console.error("Error refreshing network info:", error);
      throw error;
    }
  },

  fetchDashboardStats: async () => {
    try {
      const response = await api.getDashboardStats();
      return response.data;
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      return null;
    }
  },

  setSelectedInstance: (instance) => {
    set({ selectedInstance: instance });
  },

  clearError: () => {
    set({ error: null });
  },

  clearSelectedInstance: () => {
    set({ selectedInstance: null });
  },

  // Legacy functions for backward compatibility
  fetchProfiles: async (force = false) => {
    const now = Date.now();
    const state = get();
    
    // Check if we have cached data and it's still fresh (unless forced)
    if (!force && state.profiles.length > 0 && (now - state.lastProfilesFetch) < state.cacheTimeout) {
      console.log('Using cached profiles data');
      return; // Use cached data
    }
    
    // Prevent rapid successive calls
    if (state.loading) {
      console.log('Already loading, skipping duplicate profile fetch');
      return;
    }
    
    set({ loading: true, error: null });
    try {
      console.log('Fetching profiles from API');
      const response = await api.getProfiles();
      const profiles = Array.isArray(response.data) ? response.data : 
                      Array.isArray(response.data.results) ? response.data.results : [];
      set({ profiles, loading: false, lastProfilesFetch: now });
    } catch (error) {
      set({ error: 'Failed to fetch profiles', loading: false });
      console.error(error);
    }
  },

  fetchNetworks: async (force = false) => {
    const now = Date.now();
    const state = get();
    
    // Check if we have cached data and it's still fresh (unless forced)
    if (!force && state.networks.length > 0 && (now - state.lastNetworksFetch) < state.cacheTimeout) {
      console.log('Using cached networks data');
      return; // Use cached data
    }
    
    // Prevent rapid successive calls
    if (state.loading) {
      console.log('Already loading, skipping duplicate network fetch');
      return;
    }
    
    set({ loading: true, error: null });
    try {
      console.log('Fetching networks from API');
      const response = await api.getNetworks();
      const networks = Array.isArray(response.data) ? response.data : 
                      Array.isArray(response.data.results) ? response.data.results : [];
      set({ networks, loading: false, lastNetworksFetch: now });
      
      // Broadcast event for components that need to refresh
      window.dispatchEvent(new CustomEvent('networksUpdated', { 
        detail: { networks } 
      }));
    } catch (error) {
      set({ error: 'Failed to fetch networks', loading: false });
      console.error(error);
    }
  },

  // Network management functions
  createNetwork: async (networkData) => {
    set({ loading: true, error: null });
    try {
      const response = await api.createNetwork(networkData);
      const newNetwork = response.data;
      set(state => ({
        networks: [newNetwork, ...state.networks],
        loading: false,
        lastNetworksFetch: Date.now()
      }));
      
      // Broadcast event for UI updates
      window.dispatchEvent(new CustomEvent('networkCreated', { 
        detail: { network: newNetwork } 
      }));
      
      return newNetwork;
    } catch (error) {
      set({ error: 'Failed to create network', loading: false });
      console.error(error);
      throw error;
    }
  },

  createProfile: async (profileData) => {
    set({ loading: true, error: null });
    try {
      const response = await api.createProfile(profileData);
      const newProfile = response.data;
      set(state => ({
        profiles: [newProfile, ...state.profiles],
        loading: false,
        lastProfilesFetch: Date.now()
      }));
      
      // Broadcast event for UI updates
      window.dispatchEvent(new CustomEvent('profileCreated', { 
        detail: { profile: newProfile } 
      }));
      
      return newProfile;
    } catch (error) {
      set({ error: 'Failed to create profile', loading: false });
      console.error(error);
      throw error;
    }
  },
}));

export default useIncusStore;