import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as api from '../axios';

// Mock axios module
vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => ({
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() }
      }
    }))
  }
}));

describe('API Utility Functions', () => {
  let mockApiInstance;

  beforeEach(async () => {
    // Reset all mocks
    vi.clearAllMocks();
    
    // Get the mocked axios instance
    const axios = await import('axios');
    mockApiInstance = axios.default.create();
  });

  describe('Instance Management', () => {
    it('should call getInstances with correct endpoint', () => {
      api.getInstances();
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instances/');
    });

    it('should call getInstanceDetails with correct endpoint and ID', () => {
      const instanceId = 123;
      api.getInstanceDetails(instanceId);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instances/123/');
    });

    it('should call createInstance with correct endpoint and data', () => {
      const instanceData = { name: 'test-instance', cpu_count: 2 };
      api.createInstance(instanceData);
      expect(mockApiInstance.post).toHaveBeenCalledWith('/instances/', instanceData);
    });

    it('should call updateInstance with correct endpoint, ID and data', () => {
      const instanceId = 123;
      const updateData = { cpu_count: 4 };
      api.updateInstance(instanceId, updateData);
      expect(mockApiInstance.put).toHaveBeenCalledWith('/instances/123/', updateData);
    });

    it('should call patchInstance with correct endpoint, ID and data', () => {
      const instanceId = 123;
      const patchData = { cpu_count: 4 };
      api.patchInstance(instanceId, patchData);
      expect(mockApiInstance.patch).toHaveBeenCalledWith('/instances/123/', patchData);
    });

    it('should call deleteInstance with correct endpoint and ID', () => {
      const instanceId = 123;
      api.deleteInstance(instanceId);
      expect(mockApiInstance.delete).toHaveBeenCalledWith('/instances/123/');
    });
  });

  describe('Instance Actions', () => {
    it('should call startInstance with correct endpoint and ID', () => {
      const instanceId = 123;
      api.startInstance(instanceId);
      expect(mockApiInstance.post).toHaveBeenCalledWith('/instances/123/start/');
    });

    it('should call stopInstance with correct endpoint and ID', () => {
      const instanceId = 123;
      api.stopInstance(instanceId);
      expect(mockApiInstance.post).toHaveBeenCalledWith('/instances/123/stop/');
    });

    it('should call restartInstance with correct endpoint and ID', () => {
      const instanceId = 123;
      api.restartInstance(instanceId);
      expect(mockApiInstance.post).toHaveBeenCalledWith('/instances/123/restart/');
    });

    it('should call updateInstanceStatus with correct endpoint, ID and data', () => {
      const instanceId = 123;
      const statusData = { status: 'running' };
      api.updateInstanceStatus(instanceId, statusData);
      expect(mockApiInstance.post).toHaveBeenCalledWith('/instances/123/update_status/', statusData);
    });

    it('should call updateInstanceResources with correct endpoint, ID and data', () => {
      const instanceId = 123;
      const resourceData = { cpu_count: 4, memory_size: 4294967296 };
      api.updateInstanceResources(instanceId, resourceData);
      expect(mockApiInstance.post).toHaveBeenCalledWith('/instances/123/update_resources/', resourceData);
    });
  });

  describe('Custom Endpoints', () => {
    it('should call getMyInstances with correct endpoint', () => {
      api.getMyInstances();
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instances/my_instances/');
    });

    it('should call searchInstances with correct endpoint and query', () => {
      const query = 'test-instance';
      api.searchInstances(query);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instances/search/?q=test-instance');
    });

    it('should encode search query properly', () => {
      const query = 'test instance with spaces';
      api.searchInstances(query);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instances/search/?q=test%20instance%20with%20spaces');
    });
  });

  describe('Instance Events', () => {
    it('should call getInstanceEvents with correct endpoint', () => {
      api.getInstanceEvents();
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instance-events/');
    });

    it('should call getInstanceEventsByInstance with correct endpoint and instance ID', () => {
      const instanceId = 123;
      api.getInstanceEventsByInstance(instanceId);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instance-events/instance_events/?instance_id=123');
    });
  });

  describe('Instance Resource Usage', () => {
    it('should call getInstanceResourceUsage with correct endpoint', () => {
      api.getInstanceResourceUsage();
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instance-resource-usage/');
    });

    it('should call getInstanceResourceUsageByInstance with correct endpoint and instance ID', () => {
      const instanceId = 123;
      api.getInstanceResourceUsageByInstance(instanceId);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instance-resource-usage/instance_usage/?instance_id=123');
    });

    it('should call getRecentResourceUsage with correct endpoint and hours', () => {
      const hours = 48;
      api.getRecentResourceUsage(hours);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instance-resource-usage/recent_usage/?hours=48');
    });

    it('should use default hours when none provided', () => {
      api.getRecentResourceUsage();
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instance-resource-usage/recent_usage/?hours=24');
    });
  });

  describe('Profile Management', () => {
    it('should call getProfiles with correct endpoint', () => {
      api.getProfiles();
      expect(mockApiInstance.get).toHaveBeenCalledWith('/profiles/');
    });

    it('should call getProfileDetails with correct endpoint and name', () => {
      const profileName = 'default';
      api.getProfileDetails(profileName);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/profiles/default/');
    });

    it('should call createProfile with correct endpoint and data', () => {
      const profileData = { name: 'custom-profile', description: 'A custom profile' };
      api.createProfile(profileData);
      expect(mockApiInstance.post).toHaveBeenCalledWith('/profiles/', profileData);
    });

    it('should call deleteProfile with correct endpoint and name', () => {
      const profileName = 'custom-profile';
      api.deleteProfile(profileName);
      expect(mockApiInstance.delete).toHaveBeenCalledWith('/profiles/custom-profile/');
    });
  });

  describe('URL Encoding', () => {
    it('should properly encode special characters in search queries', () => {
      const query = 'test@example.com + special/chars';
      api.searchInstances(query);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instances/search/?q=test%40example.com%20%2B%20special%2Fchars');
    });

    it('should handle empty search queries', () => {
      const query = '';
      api.searchInstances(query);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instances/search/?q=');
    });

    it('should handle null and undefined search queries', () => {
      api.searchInstances(null);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instances/search/?q=null');

      api.searchInstances(undefined);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instances/search/?q=undefined');
    });
  });

  describe('Parameter Validation', () => {
    it('should handle numeric IDs correctly', () => {
      const instanceId = 0;
      api.getInstanceDetails(instanceId);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instances/0/');
    });

    it('should handle string IDs correctly', () => {
      const instanceId = 'abc123';
      api.getInstanceDetails(instanceId);
      expect(mockApiInstance.get).toHaveBeenCalledWith('/instances/abc123/');
    });

    it('should handle complex data objects', () => {
      const complexData = {
        name: 'test',
        config: { 'user.network_mode': 'bridge' },
        tags: { environment: 'test' },
        devices: { eth0: { type: 'nic' } }
      };
      api.createInstance(complexData);
      expect(mockApiInstance.post).toHaveBeenCalledWith('/instances/', complexData);
    });
  });
});
