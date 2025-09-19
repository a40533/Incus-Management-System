import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { deleteNetwork } from '../utils/axios';
import useIncusStore from '../store/incus';
import { debounce } from '../utils/rateLimiter';
import LoadingSpinner from './LoadingSpinner';
import CreateNetworkModal from './CreateNetworkModal';
import EditNetworkModal from './EditNetworkModal';

const NetworkTable = () => {
  const { networks, fetchNetworks: storeFetchNetworks, loading: storeLoading, error: storeError } = useIncusStore();
  const [localLoading, setLocalLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedNetwork, setSelectedNetwork] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    storeFetchNetworks();
    
    // Debounced refresh function to prevent rapid successive calls
    const debouncedRefresh = debounce(() => {
      console.log('NetworkTable: Debounced refresh triggered');
      storeFetchNetworks(true);
    }, 1000); // 1 second debounce
    
    // Listen for network creation events
    const handleNetworkCreated = () => {
      console.log('NetworkTable: Received networkCreated event, refreshing...');
      debouncedRefresh();
    };
    
    window.addEventListener('networkCreated', handleNetworkCreated);
    
    return () => {
      window.removeEventListener('networkCreated', handleNetworkCreated);
    };
  }, [storeFetchNetworks]);

  // Add error boundary-like behavior
  if (storeError) {
    return (
      <div className="p-6 text-center">
        <h3 className="text-lg font-medium text-red-600 mb-2">Error Loading Networks</h3>
        <p className="text-gray-600 mb-4">{storeError}</p>
        <button
          onClick={() => {
            storeFetchNetworks(true); // Force refresh
          }}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Try Again
        </button>
      </div>
    );
  }

  useEffect(() => {
    storeFetchNetworks();
    
    // Listen for network creation events
    const handleNetworkCreated = () => {
      console.log('NetworkTable: Received networkCreated event, refreshing...');
      storeFetchNetworks();
    };
    
    window.addEventListener('networkCreated', handleNetworkCreated);
    
    return () => {
      window.removeEventListener('networkCreated', handleNetworkCreated);
    };
  }, [storeFetchNetworks]);

  const handleDelete = async (networkId) => {
    if (!window.confirm('Are you sure you want to delete this network?')) {
      return;
    }

    try {
      await deleteNetwork(networkId);
      toast.success('Network deleted successfully');
      storeFetchNetworks();
    } catch (error) {
      console.error('Error deleting network:', error);
      toast.error('Failed to delete network');
    }
  };

  const handleEdit = (network) => {
    setSelectedNetwork(network);
    setShowEditModal(true);
  };

  const handleCreateSuccess = () => {
    setShowCreateModal(false);
    // The store handles the refresh automatically via events
    toast.success('Network created successfully');
  };

  const handleEditSuccess = () => {
    setShowEditModal(false);
    setSelectedNetwork(null);
    storeFetchNetworks();
    toast.success('Network updated successfully');
  };

  // Safe filtering with error handling
  let filteredNetworks = [];
  try {
    filteredNetworks = (networks || []).filter(network => {
      if (!network) return false;
      
      const searchLower = (searchTerm || '').toLowerCase();
      const name = network.name || '';
      const description = network.description || '';
      const networkType = network.network_type || '';
      
      return (
        name.toLowerCase().includes(searchLower) ||
        description.toLowerCase().includes(searchLower) ||
        networkType.toLowerCase().includes(searchLower)
      );
    });
  } catch (filterError) {
    console.error('Error filtering networks:', filterError);
    filteredNetworks = networks || [];
  }

  if (storeLoading || localLoading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Networks</h2>
        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
        >
          Create Network
        </button>
      </div>

      <div className="mb-4">
        <input
          type="text"
          placeholder="Search networks..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full bg-white">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Name
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Type
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                IPv4 Subnet
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                IPv6 Subnet
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Created
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredNetworks.map((network) => (
              <tr key={network?.id || network?.name || Math.random()} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{network?.name || 'Unknown'}</div>
                    {network?.description && (
                      <div className="text-sm text-gray-500">{network.description}</div>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                    {network?.network_type || 'bridge'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {network?.ipv4_subnet || 'N/A'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {network?.ipv6_subnet || 'N/A'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    network?.status === 'active' ? 'bg-green-100 text-green-800' :
                    network?.status === 'inactive' ? 'bg-gray-100 text-gray-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {network?.status || 'unknown'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {network?.created_at ? new Date(network.created_at).toLocaleDateString() : 'N/A'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleEdit(network)}
                      className="text-indigo-600 hover:text-indigo-900"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(network?.id || network?.name)}
                      className="text-red-600 hover:text-red-900"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredNetworks.length === 0 && (
        <div className="text-center py-8">
          <p className="text-gray-500">No networks found.</p>
        </div>
      )}

      {showCreateModal && (
        <CreateNetworkModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={handleCreateSuccess}
        />
      )}

      {showEditModal && selectedNetwork && (
        <EditNetworkModal
          network={selectedNetwork}
          onClose={() => setShowEditModal(false)}
          onSuccess={handleEditSuccess}
        />
      )}
    </div>
  );
};

export default NetworkTable;
