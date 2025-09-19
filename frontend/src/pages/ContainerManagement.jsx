import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { useTheme } from '../contexts/ThemeContext';
import { 
  getInstances, 
  startInstance, 
  stopInstance, 
  restartInstance, 
  deleteInstance 
} from '../utils/axios';
import PackageInstallModal from '../components/PackageInstallModal';
import CommandExecutionModal from '../components/CommandExecutionModal';
import DebugWebTerminal from '../components/DebugWebTerminal';

const ContainerManagement = () => {
  const [instances, setInstances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedInstance, setSelectedInstance] = useState(null);
  const [showPackageModal, setShowPackageModal] = useState(false);
  const [showCommandModal, setShowCommandModal] = useState(false);
  const [showTerminal, setShowTerminal] = useState(false);
  const [terminalInstance, setTerminalInstance] = useState(null);
  const { isDarkMode } = useTheme();

  useEffect(() => {
    fetchInstances();
  }, []);

  const fetchInstances = async () => {
    try {
      setLoading(true);
      const response = await getInstances();
      setInstances(response.data.results || response.data);
    } catch (error) {
      console.error('Error fetching instances:', error);
      toast.error('Failed to fetch instances');
    } finally {
      setLoading(false);
    }
  };

  const handleInstanceAction = async (instanceId, action) => {
    try {
      const actionMap = {
        start: startInstance,
        stop: stopInstance,
        restart: restartInstance,
      };

      await actionMap[action](instanceId);
      toast.success(`Instance ${action}ed successfully`);
      
      // Refresh instances after action
      setTimeout(fetchInstances, 1000);
    } catch (error) {
      console.error(`Error ${action}ing instance:`, error);
      toast.error(`Failed to ${action} instance`);
    }
  };

  const handleDeleteInstance = async (instanceId, instanceName) => {
    if (window.confirm(`Are you sure you want to delete instance "${instanceName}"? This action cannot be undone.`)) {
      try {
        await deleteInstance(instanceId);
        toast.success('Instance deleted successfully');
        fetchInstances();
      } catch (error) {
        console.error('Error deleting instance:', error);
        toast.error('Failed to delete instance');
      }
    }
  };

  const openPackageModal = (instance) => {
    setSelectedInstance(instance);
    setShowPackageModal(true);
  };

  const openCommandModal = (instance) => {
    setSelectedInstance(instance);
    setShowCommandModal(true);
  };

  const openTerminal = (instance) => {
    setTerminalInstance(instance);
    setShowTerminal(true);
  };

  const getStatusColor = (status) => {
    const statusColors = {
      'Running': 'bg-green-100 text-green-800 border-green-200',
      'Stopped': 'bg-red-100 text-red-800 border-red-200',
      'Starting': 'bg-yellow-100 text-yellow-800 border-yellow-200',
      'Stopping': 'bg-orange-100 text-orange-800 border-orange-200',
      'Error': 'bg-red-100 text-red-800 border-red-200',
      'Unknown': 'bg-gray-100 text-gray-800 border-gray-200',
    };
    return statusColors[status] || statusColors['Unknown'];
  };

  const getOSIcon = (osRelease) => {
    if (!osRelease) return '🐧';
    const os = osRelease.toLowerCase();
    if (os.includes('ubuntu')) return '🟠';
    if (os.includes('debian')) return '🔴';
    if (os.includes('alpine')) return '🏔️';
    if (os.includes('centos') || os.includes('rhel')) return '🎩';
    if (os.includes('fedora')) return '🔵';
    if (os.includes('arch')) return '🔶';
    return '🐧';
  };

  if (loading) {
    return (
      <div className={`min-h-screen ${isDarkMode ? 'bg-gray-900' : 'bg-gray-50'} flex items-center justify-center`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className={`mt-4 ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>Loading containers...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-gray-900' : 'bg-gray-50'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex justify-between items-center">
            <div>
              <h1 className={`text-3xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Container Management</h1>
              <p className={`mt-2 ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                Manage your Incus containers with advanced automation tools
              </p>
            </div>
            <button
              onClick={fetchInstances}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className={`${isDarkMode ? 'bg-gray-800' : 'bg-white'} rounded-lg shadow p-6`}>
            <div className="flex items-center">
              <div className="p-2 rounded-md bg-blue-100">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Containers</p>
                <p className="text-2xl font-semibold text-gray-900">{instances.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 rounded-md bg-green-100">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Running</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {instances.filter(i => i.status === 'Running').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 rounded-md bg-red-100">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Stopped</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {instances.filter(i => i.status === 'Stopped').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 rounded-md bg-yellow-100">
                <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Transitioning</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {instances.filter(i => ['Starting', 'Stopping'].includes(i.status)).length}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Container Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {instances.map((instance) => (
            <div key={instance.id} className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow">
              <div className="p-6">
                {/* Header */}
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center">
                    <span className="text-2xl mr-3">{getOSIcon(instance.os_release)}</span>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">{instance.name}</h3>
                      <p className="text-sm text-gray-500">{instance.architecture || 'x86_64'}</p>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(instance.status)}`}>
                    {instance.status}
                  </span>
                </div>

                {/* Details */}
                <div className="space-y-2 mb-4">
                  {instance.os_release && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">OS:</span>
                      <span className="text-gray-900 font-medium">{instance.os_release}</span>
                    </div>
                  )}
                  {instance.cpu_cores && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">CPU:</span>
                      <span className="text-gray-900">{instance.cpu_cores} cores</span>
                    </div>
                  )}
                  {instance.memory && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Memory:</span>
                      <span className="text-gray-900">{instance.memory}</span>
                    </div>
                  )}
                  {instance.ipv4_address && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">IP:</span>
                      <span className="text-gray-900 font-mono">{instance.ipv4_address}</span>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="border-t pt-4">
                  {/* Power Actions */}
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-sm font-medium text-gray-700">Power Control:</span>
                    <div className="flex space-x-1">
                      {instance.status === 'Stopped' && (
                        <button
                          onClick={() => handleInstanceAction(instance.id, 'start')}
                          className="px-3 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700"
                          title="Start Container"
                        >
                          Start
                        </button>
                      )}
                      {instance.status === 'Running' && (
                        <>
                          <button
                            onClick={() => handleInstanceAction(instance.id, 'restart')}
                            className="px-3 py-1 bg-yellow-600 text-white text-xs rounded hover:bg-yellow-700"
                            title="Restart Container"
                          >
                            Restart
                          </button>
                          <button
                            onClick={() => handleInstanceAction(instance.id, 'stop')}
                            className="px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
                            title="Stop Container"
                          >
                            Stop
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => handleDeleteInstance(instance.id, instance.name)}
                        className="px-3 py-1 bg-red-700 text-white text-xs rounded hover:bg-red-800"
                        title="Delete Container"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {/* Management Actions */}
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-700">Management:</span>
                    <div className="flex space-x-1">
                      <button
                        onClick={() => openPackageModal(instance)}
                        disabled={instance.status !== 'Running'}
                        className="px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Install Packages"
                      >
                        📦 Packages
                      </button>
                      <button
                        onClick={() => openCommandModal(instance)}
                        disabled={instance.status !== 'Running'}
                        className="px-3 py-1 bg-indigo-600 text-white text-xs rounded hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Execute Command"
                      >
                        💻 Command
                      </button>
                      <button
                        onClick={() => openTerminal(instance)}
                        disabled={instance.status !== 'Running'}
                        className="px-3 py-1 bg-purple-600 text-white text-xs rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Web Terminal"
                      >
                        🖥️ Terminal
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Empty State */}
        {instances.length === 0 && (
          <div className="text-center py-12">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No containers found</h3>
            <p className="mt-1 text-sm text-gray-500">Get started by creating your first container.</p>
          </div>
        )}
      </div>

      {/* Modals */}
      <PackageInstallModal
        isOpen={showPackageModal}
        onClose={() => {
          setShowPackageModal(false);
          setSelectedInstance(null);
        }}
        instance={selectedInstance}
      />

      <CommandExecutionModal
        isOpen={showCommandModal}
        onClose={() => {
          setShowCommandModal(false);
          setSelectedInstance(null);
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
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-1 p-4">
              <DebugWebTerminal instance={terminalInstance} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContainerManagement;
