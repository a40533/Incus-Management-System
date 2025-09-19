import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';

const EditProfileModal = ({ profile, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    description: '',
    config: {},
    devices: {},
    restricted: false,
    tags: {},
    notes: '',
    status: 'active'
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (profile) {
      setFormData({
        description: profile.description || '',
        config: profile.config || {},
        devices: profile.devices || {},
        restricted: profile.restricted !== undefined ? profile.restricted : false,
        tags: profile.tags || {},
        notes: profile.notes || '',
        status: profile.status || 'active'
      });
    }
  }, [profile]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      
      // Prepare the data
      const submitData = {
        ...formData,
        config: formData.config || {},
        devices: formData.devices || {},
        tags: formData.tags || {}
      };

      await axios.patch(`/api/profiles/${profile.id}/`, submitData);
      onSuccess();
    } catch (error) {
      console.error('Error updating profile:', error);
      if (error.response?.data) {
        const errorMessage = Object.values(error.response.data).flat().join(', ');
        toast.error(errorMessage);
      } else {
        toast.error('Failed to update profile');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Edit Profile: {profile?.name}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Profile Name
              </label>
              <input
                type="text"
                value={profile?.name || ''}
                disabled
                className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-500"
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
                Restricted Profile
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows="3"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Profile description..."
            />
          </div>

          {/* Configuration */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">Configuration</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Configuration (JSON)
              </label>
              <textarea
                name="config"
                value={JSON.stringify(formData.config, null, 2)}
                onChange={(e) => {
                  try {
                    const parsed = JSON.parse(e.target.value);
                    setFormData(prev => ({ ...prev, config: parsed }));
                  } catch (error) {
                    // Invalid JSON, keep the text as is
                  }
                }}
                rows="4"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
                placeholder='{"limits.cpu": "2", "limits.memory": "2GB"}'
              />
              <p className="text-xs text-gray-500 mt-1">
                Enter valid JSON configuration for the profile
              </p>
            </div>
          </div>

          {/* Devices */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">Devices</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Devices (JSON)
              </label>
              <textarea
                name="devices"
                value={JSON.stringify(formData.devices, null, 2)}
                onChange={(e) => {
                  try {
                    const parsed = JSON.parse(e.target.value);
                    setFormData(prev => ({ ...prev, devices: parsed }));
                  } catch (error) {
                    // Invalid JSON, keep the text as is
                  }
                }}
                rows="4"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
                placeholder='{"eth0": {"type": "nic", "nictype": "bridged", "parent": "lxdbr0"}}'
              />
              <p className="text-xs text-gray-500 mt-1">
                Enter valid JSON device configuration for the profile
              </p>
            </div>
          </div>

          {/* Tags */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">Tags</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tags (JSON)
              </label>
              <textarea
                name="tags"
                value={JSON.stringify(formData.tags, null, 2)}
                onChange={(e) => {
                  try {
                    const parsed = JSON.parse(e.target.value);
                    setFormData(prev => ({ ...prev, tags: parsed }));
                  } catch (error) {
                    // Invalid JSON, keep the text as is
                  }
                }}
                rows="3"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
                placeholder='{"environment": "production", "team": "devops"}'
              />
              <p className="text-xs text-gray-500 mt-1">
                Enter valid JSON tags for the profile
              </p>
            </div>
          </div>

          {/* Notes */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">Notes</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes
              </label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                rows="3"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Additional notes about this profile..."
              />
            </div>
          </div>

          {/* Status */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">Status</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Profile Status
              </label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="deprecated">Deprecated</option>
              </select>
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
              {loading ? 'Updating...' : 'Update Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditProfileModal;
