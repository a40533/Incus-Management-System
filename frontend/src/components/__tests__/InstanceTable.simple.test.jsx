import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import InstanceTable from '../InstanceTable';

// Mock the store with a simple implementation
vi.mock('../../store/incus', () => ({
  default: vi.fn(() => ({
    startInstance: vi.fn(),
    stopInstance: vi.fn(),
    restartInstance: vi.fn(),
    deleteInstance: vi.fn(),
    setSelectedInstance: vi.fn(),
    searchInstances: vi.fn(),
    searchQuery: ''
  }))
}));

// Simple mock data
const simpleInstances = [
  {
    id: 1,
    name: 'test-instance-1',
    description: 'First test instance',
    status: 'running',
    cpu_count: 2,
    memory_size: 2147483648,
    disk_size: 10737418240,
    user: { username: 'testuser' },
    created_at: '2024-01-01T00:00:00Z',
    ipv4_addresses: ['192.168.1.100'],
    distribution: 'ubuntu',
    release: '22.04',
    architecture: 'x86_64',
    instance_type: 'container'
  },
  {
    id: 2,
    name: 'test-instance-2',
    description: 'Second test instance',
    status: 'stopped',
    cpu_count: 4,
    memory_size: 4294967296,
    disk_size: 21474836480,
    user: { username: 'testuser' },
    created_at: '2024-01-01T00:00:00Z',
    ipv4_addresses: ['192.168.1.101'],
    distribution: 'debian',
    release: '12',
    architecture: 'x86_64',
    instance_type: 'virtual-machine'
  }
];

describe('InstanceTable - Simple Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render table headers correctly', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getByText('Instance')).toBeInTheDocument();
      expect(screen.getByText('Status')).toBeInTheDocument();
      expect(screen.getByText('Resources')).toBeInTheDocument();
      expect(screen.getByText('Image & Distribution')).toBeInTheDocument();
      expect(screen.getByText('Network')).toBeInTheDocument();
      expect(screen.getByText('Created')).toBeInTheDocument();
      expect(screen.getByText('Actions')).toBeInTheDocument();
    });

    it('should render search input', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      const searchInput = screen.getByPlaceholderText('Search instances by name, description, or tags...');
      expect(searchInput).toBeInTheDocument();
    });

    it('should render filter button', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      const filterButton = screen.getByText('Filter');
      expect(filterButton).toBeInTheDocument();
    });

    it('should render all instances', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getByText('test-instance-1')).toBeInTheDocument();
      expect(screen.getByText('test-instance-2')).toBeInTheDocument();
    });

    it('should render instance descriptions', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getByText('First test instance')).toBeInTheDocument();
      expect(screen.getByText('Second test instance')).toBeInTheDocument();
    });

    it('should render user information', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getAllByText('testuser')).toHaveLength(2);
    });
  });

  describe('Status Display', () => {
    it('should display running status', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getByText('running')).toBeInTheDocument();
    });

    it('should display stopped status', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getByText('stopped')).toBeInTheDocument();
    });
  });

  describe('Resource Information', () => {
    it('should display CPU count correctly', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getByText('2 CPU')).toBeInTheDocument();
      expect(screen.getByText('4 CPU')).toBeInTheDocument();
    });

    it('should display memory size in human readable format', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getByText('2.0 GB RAM')).toBeInTheDocument();
      expect(screen.getByText('4.0 GB RAM')).toBeInTheDocument();
    });

    it('should display disk size in human readable format', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getByText('10.0 GB Disk')).toBeInTheDocument();
      expect(screen.getByText('20.0 GB Disk')).toBeInTheDocument();
    });
  });

  describe('Image & Distribution', () => {
    it('should display distribution and release', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getByText('ubuntu 22.04')).toBeInTheDocument();
      expect(screen.getByText('debian 12')).toBeInTheDocument();
    });

    it('should display architecture', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getAllByText('x86_64')).toHaveLength(2);
    });

    it('should display instance type', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getByText('container')).toBeInTheDocument();
      expect(screen.getByText('virtual-machine')).toBeInTheDocument();
    });
  });

  describe('Network Information', () => {
    it('should display IPv4 addresses', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      expect(screen.getByText('192.168.1.100')).toBeInTheDocument();
      expect(screen.getByText('192.168.1.101')).toBeInTheDocument();
    });
  });

  describe('Created Date', () => {
    it('should display formatted creation date', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      // The date should be formatted and displayed
      expect(screen.getAllByText(/Jan 1, 2024/)).toHaveLength(2);
    });
  });

  describe('Action Buttons', () => {
    it('should show start button for stopped instances', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      const startButtons = screen.getAllByTitle('Start Instance');
      expect(startButtons).toHaveLength(1); // Only one stopped instance
    });

    it('should show stop and restart buttons for running instances', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      const stopButtons = screen.getAllByTitle('Stop Instance');
      const restartButtons = screen.getAllByTitle('Restart Instance');
      expect(stopButtons).toHaveLength(1); // Only one running instance
      expect(restartButtons).toHaveLength(1);
    });

    it('should show more actions menu button for each instance', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      // Each instance should have a more actions button
      const moreButtons = screen.getAllByRole('button').filter(button => 
        button.querySelector('svg[data-lucide="more-vertical"]') || 
        button.textContent === '⋮'
      );
      expect(moreButtons.length).toBeGreaterThan(0);
    });
  });

  describe('Empty State', () => {
    it('should display empty state when no instances', () => {
      render(<InstanceTable instances={[]} />);
      
      expect(screen.getByText('No instances found')).toBeInTheDocument();
      expect(screen.getByText('Get started by creating your first instance.')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper table structure', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      const table = screen.getByRole('table');
      const headers = screen.getAllByRole('columnheader');
      const rows = screen.getAllByRole('row');
      
      expect(table).toBeInTheDocument();
      expect(headers).toHaveLength(7); // 7 columns
      expect(rows).toHaveLength(3); // 1 header + 2 data rows
    });

    it('should have proper ARIA labels for action buttons', () => {
      render(<InstanceTable instances={simpleInstances} />);
      
      const startButton = screen.getAllByTitle('Start Instance')[0];
      const stopButton = screen.getAllByTitle('Stop Instance')[0];
      const restartButton = screen.getAllByTitle('Restart Instance')[0];
      
      expect(startButton).toHaveAttribute('title', 'Start Instance');
      expect(stopButton).toHaveAttribute('title', 'Stop Instance');
      expect(restartButton).toHaveAttribute('title', 'Restart Instance');
    });
  });

  describe('Error Handling', () => {
    it('should handle instances with missing optional fields gracefully', () => {
      const incompleteInstance = {
        id: 999,
        name: 'incomplete-instance',
        status: 'unknown',
        cpu_count: 1,
        memory_size: 0,
        disk_size: 0,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      };
      
      render(<InstanceTable instances={[incompleteInstance]} />);
      
      expect(screen.getByText('incomplete-instance')).toBeInTheDocument();
      expect(screen.getByText('No description')).toBeInTheDocument();
      expect(screen.getByText('Unknown')).toBeInTheDocument();
    });
  });
});
