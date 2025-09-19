// Enhanced InstanceTable with Container Automation Features
import React, { useState, useEffect } from "react";
import useIncusStore from "../store/incus";
import * as api from "../utils/axios";
import PackageInstallModal from "./PackageInstallModal";
import CommandExecutionModal from "./CommandExecutionModal";
import SimpleWebTerminal from "./SimpleWebTerminal";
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
  User,
  Package,
  Terminal,
  Command
} from "lucide-react";

const EnhancedInstanceTable = ({ instances }) => {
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
  
  // Modal states for automation features
  const [selectedInstance, setSelectedInstanceForAction] = useState(null);
  const [showPackageModal, setShowPackageModal] = useState(false);
  const [showCommandModal, setShowCommandModal] = useState(false);
  const [showTerminal, setShowTerminal] = useState(false);
  const [terminalInstance, setTerminalInstance] = useState(null);

  // Refresh network info when component mounts if instances exist
  useEffect(() => {
    if (safeInstances.length > 0) {
      const refreshData = async () => {
        try {
          await api.refreshInstanceResources();
          await api.refreshInstanceNetworkInfo();
          // Small delay then refresh instances to get updated data
          setTimeout(() => {
            fetchMyInstances(true);
          }, 1000);
        } catch (error) {
          console.warn("Could not refresh live data:", error);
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
          if (window.confirm(`Are you sure you want to delete instance "${instance?.name}"?`)) {
            await deleteInstance(instance?.id);
          }
          break;
        case 'view':
          setSelectedInstance(instance);
          break;
        case 'packages':
          setSelectedInstanceForAction(instance);
          setShowPackageModal(true);
          break;
        case 'command':
          setSelectedInstanceForAction(instance);
          setShowCommandModal(true);
          break;
        case 'terminal':
          setTerminalInstance(instance);
          setShowTerminal(true);
          break;
      }
    } catch (error) {
      console.error(`Error performing action ${action}:`, error);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      'running': 'bg-green-100 text-green-800 border-green-200',
      'stopped': 'bg-red-100 text-red-800 border-red-200',
      'starting': 'bg-yellow-100 text-yellow-800 border-yellow-200',
      'stopping': 'bg-orange-100 text-orange-800 border-orange-200',
      'error': 'bg-red-100 text-red-800 border-red-200',
    };
    return colors[status?.toLowerCase()] || 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      return 'Invalid Date';
    }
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
                Network
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Power Actions
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Automation
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                More
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {safeInstances.map((instance) => (
              <tr key={instance?.id || Math.random()} className="hover:bg-gray-50">
                {/* Instance Info */}
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex-shrink-0">
                      <Server className="h-8 w-8 text-gray-400" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {instance?.name || 'Unnamed Instance'}
                      </div>
                      <div className="text-sm text-gray-500">
                        {instance?.description || 'No description'}
                      </div>
                      {instance?.os_release && (
                        <div className="text-xs text-gray-400">
                          {instance.os_release}
                        </div>
                      )}
                    </div>
                  </div>
                </td>

                {/* Status */}
                <td className="px-6 py-4">
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(instance?.status)}`}>
                    {instance?.status || 'Unknown'}
                  </span>
                </td>

                {/* Resources */}
                <td className="px-6 py-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Cpu size={14} />
                      <span>{instance?.cpu_count || 'N/A'} cores</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <HardDrive size={14} />
                      <span>{instance?.memory_size_mb ? `${instance.memory_size_mb} MB` : 'N/A'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <HardDrive size={14} />
                      <span>{instance?.disk_size_gb ? `${instance.disk_size_gb} GB` : 'N/A'}</span>
                    </div>
                  </div>
                </td>

                {/* Network */}
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Network size={14} />
                    <span className="font-mono text-xs">
                      {instance?.ipv4_addresses?.length > 0 ? instance.ipv4_addresses[0] : 'No IP'}
                    </span>
                  </div>
                </td>

                {/* Power Actions */}
                <td className="px-6 py-4">
                  <div className="flex items-center gap-1">
                    {instance?.status === 'stopped' && (
                      <button
                        onClick={() => handleAction('start', instance)}
                        className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition"
                        title="Start Instance"
                      >
                        <Play size={16} />
                      </button>
                    )}
                    
                    {instance?.status === 'running' && (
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
                  </div>
                </td>

                {/* Automation Actions */}
                <td className="px-6 py-4">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleAction('packages', instance)}
                      disabled={instance?.status !== 'running'}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Install Packages"
                    >
                      <Package size={16} />
                    </button>
                    <button
                      onClick={() => handleAction('command', instance)}
                      disabled={instance?.status !== 'running'}
                      className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Execute Command"
                    >
                      <Command size={16} />
                    </button>
                    <button
                      onClick={() => handleAction('terminal', instance)}
                      disabled={instance?.status !== 'running'}
                      className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Web Terminal"
                    >
                      <Terminal size={16} />
                    </button>
                  </div>
                </td>

                {/* More Actions */}
                <td className="px-6 py-4">
                  <div className="relative">
                    <button
                      onClick={() => setShowActions(prev => ({ ...prev, [instance?.id]: !prev[instance?.id] }))}
                      className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition"
                    >
                      <MoreVertical size={16} />
                    </button>
                    
                    {showActions[instance?.id] && (
                      <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg z-10 border border-gray-200">
                        <div className="py-1">
                          <button
                            onClick={() => {
                              handleAction('view', instance);
                              setShowActions(prev => ({ ...prev, [instance?.id]: false }));
                            }}
                            className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                          >
                            <Eye size={16} />
                            View Details
                          </button>
                          <button
                            onClick={() => {
                              // TODO: Implement edit functionality
                              setShowActions(prev => ({ ...prev, [instance?.id]: false }));
                            }}
                            className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                          >
                            <Edit size={16} />
                            Edit
                          </button>
                          <button
                            onClick={() => {
                              handleAction('delete', instance);
                              setShowActions(prev => ({ ...prev, [instance?.id]: false }));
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Empty State */}
      {safeInstances.length === 0 && (
        <div className="text-center py-12">
          <Server className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">No instances found</h3>
          <p className="mt-1 text-sm text-gray-500">
            {searchQuery ? 'Try adjusting your search terms.' : 'Get started by creating your first instance.'}
          </p>
        </div>
      )}

      {/* Automation Modals */}
      <PackageInstallModal
        isOpen={showPackageModal}
        onClose={() => {
          setShowPackageModal(false);
          setSelectedInstanceForAction(null);
        }}
        instance={selectedInstance}
      />

      <CommandExecutionModal
        isOpen={showCommandModal}
        onClose={() => {
          setShowCommandModal(false);
          setSelectedInstanceForAction(null);
        }}
        instance={selectedInstance}
      />

      {/* Terminal Modal */}
      {showTerminal && terminalInstance && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-full max-w-6xl h-5/6 m-4 flex flex-col">
            <div className="flex justify-between items-center p-4 border-b">
              <h2 className="text-xl font-bold text-gray-900">
                Terminal - {terminalInstance.name}
              </h2>
              <button
                onClick={() => {
                  setShowTerminal(false);
                  setTerminalInstance(null);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <Eye className="w-6 h-6" />
              </button>
            </div>
            <div className="flex-1 p-4">
              <SimpleWebTerminal instance={terminalInstance} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EnhancedInstanceTable;
