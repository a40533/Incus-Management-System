import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';

const EditNetworkModal = ({ network, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    description: '',
    network_type: 'bridge',
    managed: true,
    ipv4_address: '',
    ipv4_size: '',
    ipv6_address: '',
    ipv6_size: '',
    dhcp_enabled: true,
    dhcp_start: '',
    dhcp_end: '',
    dns_enabled: true,
    dns_servers: '',
    tags: {},
    status: 'active'
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (network) {
      setFormData({
        description: network.description || '',
        network_type: network.network_type || 'bridge',
        managed: network.managed !== undefined ? network.managed : true,
        ipv4_address: network.ipv4_address || '',
        ipv4_size: network.ipv4_size || '',
        ipv6_address: network.ipv6_address || '',
        ipv6_size: network.ipv6_size || '',
        dhcp_enabled: network.dhcp_enabled !== undefined ? network.dhcp_enabled : true,
        dhcp_start: network.dhcp_start || '',
        dhcp_end: network.dhcp_end || '',
        dns_enabled: network.dns_enabled !== undefined ? network.dns_enabled : true,
        dns_servers: Array.isArray(network.dns_servers) ? network.dns_servers.join(', ') : '',
        tags: network.tags || {},
        status: network.status || 'active'
      });
    }
  }, [network]);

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
        dns_servers: formData.dns_servers ? formData.dns_servers.split(',').map(s => s.trim()) : [],
        ipv4_size: formData.ipv4_size ? parseInt(formData.ipv4_size) : null,
        ipv6_size: formData.ipv6_size ? parseInt(formData.ipv6_size) : null
      };

      await axios.patch(`/api/networks/${network.id}/`, submitData);
      onSuccess();
    } catch (error) {
      console.error('Error updating network:', error);
      if (error.response?.data) {
        const errorMessage = Object.values(error.response.data).flat().join(', ');
        toast.error(errorMessage);
      } else {
        toast.error('Failed to update network');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Edit Network: {network?.name}</h2>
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
                Network Name
              </label>
              <input
                type="text"
                value={network?.name || ''}
                disabled
                className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Network Type
              </label>
              <select
                name="network_type"
                value={formData.network_type}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="bridge">Bridge</option>
                <option value="macvlan">MACVLAN</option>
                <option value="ovn">OVN</option>
                <option value="physical">Physical</option>
              </select>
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
              placeholder="Network description..."
            />
          </div>

          {/* IPv4 Configuration */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">IPv4 Configuration</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  IPv4 Address
                </label>
                <input
                  type="text"
                  name="ipv4_address"
                  value={formData.ipv4_address}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="e.g., 192.168.1.0"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Subnet Size
                </label>
                <input
                  type="number"
                  name="ipv4_size"
                  value={formData.ipv4_size}
                  onChange={handleChange}
                  min="8"
                  max="30"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="24"
                />
              </div>
            </div>
          </div>

          {/* IPv6 Configuration */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">IPv6 Configuration</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  IPv6 Address
                </label>
                <input
                  type="text"
                  name="ipv6_address"
                  value={formData.ipv6_address}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="e.g., fd00::1"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Subnet Size
                </label>
                <input
                  type="number"
                  name="ipv6_size"
                  value={formData.ipv6_size}
                  onChange={handleChange}
                  min="64"
                  max="128"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="64"
                />
              </div>
            </div>
          </div>

          {/* DHCP Configuration */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">DHCP Configuration</h3>
            <div className="flex items-center mb-3">
              <input
                type="checkbox"
                name="dhcp_enabled"
                checked={formData.dhcp_enabled}
                onChange={handleChange}
                className="mr-2"
              />
              <label className="text-sm font-medium text-gray-700">
                Enable DHCP
              </label>
            </div>
            
            {formData.dhcp_enabled && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    DHCP Start Address
                  </label>
                  <input
                    type="text"
                    name="dhcp_start"
                    value={formData.dhcp_start}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="e.g., 192.168.1.100"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    DHCP End Address
                  </label>
                  <input
                    type="text"
                    name="dhcp_end"
                    value={formData.dhcp_end}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="e.g., 192.168.1.200"
                  />
                </div>
              </div>
            )}
          </div>

          {/* DNS Configuration */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">DNS Configuration</h3>
            <div className="flex items-center mb-3">
              <input
                type="checkbox"
                name="dns_enabled"
                checked={formData.dns_enabled}
                onChange={handleChange}
                className="mr-2"
              />
              <label className="text-sm font-medium text-gray-700">
                Enable DNS
              </label>
            </div>
            
            {formData.dns_enabled && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  DNS Servers (comma-separated)
                </label>
                <input
                  type="text"
                  name="dns_servers"
                  value={formData.dns_servers}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="e.g., 8.8.8.8, 1.1.1.1"
                />
              </div>
            )}
          </div>

          {/* Additional Options */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">Additional Options</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center">
                <input
                  type="checkbox"
                  name="managed"
                  checked={formData.managed}
                  onChange={handleChange}
                  className="mr-2"
                />
                <label className="text-sm font-medium text-gray-700">
                  Managed Network
                </label>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status
                </label>
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="error">Error</option>
                </select>
              </div>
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
              {loading ? 'Updating...' : 'Update Network'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditNetworkModal;
