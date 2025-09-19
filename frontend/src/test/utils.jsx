import React from 'react';
import { render } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { vi } from 'vitest';

// Mock data for testing
export const mockInstance = {
  id: 1,
  name: 'test-instance',
  description: 'A test instance for testing purposes',
  user: { id: 1, username: 'testuser', email: 'test@example.com' },
  status: 'running',
  instance_type: 'container',
  architecture: 'x86_64',
  cpu_count: 2,
  memory_size: 2147483648, // 2GB
  disk_size: 10737418240,  // 10GB
  image_name: 'ubuntu:22.04',
  image_fingerprint: 'abc123',
  image_architecture: 'x86_64',
  ipv4_addresses: ['192.168.1.100'],
  ipv6_addresses: ['2001:db8::1'],
  mac_addresses: ['00:11:22:33:44:55'],
  location: 'local',
  distribution: 'ubuntu',
  release: '22.04',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  last_started: '2024-01-01T00:00:00Z',
  last_stopped: null,
  tags: { environment: 'test', purpose: 'testing' },
  config: { 'user.network_mode': 'bridge' },
  devices: { eth0: { type: 'nic', name: 'eth0' } },
  cpu_usage: 25.5,
  memory_usage: 1073741824, // 1GB
  disk_usage: 5368709120,   // 5GB
  last_backup: null,
  backup_count: 0,
  snapshot_count: 0,
  notes: 'Test instance notes'
};

export const mockInstances = [
  mockInstance,
  {
    ...mockInstance,
    id: 2,
    name: 'test-instance-2',
    status: 'stopped',
    cpu_count: 4,
    memory_size: 4294967296, // 4GB
  },
  {
    ...mockInstance,
    id: 3,
    name: 'test-instance-3',
    status: 'starting',
    cpu_count: 1,
    memory_size: 1073741824, // 1GB
  }
];

export const mockInstanceEvent = {
  id: 1,
  instance: 1,
  user: 1,
  event_type: 'created',
  description: 'Instance created successfully',
  metadata: { source: 'api', method: 'POST' },
  timestamp: '2024-01-01T00:00:00Z'
};

export const mockInstanceEvents = [
  mockInstanceEvent,
  {
    ...mockInstanceEvent,
    id: 2,
    event_type: 'started',
    description: 'Instance started successfully',
    timestamp: '2024-01-01T01:00:00Z'
  },
  {
    ...mockInstanceEvent,
    id: 3,
    event_type: 'stopped',
    description: 'Instance stopped by user',
    timestamp: '2024-01-01T02:00:00Z'
  }
];

export const mockResourceUsage = {
  id: 1,
  instance: 1,
  cpu_usage: 25.5,
  memory_usage: 1073741824, // 1GB
  disk_usage: 5368709120,   // 5GB
  network_in: 1048576,      // 1MB
  network_out: 2097152,     // 2MB
  timestamp: '2024-01-01T00:00:00Z'
};

export const mockResourceUsageList = [
  mockResourceUsage,
  {
    ...mockResourceUsage,
    id: 2,
    cpu_usage: 30.2,
    memory_usage: 1207959552, // ~1.1GB
    timestamp: '2024-01-01T01:00:00Z'
  },
  {
    ...mockResourceUsage,
    id: 3,
    cpu_usage: 15.8,
    memory_usage: 966367744,  // ~900MB
    timestamp: '2024-01-01T02:00:00Z'
  }
];

// Custom render function that includes Router context
export const renderWithRouter = (ui, { route = '/' } = {}) => {
  window.history.pushState({}, 'Test page', route);
  
  return render(
    <BrowserRouter>
      {ui}
    </BrowserRouter>
  );
};

// Mock API responses
export const mockApiResponses = {
  instances: {
    data: mockInstances,
    status: 200,
    statusText: 'OK'
  },
  instance: {
    data: mockInstance,
    status: 200,
    statusText: 'OK'
  },
  instanceEvents: {
    data: mockInstanceEvents,
    status: 200,
    statusText: 'OK'
  },
  resourceUsage: {
    data: mockResourceUsageList,
    status: 200,
    statusText: 'OK'
  }
};

// Mock axios instance
export const mockAxios = {
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
  interceptors: {
    request: { use: vi.fn() },
    response: { use: vi.fn() }
  }
};

// Mock Zustand store
export const createMockStore = (overrides = {}) => ({
  instances: mockInstances,
  instanceEvents: mockInstanceEvents,
  resourceUsage: mockResourceUsageList,
  selectedInstance: null,
  loading: false,
  error: null,
  searchQuery: '',
  fetchInstances: vi.fn(),
  fetchMyInstances: vi.fn(),
  fetchInstanceDetails: vi.fn(),
  createInstance: vi.fn(),
  updateInstance: vi.fn(),
  deleteInstance: vi.fn(),
  startInstance: vi.fn(),
  stopInstance: vi.fn(),
  restartInstance: vi.fn(),
  updateInstanceResources: vi.fn(),
  searchInstances: vi.fn(),
  fetchInstanceEvents: vi.fn(),
  fetchResourceUsage: vi.fn(),
  setSelectedInstance: vi.fn(),
  clearError: vi.fn(),
  clearSelectedInstance: vi.fn(),
  ...overrides
});

// Helper function to wait for async operations
export const waitFor = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));

// Helper function to mock user interactions
export const mockUserEvent = {
  click: vi.fn(),
  type: vi.fn(),
  selectOptions: vi.fn(),
  clear: vi.fn(),
  tab: vi.fn(),
  hover: vi.fn(),
  unhover: vi.fn(),
  upload: vi.fn(),
  keyboard: vi.fn(),
  paste: vi.fn(),
  cut: vi.fn(),
  pointer: vi.fn(),
  setup: vi.fn(),
  teardown: vi.fn()
};

// Mock window.confirm
export const mockConfirm = (returnValue = true) => {
  const originalConfirm = window.confirm;
  window.confirm = vi.fn(() => returnValue);
  return () => {
    window.confirm = originalConfirm;
  };
};

// Mock window.alert
export const mockAlert = () => {
  const originalAlert = window.alert;
  window.alert = vi.fn();
  return () => {
    window.alert = originalAlert;
  };
};
