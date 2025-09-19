import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import useIncusStore from '../incus';
import { mockInstances, mockInstance, mockInstanceEvents, mockResourceUsageList } from '../../test/utils';

// Mock the API module
vi.mock('../../utils/axios', () => ({
  getInstances: vi.fn(),
  getMyInstances: vi.fn(),
  getInstanceDetails: vi.fn(),
  createInstance: vi.fn(),
  updateInstance: vi.fn(),
  deleteInstance: vi.fn(),
  startInstance: vi.fn(),
  stopInstance: vi.fn(),
  restartInstance: vi.fn(),
  updateInstanceResources: vi.fn(),
  searchInstances: vi.fn(),
  getInstanceEvents: vi.fn(),
  getInstanceEventsByInstance: vi.fn(),
  getInstanceResourceUsage: vi.fn(),
  getInstanceResourceUsageByInstance: vi.fn(),
  getRecentResourceUsage: vi.fn(),
  getProfiles: vi.fn()
}));

// Import the mocked API functions
import * as api from '../../utils/axios';

describe('useIncusStore', () => {
  let store;

  beforeEach(() => {
    // Clear all mocks before each test
    vi.clearAllMocks();
    
    // Reset the store to initial state
    const { result } = renderHook(() => useIncusStore());
    store = result.current;
    
    // Reset store state
    act(() => {
      store.clearError();
      store.clearSelectedInstance();
    });
  });

  afterEach(() => {
    // Clean up after each test
    vi.restoreAllMocks();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      expect(store.instances).toEqual([]);
      expect(store.profiles).toEqual([]);
      expect(store.instanceEvents).toEqual([]);
      expect(store.resourceUsage).toEqual([]);
      expect(store.selectedInstance).toBeNull();
      expect(store.loading).toBe(false);
      expect(store.error).toBeNull();
      expect(store.searchQuery).toBe('');
    });
  });

  describe('fetchInstances', () => {
    it('should fetch instances successfully', async () => {
      const mockResponse = { data: mockInstances };
      api.getInstances.mockResolvedValue(mockResponse);

      await act(async () => {
        await store.fetchInstances();
      });

      expect(store.loading).toBe(false);
      expect(store.instances).toEqual(mockInstances);
      expect(store.error).toBeNull();
      expect(api.getInstances).toHaveBeenCalledTimes(1);
    });

    it('should handle fetch instances error', async () => {
      const error = new Error('Failed to fetch instances');
      api.getInstances.mockRejectedValue(error);

      await act(async () => {
        await store.fetchInstances();
      });

      expect(store.loading).toBe(false);
      expect(store.error).toBe('Failed to fetch instances');
      expect(store.instances).toEqual([]);
      expect(api.getInstances).toHaveBeenCalledTimes(1);
    });

    it('should set loading state correctly', async () => {
      api.getInstances.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

      act(() => {
        store.fetchInstances();
      });

      expect(store.loading).toBe(true);
      expect(store.error).toBeNull();
    });
  });

  describe('fetchMyInstances', () => {
    it('should fetch user instances successfully', async () => {
      const mockResponse = { data: mockInstances };
      api.getMyInstances.mockResolvedValue(mockResponse);

      await act(async () => {
        await store.fetchMyInstances();
      });

      expect(store.loading).toBe(false);
      expect(store.instances).toEqual(mockInstances);
      expect(store.error).toBeNull();
      expect(api.getMyInstances).toHaveBeenCalledTimes(1);
    });

    it('should handle fetch user instances error', async () => {
      const error = new Error('Failed to fetch user instances');
      api.getMyInstances.mockRejectedValue(error);

      await act(async () => {
        await store.fetchMyInstances();
      });

      expect(store.loading).toBe(false);
      expect(store.error).toBe('Failed to fetch your instances');
      expect(store.instances).toEqual([]);
    });
  });

  describe('fetchInstanceDetails', () => {
    it('should fetch instance details successfully', async () => {
      const mockResponse = { data: mockInstance };
      api.getInstanceDetails.mockResolvedValue(mockResponse);

      await act(async () => {
        const result = await store.fetchInstanceDetails(1);
      });

      expect(store.loading).toBe(false);
      expect(store.selectedInstance).toEqual(mockInstance);
      expect(store.error).toBeNull();
      expect(api.getInstanceDetails).toHaveBeenCalledWith(1);
    });

    it('should handle fetch instance details error', async () => {
      const error = new Error('Failed to fetch instance details');
      api.getInstanceDetails.mockRejectedValue(error);

      await expect(act(async () => {
        await store.fetchInstanceDetails(1);
      })).rejects.toThrow('Failed to fetch instance details');

      expect(store.loading).toBe(false);
      expect(store.error).toBe('Failed to fetch instance details');
    });
  });

  describe('createInstance', () => {
    it('should create instance successfully', async () => {
      const newInstance = { ...mockInstance, id: 999, name: 'new-instance' };
      const mockResponse = { data: newInstance };
      api.createInstance.mockResolvedValue(mockResponse);

      await act(async () => {
        const result = await store.createInstance({ name: 'new-instance' });
      });

      expect(store.loading).toBe(false);
      expect(store.instances).toContain(newInstance);
      expect(store.error).toBeNull();
      expect(api.createInstance).toHaveBeenCalledWith({ name: 'new-instance' });
    });

    it('should handle create instance error', async () => {
      const error = new Error('Failed to create instance');
      api.createInstance.mockRejectedValue(error);

      await expect(act(async () => {
        await store.createInstance({ name: 'new-instance' });
      })).rejects.toThrow('Failed to create instance');

      expect(store.loading).toBe(false);
      expect(store.error).toBe('Failed to create instance');
    });
  });

  describe('updateInstance', () => {
    beforeEach(() => {
      // Set up initial state with instances
      store.instances = [...mockInstances];
    });

    it('should update instance successfully', async () => {
      const updatedInstance = { ...mockInstance, cpu_count: 8 };
      const mockResponse = { data: updatedInstance };
      api.updateInstance.mockResolvedValue(mockResponse);

      await act(async () => {
        const result = await store.updateInstance(1, { cpu_count: 8 });
      });

      expect(store.loading).toBe(false);
      expect(store.instances[0]).toEqual(updatedInstance);
      expect(store.error).toBeNull();
      expect(api.updateInstance).toHaveBeenCalledWith(1, { cpu_count: 8 });
    });

    it('should update selectedInstance if it matches', async () => {
      store.selectedInstance = mockInstance;
      const updatedInstance = { ...mockInstance, cpu_count: 8 };
      const mockResponse = { data: updatedInstance };
      api.updateInstance.mockResolvedValue(mockResponse);

      await act(async () => {
        await store.updateInstance(1, { cpu_count: 8 });
      });

      expect(store.selectedInstance).toEqual(updatedInstance);
    });
  });

  describe('deleteInstance', () => {
    beforeEach(() => {
      store.instances = [...mockInstances];
    });

    it('should delete instance successfully', async () => {
      api.deleteInstance.mockResolvedValue();

      await act(async () => {
        await store.deleteInstance(1);
      });

      expect(store.loading).toBe(false);
      expect(store.instances).toHaveLength(2);
      expect(store.instances.find(i => i.id === 1)).toBeUndefined();
      expect(api.deleteInstance).toHaveBeenCalledWith(1);
    });

    it('should clear selectedInstance if deleted', async () => {
      store.selectedInstance = mockInstance;
      api.deleteInstance.mockResolvedValue();

      await act(async () => {
        await store.deleteInstance(1);
      });

      expect(store.selectedInstance).toBeNull();
    });
  });

  describe('Instance Actions', () => {
    beforeEach(() => {
      store.instances = [...mockInstances];
    });

    it('should start instance successfully', async () => {
      const updatedInstance = { ...mockInstance, status: 'running' };
      const mockResponse = { data: updatedInstance };
      api.startInstance.mockResolvedValue(mockResponse);

      await act(async () => {
        const result = await store.startInstance(1);
      });

      expect(store.instances[0]).toEqual(updatedInstance);
      expect(api.startInstance).toHaveBeenCalledWith(1);
    });

    it('should stop instance successfully', async () => {
      const updatedInstance = { ...mockInstance, status: 'stopped' };
      const mockResponse = { data: updatedInstance };
      api.stopInstance.mockResolvedValue(mockResponse);

      await act(async () => {
        const result = await store.stopInstance(1);
      });

      expect(store.instances[0]).toEqual(updatedInstance);
      expect(api.stopInstance).toHaveBeenCalledWith(1);
    });

    it('should restart instance successfully', async () => {
      const updatedInstance = { ...mockInstance, status: 'running' };
      const mockResponse = { data: updatedInstance };
      api.restartInstance.mockResolvedValue(mockResponse);

      await act(async () => {
        const result = await store.restartInstance(1);
      });

      expect(store.instances[0]).toEqual(updatedInstance);
      expect(api.restartInstance).toHaveBeenCalledWith(1);
    });

    it('should update instance resources successfully', async () => {
      const updatedInstance = { ...mockInstance, cpu_count: 8, memory_size: 8589934592 };
      const mockResponse = { data: updatedInstance };
      api.updateInstanceResources.mockResolvedValue(mockResponse);

      await act(async () => {
        const result = await store.updateInstanceResources(1, { cpu_count: 8, memory_size: 8589934592 });
      });

      expect(store.instances[0]).toEqual(updatedInstance);
      expect(api.updateInstanceResources).toHaveBeenCalledWith(1, { cpu_count: 8, memory_size: 8589934592 });
    });
  });

  describe('searchInstances', () => {
    it('should search instances with query', async () => {
      const mockResponse = { data: [mockInstance] };
      api.searchInstances.mockResolvedValue(mockResponse);

      await act(async () => {
        await store.searchInstances('test');
      });

      expect(store.loading).toBe(false);
      expect(store.instances).toEqual([mockInstance]);
      expect(store.searchQuery).toBe('test');
      expect(api.searchInstances).toHaveBeenCalledWith('test');
    });

    it('should fetch all instances when query is empty', async () => {
      const mockResponse = { data: mockInstances };
      api.getInstances.mockResolvedValue(mockResponse);

      await act(async () => {
        await store.searchInstances('');
      });

      expect(api.getInstances).toHaveBeenCalled();
      expect(api.searchInstances).not.toHaveBeenCalled();
    });

    it('should handle search error', async () => {
      const error = new Error('Search failed');
      api.searchInstances.mockRejectedValue(error);

      await act(async () => {
        await store.searchInstances('test');
      });

      expect(store.loading).toBe(false);
      expect(store.error).toBe('Failed to search instances');
    });
  });

  describe('fetchInstanceEvents', () => {
    it('should fetch all instance events', async () => {
      const mockResponse = { data: mockInstanceEvents };
      api.getInstanceEvents.mockResolvedValue(mockResponse);

      await act(async () => {
        await store.fetchInstanceEvents();
      });

      expect(store.loading).toBe(false);
      expect(store.instanceEvents).toEqual(mockInstanceEvents);
      expect(api.getInstanceEvents).toHaveBeenCalled();
    });

    it('should fetch events for specific instance', async () => {
      const mockResponse = { data: mockInstanceEvents };
      api.getInstanceEventsByInstance.mockResolvedValue(mockResponse);

      await act(async () => {
        await store.fetchInstanceEvents(1);
      });

      expect(store.loading).toBe(false);
      expect(store.instanceEvents).toEqual(mockInstanceEvents);
      expect(api.getInstanceEventsByInstance).toHaveBeenCalledWith(1);
    });
  });

  describe('fetchResourceUsage', () => {
    it('should fetch all resource usage', async () => {
      const mockResponse = { data: mockResourceUsageList };
      api.getInstanceResourceUsage.mockResolvedValue(mockResponse);

      await act(async () => {
        await store.fetchResourceUsage();
      });

      expect(store.loading).toBe(false);
      expect(store.resourceUsage).toEqual(mockResourceUsageList);
      expect(api.getInstanceResourceUsage).toHaveBeenCalled();
    });

    it('should fetch resource usage for specific instance', async () => {
      const mockResponse = { data: mockResourceUsageList };
      api.getInstanceResourceUsageByInstance.mockResolvedValue(mockResponse);

      await act(async () => {
        await store.fetchResourceUsage(1);
      });

      expect(store.loading).toBe(false);
      expect(store.resourceUsage).toEqual(mockResourceUsageList);
      expect(api.getInstanceResourceUsageByInstance).toHaveBeenCalledWith(1);
    });

    it('should fetch recent resource usage with custom hours', async () => {
      const mockResponse = { data: mockResourceUsageList };
      api.getRecentResourceUsage.mockResolvedValue(mockResponse);

      await act(async () => {
        await store.fetchResourceUsage(null, 48);
      });

      expect(store.loading).toBe(false);
      expect(store.resourceUsage).toEqual(mockResourceUsageList);
      expect(api.getRecentResourceUsage).toHaveBeenCalledWith(48);
    });
  });

  describe('Utility Functions', () => {
    it('should set selected instance', () => {
      act(() => {
        store.setSelectedInstance(mockInstance);
      });

      expect(store.selectedInstance).toEqual(mockInstance);
    });

    it('should clear error', () => {
      store.error = 'Some error';
      
      act(() => {
        store.clearError();
      });

      expect(store.error).toBeNull();
    });

    it('should clear selected instance', () => {
      store.selectedInstance = mockInstance;
      
      act(() => {
        store.clearSelectedInstance();
      });

      expect(store.selectedInstance).toBeNull();
    });
  });

  describe('Legacy Functions', () => {
    it('should fetch profiles successfully', async () => {
      const mockProfiles = [{ name: 'default' }];
      const mockResponse = { data: mockProfiles };
      api.getProfiles.mockResolvedValue(mockResponse);

      await act(async () => {
        await store.fetchProfiles();
      });

      expect(store.loading).toBe(false);
      expect(store.profiles).toEqual(mockProfiles);
      expect(store.error).toBeNull();
    });

    it('should handle fetch profiles error', async () => {
      const error = new Error('Failed to fetch profiles');
      api.getProfiles.mockRejectedValue(error);

      await act(async () => {
        await store.fetchProfiles();
      });

      expect(store.loading).toBe(false);
      expect(store.error).toBe('Failed to fetch profiles');
    });
  });

  describe('State Updates', () => {
    it('should maintain state consistency across operations', async () => {
      // Set up initial state
      store.instances = [...mockInstances];
      store.selectedInstance = mockInstance;

      // Perform multiple operations
      const updatedInstance = { ...mockInstance, status: 'stopped' };
      const mockResponse = { data: updatedInstance };
      api.stopInstance.mockResolvedValue(mockResponse);

      await act(async () => {
        await store.stopInstance(1);
      });

      // Verify state consistency
      expect(store.instances[0]).toEqual(updatedInstance);
      expect(store.selectedInstance).toEqual(updatedInstance);
      expect(store.loading).toBe(false);
      expect(store.error).toBeNull();
    });

    it('should handle concurrent operations correctly', async () => {
      // Simulate concurrent operations
      const promises = [
        store.fetchInstances(),
        store.fetchProfiles(),
        store.fetchInstanceEvents()
      ];

      await act(async () => {
        await Promise.all(promises);
      });

      // All operations should complete
      expect(store.loading).toBe(false);
    });
  });
});
