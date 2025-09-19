import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { createNetwork } from '../utils/axios';
import useIncusStore from '../store/incus';

const CreateNetworkModal = ({ onClose, onSuccess }) => {
  const { createNetwork: storeCreateNetwork } = useIncusStore();
  // Generate a random IP subnet to avoid conflicts
  const generateRandomIP = () => {
    const secondOctet = Math.floor(Math.random() * 200) + 1; // 1-200
    const thirdOctet = Math.floor(Math.random() * 254) + 1;  // 1-254
    return `10.${secondOctet}.${thirdOctet}.1`;
  };

  const randomIP = generateRandomIP();
  const [formData, setFormData] = useState({
    name: '',
    description: 'Auto-created network',
    network_type: 'bridge',
    managed: true,
    ipv4_address: randomIP,
    ipv4_size: 24,
    dhcp_enabled: true,
    dhcp_start: `10.${randomIP.split('.')[1]}.${randomIP.split('.')[2]}.100`,
    dhcp_end: `10.${randomIP.split('.')[1]}.${randomIP.split('.')[2]}.200`,
    dns_enabled: true,
    dns_servers: '8.8.8.8,1.1.1.1',
    parent_interface: 'eth0' // Default parent interface for macvlan/physical networks
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const newValue = type === 'checkbox' ? checked : value;
    
    setFormData(prev => {
      const updated = { ...prev, [name]: newValue };
      
      // Auto-update DHCP ranges when IP address changes
      if (name === 'ipv4_address' && value) {
        try {
          const ipParts = value.split('.');
          if (ipParts.length === 4) {
            const baseIP = `${ipParts[0]}.${ipParts[1]}.${ipParts[2]}`;
            updated.dhcp_start = `${baseIP}.100`;
            updated.dhcp_end = `${baseIP}.200`;
          }
        } catch (error) {
          console.log('Error updating DHCP ranges:', error);
        }
      }
      
      // Disable DHCP and DNS for MACVLAN networks
      if (name === 'network_type' && value === 'macvlan') {
        updated.dhcp_enabled = false;
        updated.dns_enabled = false;
      }
      
      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast.error('Network name is required');
      return;
    }

    try {
      setLoading(true);
      
      // Prepare the data with proper DNS servers array
      const submitData = {
        ...formData,
        dns_servers: formData.dns_servers ? formData.dns_servers.split(',').map(s => s.trim()) : [],
        ipv4_size: parseInt(formData.ipv4_size) || 24
      };

      console.log('Creating network with data:', submitData);
      
      const result = await storeCreateNetwork(submitData);
      console.log('Network created successfully, result:', result);
      
      toast.success('Network created successfully!');
      
      console.log('About to call onSuccess callback');
      if (typeof onSuccess === 'function') {
        onSuccess();
        console.log('onSuccess callback called');
      } else {
        console.error('onSuccess is not a function:', onSuccess);
      }
      
    } catch (error) {
      console.error('Error creating network:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Failed to create network';
      toast.error(errorMessage);
    } finally {
      setLoading(false);
      console.log('Loading set to false');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Create Network</h2>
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
                Network Name *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="e.g., my-network"
                required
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
                <option value="physical">Physical</option>
              </select>
            </div>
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
              placeholder="Network description..."
            />
          </div>

          {/* Parent Interface for MACVLAN and Physical */}
          {(formData.network_type === 'macvlan' || formData.network_type === 'physical') && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Parent Interface *
              </label>
              <div className="relative">
                <input
                  type="text"
                  name="parent_interface"
                  value={formData.parent_interface}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="e.g., enp0s3, eth0, ens33"
                  required
                  list="interface-options"
                />
                <datalist id="interface-options">
                  <option value="enp0s3">enp0s3 (common for VirtualBox)</option>
                  <option value="eth0">eth0 (traditional ethernet)</option>
                  <option value="ens33">ens33 (common for VMware)</option>
                  <option value="ens18">ens18 (common for Proxmox)</option>
                  <option value="wlan0">wlan0 (wireless interface)</option>
                </datalist>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                The physical network interface that this {formData.network_type.toUpperCase()} network will be attached to. 
                Type or select from common interface names. You can check available interfaces with 'ip link' command.
              </p>
            </div>
          )}

          {/* IPv4 Configuration */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">IPv4 Configuration</h3>
            
            {/* MACVLAN IPv4 Configuration Warning */}
            {formData.network_type === 'macvlan' && (
              <div className="mb-3 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                <p className="text-sm text-yellow-800">
                  <strong>Note:</strong> MACVLAN networks use the parent interface's network configuration. 
                  The IPv4 settings below are for reference only and won't create a managed network segment.
                </p>
              </div>
            )}
            
            {/* Physical IPv4 Configuration Warning */}
            {formData.network_type === 'physical' && (
              <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-md">
                <p className="text-sm text-blue-800">
                  <strong>Note:</strong> Physical networks use the existing physical network configuration. 
                  IPv4 settings below are for reference only and won't override the physical network setup.
                </p>
              </div>
            )}
            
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
                  placeholder="e.g., 10.0.0.1"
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

          {/* DHCP Configuration */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">DHCP Configuration</h3>
            
            {/* Network type warnings */}
            {formData.network_type === 'macvlan' && (
              <div className="mb-3 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                <p className="text-sm text-yellow-800">
                  <strong>Note:</strong> MACVLAN networks don't support managed DHCP. 
                  Containers will need to use the DHCP server from the parent network or static IPs.
                </p>
              </div>
            )}
            
            {formData.network_type === 'physical' && (
              <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-md">
                <p className="text-sm text-blue-800">
                  <strong>Note:</strong> Physical networks may have limited DHCP support. 
                  Consider using the existing DHCP server on the physical network.
                </p>
              </div>
            )}
            
            <div className="flex items-center mb-3">
              <input
                type="checkbox"
                name="dhcp_enabled"
                checked={formData.dhcp_enabled}
                onChange={handleChange}
                className="mr-2"
                disabled={formData.network_type === 'macvlan'}
              />
              <label className="text-sm font-medium text-gray-700">
                Enable DHCP {formData.network_type === 'macvlan' ? '(Not supported for MACVLAN)' : ''}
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
                    placeholder="e.g., 10.0.0.100"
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
                    placeholder="e.g., 10.0.0.200"
                  />
                </div>
              </div>
            )}
          </div>

          {/* DNS Configuration */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-medium text-gray-800 mb-3">DNS Configuration</h3>
            
            {/* Network type warnings for DNS */}
            {formData.network_type === 'macvlan' && (
              <div className="mb-3 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                <p className="text-sm text-yellow-800">
                  <strong>Note:</strong> MACVLAN networks don't support managed DNS. 
                  DNS will be handled by the parent network or external DNS servers.
                </p>
              </div>
            )}
            
            {formData.network_type === 'physical' && (
              <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-md">
                <p className="text-sm text-blue-800">
                  <strong>Note:</strong> Physical networks typically use existing DNS infrastructure. 
                  Managed DNS may not be supported.
                </p>
              </div>
            )}
            
            <div className="flex items-center mb-3">
              <input
                type="checkbox"
                name="dns_enabled"
                checked={formData.dns_enabled}
                onChange={handleChange}
                className="mr-2"
                disabled={formData.network_type === 'macvlan'}
              />
              <label className="text-sm font-medium text-gray-700">
                Enable DNS {formData.network_type === 'macvlan' ? '(Not supported for MACVLAN)' : ''}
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
                  placeholder="8.8.8.8, 1.1.1.1"
                />
              </div>
            )}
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
              {loading ? 'Creating...' : 'Create Network'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateNetworkModal;
