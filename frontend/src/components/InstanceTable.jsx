// frontend/src/components/InstanceTable.jsx
import React, { useState, useEffect } from "react";
import useIncusStore from "../store/incus";
import * as api from "../utils/axios";
import { 
  Play, 
  Square, 
  RotateCcw, 
  Edit, 
  Trash2, 
  Eye, 
  Search,
  Filter,
  MoreVertical,
  Server,
  HardDrive,
  Cpu,
  Network,
  Calendar,
  User
} from "lucide-react";

const InstanceTable = ({ instances }) => {
  // Add defensive programming - ensure instances is always an array
  const safeInstances = Array.isArray(instances) ? instances : [];
  
  const { 
    startInstance, 
    stopInstance, 
    restartInstance, 
    deleteInstance,
    setSelectedInstance,
    searchInstances,
    searchQuery,
    refreshNetworkInfo,
    fetchMyInstances
  } = useIncusStore();
  
  const [showActions, setShowActions] = useState({});

  // Refresh network info when component mounts if instances exist
  useEffect(() => {
    if (safeInstances.length > 0) {
      const refreshData = async () => {
        try {
          await refreshNetworkInfo();
        } catch (error) {
          console.warn("Could not refresh network info:", error);
        }
      };
      refreshData();
    }
  }, []); // Only run once when component mounts

  const handleAction = async (action, instance) => {
    try {
      switch (action) {
        case 'start':
          await startInstance(instance?.id);
          break;
        case 'stop':
          await stopInstance(instance?.id);
          break;
        case 'restart':
          await restartInstance(instance?.id);
          break;
        case 'delete':
          if (window.confirm(`Are you sure you want to delete ${instance?.name || 'this instance'}?`)) {
            await deleteInstance(instance?.id);
          }
          break;
        case 'view':
          setSelectedInstance(instance);
          break;
        default:
          break;
      }
    } catch (error) {
      console.error(`Failed to ${action} instance:`, error);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'running':
        return 'bg-green-100 text-green-800';
      case 'stopped':
        return 'bg-red-100 text-red-800';
      case 'starting':
        return 'bg-yellow-100 text-yellow-800';
      case 'stopping':
        return 'bg-orange-100 text-orange-800';
      case 'error':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-4">
      {/* Search and Filter Bar */}
      <div className="flex gap-4 items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Search instances by name, description, or tags..."
            value={searchQuery}
            onChange={(e) => searchInstances(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        <button className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
          <Filter size={20} />
          Filter
        </button>
      </div>

      {/* Instances Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full bg-white border border-gray-200 rounded-lg">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Instance
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Resources
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Image & Distribution
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Network
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Created
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {safeInstances.map((instance) => (
              <tr key={instance?.id || instance?.name || Math.random()} className="hover:bg-gray-50">
                {/* Instance Info */}
                <td className="px-6 py-4">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 h-10 w-10">
                      <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                        <Server className="h-5 w-5 text-blue-600" />
                      </div>
                    </div>
                    <div className="ml-4">
                      <div className="text-sm font-medium text-gray-900">
                        {instance?.name || 'Unknown'}
                      </div>
                      <div className="text-sm text-gray-500">
                        {instance?.description || 'No description'}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-gray-400 mt-1">
                        <User size={14} />
                        {instance?.user?.username || 'Unknown'}
                      </div>
                    </div>
                  </div>
                </td>

                {/* Status */}
                <td className="px-6 py-4">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(instance?.status)}`}>
                    {instance?.status || 'unknown'}
                  </span>
                  {instance?.last_started && (
                    <div className="text-xs text-gray-500 mt-1">
                      Last: {formatDate(instance.last_started)}
                    </div>
                  )}
                </td>

                {/* Resources */}
                <td className="px-6 py-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm">
                      <Cpu size={14} className="text-gray-400" />
                      <span>{instance.cpu_count || 'N/A'} cores</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <HardDrive size={14} className="text-gray-400" />
                      <span>{instance.memory_size_mb ? `${instance.memory_size_mb} MB` : 'N/A'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <HardDrive size={14} className="text-gray-400" />
                      <span>{instance.disk_size_gb ? `${instance.disk_size_gb} GB` : 'N/A'}</span>
                    </div>
                    {instance.cpu_usage > 0 && (
                      <div className="text-xs text-gray-500">
                        CPU: {instance.cpu_usage.toFixed(1)}%
                      </div>
                    )}
                  </div>
                </td>

                {/* Image & Distribution */}
                <td className="px-6 py-4">
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-gray-900">
                      {instance.image_name || 'Custom'}
                    </div>
                    <div className="text-sm text-gray-500">
                      {instance.distribution} {instance.release}
                    </div>
                    <div className="text-xs text-gray-400">
                      {instance.architecture}
                    </div>
                    <div className="text-xs text-gray-400">
                      {instance.instance_type}
                    </div>
                  </div>
                </td>

                {/* Network */}
                <td className="px-6 py-4">
                  <div className="space-y-1">
                    {instance.ipv4_addresses?.length > 0 ? (
                      <div className="text-sm">
                        <Network size={14} className="inline mr-1 text-gray-400" />
                        {instance.ipv4_addresses[0]}
                      </div>
                    ) : (
                      <div className="text-sm text-gray-500">
                        <Network size={14} className="inline mr-1 text-gray-400" />
                        No IP
                      </div>
                    )}
                    {instance.ipv6_addresses?.length > 0 && (
                      <div className="text-xs text-gray-500">
                        {instance.ipv6_addresses[0]}
                      </div>
                    )}
                    {instance.mac_addresses?.length > 0 && (
                      <div className="text-xs text-gray-400">
                        MAC: {instance.mac_addresses[0]}
                      </div>
                    )}
                    {(!instance.ipv4_addresses || instance.ipv4_addresses.length === 0) &&
                     (!instance.ipv6_addresses || instance.ipv6_addresses.length === 0) &&
                     (!instance.mac_addresses || instance.mac_addresses.length === 0) && (
                      <div className="text-xs text-gray-400">
                        No network info
                      </div>
                    )}
                  </div>
                </td>

                {/* Created Date */}
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <Calendar size={14} />
                    {formatDate(instance.created_at)}
                  </div>
                </td>

                {/* Actions */}
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    {/* Quick Actions */}
                    {instance.status === 'stopped' && (
                      <button
                        onClick={() => handleAction('start', instance)}
                        className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition"
                        title="Start Instance"
                      >
                        <Play size={16} />
                      </button>
                    )}
                    
                    {instance.status === 'running' && (
                      <>
                        <button
                          onClick={() => handleAction('stop', instance)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                          title="Stop Instance"
                        >
                          <Square size={16} />
                        </button>
                        <button
                          onClick={() => handleAction('restart', instance)}
                          className="p-2 text-yellow-600 hover:bg-yellow-50 rounded-lg transition"
                          title="Restart Instance"
                        >
                          <RotateCcw size={16} />
                        </button>
                      </>
                    )}

                    {/* More Actions Menu */}
                    <div className="relative">
                      <button
                        onClick={() => setShowActions(prev => ({ ...prev, [instance.id]: !prev[instance.id] }))}
                        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition"
                      >
                        <MoreVertical size={16} />
                      </button>
                      
                      {showActions[instance.id] && (
                        <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg z-10 border border-gray-200">
                          <div className="py-1">
                            <button
                              onClick={() => {
                                handleAction('view', instance);
                                setShowActions(prev => ({ ...prev, [instance.id]: false }));
                              }}
                              className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                            >
                              <Eye size={16} />
                              View Details
                            </button>
                            <button
                              onClick={() => {
                                // TODO: Implement edit functionality
                                setShowActions(prev => ({ ...prev, [instance.id]: false }));
                              }}
                              className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                            >
                              <Edit size={16} />
                              Edit
                            </button>
                            <button
                              onClick={() => {
                                handleAction('delete', instance);
                                setShowActions(prev => ({ ...prev, [instance.id]: false }));
                              }}
                              className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={16} />
                              Delete
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Empty State */}
      {instances.length === 0 && (
        <div className="text-center py-12">
          <Server className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">No instances found</h3>
          <p className="mt-1 text-sm text-gray-500">
            {searchQuery ? 'Try adjusting your search terms.' : 'Get started by creating your first instance.'}
          </p>
        </div>
      )}
    </div>
  );
};

export default InstanceTable;