import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InstanceTable from '../InstanceTable';
import { mockInstances, mockConfirm, useIncusStore } from '../../test/utils';

// Mock the store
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

// Mock the store hook
const mockStore = {
  startInstance: vi.fn(),
  stopInstance: vi.fn(),
  restartInstance: vi.fn(),
  deleteInstance: vi.fn(),
  setSelectedInstance: vi.fn(),
  searchInstances: vi.fn(),
  searchQuery: ''
};

vi.mocked(useIncusStore).mockReturnValue(mockStore);

describe('InstanceTable', () => {
  const user = userEvent.setup();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render table headers correctly', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('Instance')).toBeInTheDocument();
      expect(screen.getByText('Status')).toBeInTheDocument();
      expect(screen.getByText('Resources')).toBeInTheDocument();
      expect(screen.getByText('Image & Distribution')).toBeInTheDocument();
      expect(screen.getByText('Network')).toBeInTheDocument();
      expect(screen.getByText('Created')).toBeInTheDocument();
      expect(screen.getByText('Actions')).toBeInTheDocument();
    });

    it('should render search input', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const searchInput = screen.getByPlaceholderText('Search instances by name, description, or tags...');
      expect(searchInput).toBeInTheDocument();
    });

    it('should render filter button', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const filterButton = screen.getByText('Filter');
      expect(filterButton).toBeInTheDocument();
    });

    it('should render all instances', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('test-instance')).toBeInTheDocument();
      expect(screen.getByText('test-instance-2')).toBeInTheDocument();
      expect(screen.getByText('test-instance-3')).toBeInTheDocument();
    });

    it('should render instance descriptions', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('A test instance for testing purposes')).toBeInTheDocument();
    });

    it('should render user information', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('testuser')).toBeInTheDocument();
    });
  });

  describe('Status Display', () => {
    it('should display running status with correct styling', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const runningStatus = screen.getByText('running');
      expect(runningStatus).toBeInTheDocument();
      expect(runningStatus).toHaveClass('bg-green-100', 'text-green-800');
    });

    it('should display stopped status with correct styling', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const stoppedStatus = screen.getByText('stopped');
      expect(stoppedStatus).toBeInTheDocument();
      expect(stoppedStatus).toHaveClass('bg-red-100', 'text-red-800');
    });

    it('should display starting status with correct styling', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const startingStatus = screen.getByText('starting');
      expect(startingStatus).toBeInTheDocument();
      expect(startingStatus).toHaveClass('bg-yellow-100', 'text-yellow-800');
    });

    it('should display last started time for running instances', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText(/Last:/)).toBeInTheDocument();
    });
  });

  describe('Resource Information', () => {
    it('should display CPU count correctly', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('2 CPU')).toBeInTheDocument();
      expect(screen.getByText('4 CPU')).toBeInTheDocument();
      expect(screen.getByText('1 CPU')).toBeInTheDocument();
    });

    it('should display memory size in human readable format', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('2.0 GB RAM')).toBeInTheDocument();
      expect(screen.getByText('4.0 GB RAM')).toBeInTheDocument();
      expect(screen.getByText('1.0 GB RAM')).toBeInTheDocument();
    });

    it('should display disk size in human readable format', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('10.0 GB Disk')).toBeInTheDocument();
    });

    it('should display CPU usage when available', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('CPU: 25.5%')).toBeInTheDocument();
    });
  });

  describe('Image & Distribution', () => {
    it('should display image name', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('ubuntu:22.04')).toBeInTheDocument();
    });

    it('should display distribution and release', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('ubuntu 22.04')).toBeInTheDocument();
    });

    it('should display architecture', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('x86_64')).toBeInTheDocument();
    });

    it('should display instance type', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('container')).toBeInTheDocument();
    });
  });

  describe('Network Information', () => {
    it('should display IPv4 address', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('192.168.1.100')).toBeInTheDocument();
    });

    it('should display IPv6 address', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('2001:db8::1')).toBeInTheDocument();
    });

    it('should display MAC address', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      expect(screen.getByText('MAC: 00:11:22:33:44:55')).toBeInTheDocument();
    });
  });

  describe('Created Date', () => {
    it('should display formatted creation date', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      // The date should be formatted and displayed
      expect(screen.getByText(/Jan 1, 2024/)).toBeInTheDocument();
    });
  });

  describe('Action Buttons', () => {
    it('should show start button for stopped instances', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const startButtons = screen.getAllByTitle('Start Instance');
      expect(startButtons).toHaveLength(1); // Only one stopped instance
    });

    it('should show stop and restart buttons for running instances', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const stopButtons = screen.getAllByTitle('Stop Instance');
      const restartButtons = screen.getAllByTitle('Restart Instance');
      expect(stopButtons).toHaveLength(1); // Only one running instance
      expect(restartButtons).toHaveLength(1);
    });

    it('should show more actions menu button', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const moreButtons = screen.getAllByRole('button').filter(button => 
        button.querySelector('svg[data-lucide="more-vertical"]')
      );
      expect(moreButtons).toHaveLength(mockInstances.length);
    });
  });

  describe('More Actions Menu', () => {
    it('should open more actions menu when clicked', async () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const moreButton = screen.getAllByRole('button').find(button => 
        button.querySelector('svg[data-lucide="more-vertical"]')
      );
      
      await user.click(moreButton);
      
      expect(screen.getByText('View Details')).toBeInTheDocument();
      expect(screen.getByText('Edit')).toBeInTheDocument();
      expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    it('should close more actions menu when clicking outside', async () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const moreButton = screen.getAllByRole('button').find(button => 
        button.querySelector('svg[data-lucide="more-vertical"]')
      );
      
      await user.click(moreButton);
      expect(screen.getByText('View Details')).toBeInTheDocument();
      
      // Click outside to close
      fireEvent.click(document.body);
      
      await waitFor(() => {
        expect(screen.queryByText('View Details')).not.toBeInTheDocument();
      });
    });
  });

  describe('User Interactions', () => {
    it('should call startInstance when start button is clicked', async () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const startButton = screen.getAllByTitle('Start Instance')[0];
      await user.click(startButton);
      
      expect(mockStore.startInstance).toHaveBeenCalledWith(2); // test-instance-2 has id 2
    });

    it('should call stopInstance when stop button is clicked', async () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const stopButton = screen.getAllByTitle('Stop Instance')[0];
      await user.click(stopButton);
      
      expect(mockStore.stopInstance).toHaveBeenCalledWith(1); // test-instance has id 1
    });

    it('should call restartInstance when restart button is clicked', async () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const restartButton = screen.getAllByTitle('Restart Instance')[0];
      await user.click(restartButton);
      
      expect(mockStore.restartInstance).toHaveBeenCalledWith(1);
    });

    it('should call setSelectedInstance when view details is clicked', async () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const moreButton = screen.getAllByRole('button').find(button => 
        button.querySelector('svg[data-lucide="more-vertical"]')
      );
      
      await user.click(moreButton);
      
      const viewDetailsButton = screen.getByText('View Details');
      await user.click(viewDetailsButton);
      
      expect(mockStore.setSelectedInstance).toHaveBeenCalledWith(mockInstances[0]);
    });

    it('should call deleteInstance when delete is clicked and confirmed', async () => {
      const restoreConfirm = mockConfirm(true);
      render(<InstanceTable instances={mockInstances} />);
      
      const moreButton = screen.getAllByRole('button').find(button => 
        button.querySelector('svg[data-lucide="more-vertical"]')
      );
      
      await user.click(moreButton);
      
      const deleteButton = screen.getByText('Delete');
      await user.click(deleteButton);
      
      expect(mockStore.deleteInstance).toHaveBeenCalledWith(1);
      restoreConfirm();
    });

    it('should not call deleteInstance when delete is cancelled', async () => {
      const restoreConfirm = mockConfirm(false);
      render(<InstanceTable instances={mockInstances} />);
      
      const moreButton = screen.getAllByRole('button').find(button => 
        button.querySelector('svg[data-lucide="more-vertical"]')
      );
      
      await user.click(moreButton);
      
      const deleteButton = screen.getByText('Delete');
      await user.click(deleteButton);
      
      expect(mockStore.deleteInstance).not.toHaveBeenCalled();
      restoreConfirm();
    });
  });

  describe('Search Functionality', () => {
    it('should call searchInstances when typing in search input', async () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const searchInput = screen.getByPlaceholderText('Search instances by name, description, or tags...');
      await user.type(searchInput, 'test');
      
      expect(mockStore.searchInstances).toHaveBeenCalledWith('test');
    });

    it('should update search query in store', async () => {
      mockStore.searchQuery = 'test';
      render(<InstanceTable instances={mockInstances} />);
      
      const searchInput = screen.getByPlaceholderText('Search instances by name, description, or tags...');
      expect(searchInput).toHaveValue('test');
    });
  });

  describe('Empty State', () => {
    it('should display empty state when no instances', () => {
      render(<InstanceTable instances={[]} />);
      
      expect(screen.getByText('No instances found')).toBeInTheDocument();
      expect(screen.getByText('Get started by creating your first instance.')).toBeInTheDocument();
    });

    it('should display different message when searching with no results', () => {
      mockStore.searchQuery = 'nonexistent';
      render(<InstanceTable instances={[]} />);
      
      expect(screen.getByText('No instances found')).toBeInTheDocument();
      expect(screen.getByText('Try adjusting your search terms.')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels for action buttons', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const startButton = screen.getAllByTitle('Start Instance')[0];
      const stopButton = screen.getAllByTitle('Stop Instance')[0];
      const restartButton = screen.getAllByTitle('Restart Instance')[0];
      
      expect(startButton).toHaveAttribute('title', 'Start Instance');
      expect(stopButton).toHaveAttribute('title', 'Stop Instance');
      expect(restartButton).toHaveAttribute('title', 'Restart Instance');
    });

    it('should have proper table structure', () => {
      render(<InstanceTable instances={mockInstances} />);
      
      const table = screen.getByRole('table');
      const headers = screen.getAllByRole('columnheader');
      const rows = screen.getAllByRole('row');
      
      expect(table).toBeInTheDocument();
      expect(headers).toHaveLength(7); // 7 columns
      expect(rows).toHaveLength(4); // 1 header + 3 data rows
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

  describe('Performance', () => {
    it('should render large number of instances efficiently', () => {
      const manyInstances = Array.from({ length: 100 }, (_, i) => ({
        ...mockInstances[0],
        id: i + 1,
        name: `instance-${i + 1}`
      }));
      
      const startTime = performance.now();
      render(<InstanceTable instances={manyInstances} />);
      const endTime = performance.now();
      
      // Should render in reasonable time (less than 100ms)
      expect(endTime - startTime).toBeLessThan(100);
      
      // Should display all instances
      expect(screen.getByText('instance-1')).toBeInTheDocument();
      expect(screen.getByText('instance-100')).toBeInTheDocument();
    });
  });
});
