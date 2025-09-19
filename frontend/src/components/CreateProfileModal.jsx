import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { createProfile } from '../utils/axios';
import useIncusStore from '../store/incus';

const CreateProfileModal = ({ onClose, onSuccess }) => {
  const { createProfile: storeCreateProfile } = useIncusStore();
  const [formData, setFormData] = useState({
    name: '',
    description: 'Auto-created profile',
    config: {
      "limits.cpu": "2",
      "limits.memory": "2GB"
    },
    devices: {
      "eth0": {
        "type": "nic",
        "nictype": "bridged",
        "parent": "lxdbr0"
      }
    },
    restricted: false
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast.error('Profile name is required');
      return;
    }

    try {
      setLoading(true);
      
      const submitData = {
        name: formData.name,
        description: formData.description,
        config: formData.config || {},
        devices: formData.devices || {},
        restricted: formData.restricted
      };

      await storeCreateProfile(submitData);
      toast.success('Profile created successfully!');
      
      onSuccess();
    } catch (error) {
      console.error('Error creating profile:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to create profile';
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Create Profile</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Basic Information */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Profile Name *
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="e.g., my-profile"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <input
              type="text"
              name="description"
              value={formData.description}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Profile description..."
            />
          </div>

          <div className="flex items-center">
            <input
              type="checkbox"
              name="restricted"
              checked={formData.restricted}
              onChange={handleChange}
              className="mr-2"
            />
            <label className="text-sm font-medium text-gray-700">
              Restricted Profile (only owner can use)
            </label>
          </div>

          {/* Configuration */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">Resource Limits</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  CPU Limit
                </label>
                <input
                  type="text"
                  value={formData.config["limits.cpu"] || "2"}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    config: { ...prev.config, "limits.cpu": e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="2"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Memory Limit
                </label>
                <input
                  type="text"
                  value={formData.config["limits.memory"] || "2GB"}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    config: { ...prev.config, "limits.memory": e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="2GB"
                />
              </div>
            </div>
          </div>

          {/* Network Device */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">Network Device</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Network Interface
              </label>
              <input
                type="text"
                value={formData.devices.eth0?.parent || "lxdbr0"}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  devices: {
                    ...prev.devices,
                    eth0: {
                      ...prev.devices.eth0,
                      parent: e.target.value
                    }
                  }
                }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="lxdbr0"
              />
              <p className="text-xs text-gray-500 mt-1">
                Parent bridge or network for the eth0 interface
              </p>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex justify-end space-x-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {loading ? 'Creating...' : 'Create Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateProfileModal;
