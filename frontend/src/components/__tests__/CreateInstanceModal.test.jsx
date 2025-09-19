import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CreateInstanceModal from '../CreateInstanceModal';
import { mockConfirm, useIncusStore } from '../../test/utils';

// Mock the store
vi.mock('../../store/incus', () => ({
  default: vi.fn(() => ({
    createInstance: vi.fn(),
    loading: false
  }))
}));

// Mock the store hook
const mockStore = {
  createInstance: vi.fn(),
  loading: false
};

vi.mocked(useIncusStore).mockReturnValue(mockStore);

describe('CreateInstanceModal', () => {
  const user = userEvent.setup();
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should not render when isOpen is false', () => {
      render(<CreateInstanceModal isOpen={false} onClose={mockOnClose} />);
      
      expect(screen.queryByText('Create New Instance')).not.toBeInTheDocument();
    });

    it('should render when isOpen is true', () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      expect(screen.getByText('Create New Instance')).toBeInTheDocument();
      expect(screen.getByText('Configure your new instance settings')).toBeInTheDocument();
    });

    it('should render all form sections', () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      expect(screen.getByText('Basic Information')).toBeInTheDocument();
      expect(screen.getByText('Resources')).toBeInTheDocument();
      expect(screen.getByText('Image & Distribution')).toBeInTheDocument();
      expect(screen.getByText('Additional Settings')).toBeInTheDocument();
      expect(screen.getByText('Tags')).toBeInTheDocument();
    });

    it('should render all form fields', () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      // Basic Information fields
      expect(screen.getByLabelText('Instance Name *')).toBeInTheDocument();
      expect(screen.getByLabelText('Description')).toBeInTheDocument();
      expect(screen.getByLabelText('Instance Type')).toBeInTheDocument();
      expect(screen.getByLabelText('Architecture')).toBeInTheDocument();
      
      // Resources fields
      expect(screen.getByLabelText('CPU Cores')).toBeInTheDocument();
      expect(screen.getByLabelText('Memory (GB)')).toBeInTheDocument();
      expect(screen.getByLabelText('Disk Size (GB)')).toBeInTheDocument();
      
      // Image & Distribution fields
      expect(screen.getByLabelText('Image Name')).toBeInTheDocument();
      expect(screen.getByLabelText('Image Fingerprint')).toBeInTheDocument();
      expect(screen.getByLabelText('Distribution')).toBeInTheDocument();
      expect(screen.getByLabelText('Release')).toBeInTheDocument();
      
      // Additional Settings fields
      expect(screen.getByLabelText('Location')).toBeInTheDocument();
      expect(screen.getByLabelText('Notes')).toBeInTheDocument();
    });

    it('should render action buttons', () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      expect(screen.getByText('Cancel')).toBeInTheDocument();
      expect(screen.getByText('Create Instance')).toBeInTheDocument();
    });
  });

  describe('Form Initialization', () => {
    it('should have correct default values', () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const nameInput = screen.getByLabelText('Instance Name *');
      const cpuInput = screen.getByLabelText('CPU Cores');
      const memoryInput = screen.getByLabelText('Memory (GB)');
      const diskInput = screen.getByLabelText('Disk Size (GB)');
      const typeSelect = screen.getByLabelText('Instance Type');
      const archSelect = screen.getByLabelText('Architecture');
      const distSelect = screen.getByLabelText('Distribution');
      
      expect(nameInput).toHaveValue('');
      expect(cpuInput).toHaveValue(1);
      expect(memoryInput).toHaveValue(1);
      expect(diskInput).toHaveValue(10);
      expect(typeSelect).toHaveValue('container');
      expect(archSelect).toHaveValue('x86_64');
      expect(distSelect).toHaveValue('ubuntu');
    });

    it('should have correct select options', () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const typeSelect = screen.getByLabelText('Instance Type');
      const archSelect = screen.getByLabelText('Architecture');
      const distSelect = screen.getByLabelText('Distribution');
      
      expect(typeSelect).toHaveDisplayValue('Container');
      expect(archSelect).toHaveDisplayValue('x86_64');
      expect(distSelect).toHaveDisplayValue('Ubuntu');
    });
  });

  describe('Form Validation', () => {
    it('should require instance name', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const submitButton = screen.getByText('Create Instance');
      await user.click(submitButton);
      
      // Form should not submit without name
      expect(mockStore.createInstance).not.toHaveBeenCalled();
    });

    it('should enable submit button when name is provided', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const nameInput = screen.getByLabelText('Instance Name *');
      const submitButton = screen.getByText('Create Instance');
      
      await user.type(nameInput, 'test-instance');
      
      expect(submitButton).not.toBeDisabled();
    });

    it('should validate numeric fields', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const cpuInput = screen.getByLabelText('CPU Cores');
      const memoryInput = screen.getByLabelText('Memory (GB)');
      const diskInput = screen.getByLabelText('Disk Size (GB)');
      
      await user.clear(cpuInput);
      await user.type(cpuInput, '0');
      
      await user.clear(memoryInput);
      await user.type(memoryInput, '-1');
      
      await user.clear(diskInput);
      await user.type(diskInput, 'abc');
      
      // Fields should handle invalid input gracefully
      expect(cpuInput).toHaveValue(0);
      expect(memoryInput).toHaveValue(-1);
      expect(diskInput).toHaveValue(null);
    });
  });

  describe('User Input Handling', () => {
    it('should handle text input changes', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const nameInput = screen.getByLabelText('Instance Name *');
      const descInput = screen.getByLabelText('Description');
      
      await user.type(nameInput, 'my-instance');
      await user.type(descInput, 'My test instance');
      
      expect(nameInput).toHaveValue('my-instance');
      expect(descInput).toHaveValue('My test instance');
    });

    it('should handle select changes', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const typeSelect = screen.getByLabelText('Instance Type');
      const archSelect = screen.getByLabelText('Architecture');
      
      await user.selectOptions(typeSelect, 'virtual-machine');
      await user.selectOptions(archSelect, 'aarch64');
      
      expect(typeSelect).toHaveValue('virtual-machine');
      expect(archSelect).toHaveValue('aarch64');
    });

    it('should handle numeric input changes', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const cpuInput = screen.getByLabelText('CPU Cores');
      const memoryInput = screen.getByLabelText('Memory (GB)');
      const diskInput = screen.getByLabelText('Disk Size (GB)');
      
      await user.clear(cpuInput);
      await user.type(cpuInput, '4');
      
      await user.clear(memoryInput);
      await user.type(memoryInput, '8');
      
      await user.clear(diskInput);
      await user.type(diskInput, '50');
      
      expect(cpuInput).toHaveValue(4);
      expect(memoryInput).toHaveValue(8);
      expect(diskInput).toHaveValue(50);
    });

    it('should handle textarea changes', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const descInput = screen.getByLabelText('Description');
      const notesInput = screen.getByLabelText('Notes');
      
      await user.type(descInput, 'Test description');
      await user.type(notesInput, 'Test notes');
      
      expect(descInput).toHaveValue('Test description');
      expect(notesInput).toHaveValue('Test notes');
    });
  });

  describe('Tag Management', () => {
    it('should add tags correctly', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const tagKeyInput = screen.getByPlaceholderText('Tag key');
      const tagValueInput = screen.getByPlaceholderText('Tag value');
      const addTagButton = screen.getByText('Add Tag');
      
      await user.type(tagKeyInput, 'environment');
      await user.type(tagValueInput, 'production');
      await user.click(addTagButton);
      
      // Tag should be displayed
      expect(screen.getByText('environment: production')).toBeInTheDocument();
      
      // Inputs should be cleared
      expect(tagKeyInput).toHaveValue('');
      expect(tagValueInput).toHaveValue('');
    });

    it('should not add empty tags', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const addTagButton = screen.getByText('Add Tag');
      await user.click(addTagButton);
      
      // No tags should be added
      expect(screen.queryByText(/:/)).not.toBeInTheDocument();
    });

    it('should remove tags correctly', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      // Add a tag first
      const tagKeyInput = screen.getByPlaceholderText('Tag key');
      const tagValueInput = screen.getByPlaceholderText('Tag value');
      const addTagButton = screen.getByText('Add Tag');
      
      await user.type(tagKeyInput, 'environment');
      await user.type(tagValueInput, 'production');
      await user.click(addTagButton);
      
      // Remove the tag
      const removeButton = screen.getByRole('button', { name: '×' });
      await user.click(removeButton);
      
      // Tag should be removed
      expect(screen.queryByText('environment: production')).not.toBeInTheDocument();
    });

    it('should handle multiple tags', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const tagKeyInput = screen.getByPlaceholderText('Tag key');
      const tagValueInput = screen.getByPlaceholderText('Tag value');
      const addTagButton = screen.getByText('Add Tag');
      
      // Add first tag
      await user.type(tagKeyInput, 'environment');
      await user.type(tagValueInput, 'production');
      await user.click(addTagButton);
      
      // Add second tag
      await user.type(tagKeyInput, 'purpose');
      await user.type(tagValueInput, 'testing');
      await user.click(addTagButton);
      
      // Both tags should be displayed
      expect(screen.getByText('environment: production')).toBeInTheDocument();
      expect(screen.getByText('purpose: testing')).toBeInTheDocument();
    });
  });

  describe('Form Submission', () => {
    it('should submit form with correct data', async () => {
      mockStore.createInstance.mockResolvedValue();
      
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      // Fill in required fields
      const nameInput = screen.getByLabelText('Instance Name *');
      await user.type(nameInput, 'test-instance');
      
      // Fill in some optional fields
      const descInput = screen.getByLabelText('Description');
      await user.type(descInput, 'Test instance');
      
      const cpuInput = screen.getByLabelText('CPU Cores');
      await user.clear(cpuInput);
      await user.type(cpuInput, '2');
      
      // Add a tag
      const tagKeyInput = screen.getByPlaceholderText('Tag key');
      const tagValueInput = screen.getByPlaceholderText('Tag value');
      const addTagButton = screen.getByText('Add Tag');
      
      await user.type(tagKeyInput, 'environment');
      await user.type(tagValueInput, 'test');
      await user.click(addTagButton);
      
      // Submit form
      const submitButton = screen.getByText('Create Instance');
      await user.click(submitButton);
      
      // Verify createInstance was called with correct data
      expect(mockStore.createInstance).toHaveBeenCalledWith({
        name: 'test-instance',
        description: 'Test instance',
        instance_type: 'container',
        architecture: 'x86_64',
        cpu_count: 2,
        memory_size: 1073741824, // 1GB in bytes
        disk_size: 10737418240,  // 10GB in bytes
        image_name: '',
        image_fingerprint: '',
        image_architecture: 'x86_64',
        location: 'local',
        distribution: 'ubuntu',
        release: '22.04',
        notes: '',
        tags: { environment: 'test' },
        config: {},
        devices: {},
        ipv4_addresses: [],
        ipv6_addresses: [],
        mac_addresses: []
      });
    });

    it('should close modal after successful submission', async () => {
      mockStore.createInstance.mockResolvedValue();
      
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const nameInput = screen.getByLabelText('Instance Name *');
      await user.type(nameInput, 'test-instance');
      
      const submitButton = screen.getByText('Create Instance');
      await user.click(submitButton);
      
      await waitFor(() => {
        expect(mockOnClose).toHaveBeenCalled();
      });
    });

    it('should handle submission errors gracefully', async () => {
      const error = new Error('Creation failed');
      mockStore.createInstance.mockRejectedValue(error);
      
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const nameInput = screen.getByLabelText('Instance Name *');
      await user.type(nameInput, 'test-instance');
      
      const submitButton = screen.getByText('Create Instance');
      await user.click(submitButton);
      
      // Modal should not close on error
      expect(mockOnClose).not.toHaveBeenCalled();
      
      // Form should remain open for user to fix
      expect(screen.getByText('Create New Instance')).toBeInTheDocument();
    });

    it('should reset form after successful submission', async () => {
      mockStore.createInstance.mockResolvedValue();
      
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      // Fill in form
      const nameInput = screen.getByLabelText('Instance Name *');
      const descInput = screen.getByLabelText('Description');
      
      await user.type(nameInput, 'test-instance');
      await user.type(descInput, 'Test description');
      
      // Add a tag
      const tagKeyInput = screen.getByPlaceholderText('Tag key');
      const tagValueInput = screen.getByPlaceholderText('Tag value');
      const addTagButton = screen.getByText('Add Tag');
      
      await user.type(tagKeyInput, 'environment');
      await user.type(tagValueInput, 'test');
      await user.click(addTagButton);
      
      // Submit form
      const submitButton = screen.getByText('Create Instance');
      await user.click(submitButton);
      
      // Reopen modal to check if form is reset
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const newNameInput = screen.getByLabelText('Instance Name *');
      const newDescInput = screen.getByLabelText('Description');
      
      expect(newNameInput).toHaveValue('');
      expect(newDescInput).toHaveValue('');
      expect(screen.queryByText('environment: test')).not.toBeInTheDocument();
    });
  });

  describe('Modal Behavior', () => {
    it('should call onClose when cancel button is clicked', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const cancelButton = screen.getByText('Cancel');
      await user.click(cancelButton);
      
      expect(mockOnClose).toHaveBeenCalled();
    });

    it('should call onClose when close button is clicked', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const closeButton = screen.getByRole('button', { name: '' }); // X button
      await user.click(closeButton);
      
      expect(mockOnClose).toHaveBeenCalled();
    });

    it('should handle ESC key to close modal', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      fireEvent.keyDown(document, { key: 'Escape', keyCode: 27 });
      
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  describe('Loading States', () => {
    it('should show loading state when submitting', async () => {
      mockStore.loading = true;
      
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const submitButton = screen.getByText('Creating...');
      expect(submitButton).toBeInTheDocument();
      expect(submitButton).toBeDisabled();
    });

    it('should disable submit button when loading', () => {
      mockStore.loading = true;
      
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const submitButton = screen.getByText('Creating...');
      expect(submitButton).toBeDisabled();
    });
  });

  describe('Accessibility', () => {
    it('should have proper form labels', () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      expect(screen.getByLabelText('Instance Name *')).toBeInTheDocument();
      expect(screen.getByLabelText('Description')).toBeInTheDocument();
      expect(screen.getByLabelText('CPU Cores')).toBeInTheDocument();
    });

    it('should have proper button types', () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const submitButton = screen.getByText('Create Instance');
      const cancelButton = screen.getByText('Cancel');
      
      expect(submitButton).toHaveAttribute('type', 'submit');
      expect(cancelButton).toHaveAttribute('type', 'button');
    });

    it('should have proper form structure', () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const form = screen.getByRole('form');
      expect(form).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('should handle very long input values', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const longName = 'a'.repeat(1000);
      const nameInput = screen.getByLabelText('Instance Name *');
      
      await user.type(nameInput, longName);
      
      expect(nameInput).toHaveValue(longName);
    });

    it('should handle special characters in input', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const specialChars = '!@#$%^&*()_+-=[]{}|;:,.<>?';
      const nameInput = screen.getByLabelText('Instance Name *');
      
      await user.type(nameInput, specialChars);
      
      expect(nameInput).toHaveValue(specialChars);
    });

    it('should handle empty form submission gracefully', async () => {
      render(<CreateInstanceModal isOpen={true} onClose={mockOnClose} />);
      
      const submitButton = screen.getByText('Create Instance');
      await user.click(submitButton);
      
      // Form should not submit without required fields
      expect(mockStore.createInstance).not.toHaveBeenCalled();
    });
  });
});
