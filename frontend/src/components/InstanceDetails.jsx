import React, { useEffect, useState } from "react";
import useIncusStore from "../store/incus";
import { 
  X, 
  Play, 
  Square, 
  RotateCcw, 
  Edit, 
  Trash2, 
  Server,
  HardDrive,
  Cpu,
  Network,
  Calendar,
  User,
  Activity,
  History,
  Tag,
  Settings,
  Database,
  Clock,
  AlertCircle
} from "lucide-react";

const InstanceDetails = ({ instance, onClose }) => {
  const { 
    startInstance, 
    stopInstance, 
    restartInstance, 
    deleteInstance,
    fetchInstanceEvents,
    fetchResourceUsage,
    instanceEvents,
    resourceUsage
  } = useIncusStore();
  
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (instance) {
      fetchInstanceEvents(instance.id);
      fetchResourceUsage(instance.id);
    }
  }, [instance, fetchInstanceEvents, fetchResourceUsage]);

  const handleAction = async (action) => {
    setLoading(true);
    try {
      switch (action) {
        case 'start':
          await startInstance(instance.id);
          break;
        case 'stop':
          await stopInstance(instance.id);
          break;
        case 'restart':
          await restartInstance(instance.id);
          break;
        case 'delete':
          if (window.confirm(`Are you sure you want to delete ${instance.name}?`)) {
            await deleteInstance(instance.id);
            onClose();
          }
          break;
        default:
          break;
      }
    } catch (error) {
      console.error(`Failed to ${action} instance:`, error);
    } finally {
      setLoading(false);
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

  const formatCpuUsage = (cpuUsageNs) => {
    // CPU usage from Incus is in nanoseconds
    // Convert to percentage: (nanoseconds / 1000000000) / cores * 100
    // For simplicity, assume 1 core and convert ns to percentage
    if (!cpuUsageNs || cpuUsageNs === 0) return '0.0';
    
    // Convert nanoseconds to seconds then to percentage
    // This is a rough approximation - in reality we'd need sampling interval
    const cpuSeconds = cpuUsageNs / 1000000000;
    const cpuPercent = Math.min(cpuSeconds * 100, 100); // Cap at 100%
    return cpuPercent.toFixed(1);
  };

  const formatBytes = (bytes) => {
    // Handle undefined, null, NaN, or non-numeric values
    if (bytes === undefined || bytes === null || isNaN(bytes) || bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  if (!instance) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
              <Server className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{instance.name}</h2>
              <p className="text-gray-500">{instance.description || 'No description'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${getStatusColor(instance.status)}`}>
              {instance.status}
            </span>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-3">
            {instance.status === 'stopped' && (
              <button
                onClick={() => handleAction('start')}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition"
              >
                <Play size={16} />
                Start
              </button>
            )}
            
            {instance.status === 'running' && (
              <>
                <button
                  onClick={() => handleAction('stop')}
                  disabled={loading}
                  className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition"
                >
                  <Square size={16} />
                  Stop
                </button>
                <button
                  onClick={() => handleAction('restart')}
                  disabled={loading}
                  className="flex items-center gap-2 px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50 transition"
                >
                  <RotateCcw size={16} />
                  Restart
                </button>
              </>
            )}

            <button
              onClick={() => handleAction('delete')}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition"
            >
              <Trash2 size={16} />
              Delete
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            {['overview', 'events', 'resources', 'configuration'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`py-4 px-1 border-b-2 font-medium text-sm capitalize ${
                  activeTab === tab
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {tab}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Basic Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Server size={20} />
                  Basic Information
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Name:</span>
                    <span className="font-medium">{instance.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Description:</span>
                    <span className="font-medium">{instance.description || 'No description'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Type:</span>
                    <span className="font-medium">{instance.instance_type || 'Unknown'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Architecture:</span>
                    <span className="font-medium">{instance.architecture || 'Unknown'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Status:</span>
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(instance.status)}`}>
                      {instance.status}
                    </span>
                  </div>
                </div>
              </div>

              {/* User & Timestamps */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <User size={20} />
                  Ownership & Timestamps
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Owner:</span>
                    <span className="font-medium">{instance.user?.username || 'Unknown'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Created:</span>
                    <span className="font-medium">{formatDate(instance.created_at)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Last Updated:</span>
                    <span className="font-medium">{formatDate(instance.updated_at)}</span>
                  </div>
                  {instance.last_started && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Last Started:</span>
                      <span className="font-medium">{formatDate(instance.last_started)}</span>
                    </div>
                  )}
                  {instance.last_stopped && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Last Stopped:</span>
                      <span className="font-medium">{formatDate(instance.last_stopped)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Resources */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Cpu size={20} />
                  Resources
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">CPU Cores:</span>
                    <span className="font-medium">{instance.cpu_count}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Memory:</span>
                    <span className="font-medium">{formatBytes(instance.memory_size)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Disk:</span>
                    <span className="font-medium">{formatBytes(instance.disk_size)}</span>
                  </div>
                  {instance.cpu_usage > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Current CPU:</span>
                      <span className="font-medium">{instance.cpu_usage.toFixed(1)}%</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Image & Distribution */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Database size={20} />
                  Image & Distribution
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Image:</span>
                    <span className="font-medium">{instance.image_name || 'Custom'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Distribution:</span>
                    <span className="font-medium">{instance.distribution || 'Unknown'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Release:</span>
                    <span className="font-medium">{instance.release || 'Unknown'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Location:</span>
                    <span className="font-medium">{instance.location || 'Unknown'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'events' && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <History size={20} />
                Instance Events
              </h3>
              <div className="space-y-3">
                {instanceEvents.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No events found for this instance.</p>
                ) : (
                  instanceEvents.map((event) => (
                    <div key={event.id} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-full ${
                            event.event_type === 'error' ? 'bg-red-100 text-red-600' :
                            event.event_type === 'created' ? 'bg-green-100 text-green-600' :
                            'bg-blue-100 text-blue-600'
                          }`}>
                            <Activity size={16} />
                          </div>
                          <div>
                            <div className="font-medium text-gray-900 capitalize">{event.event_type}</div>
                            <div className="text-sm text-gray-600">{event.description}</div>
                          </div>
                        </div>
                        <div className="text-sm text-gray-500">
                          {formatDate(event.timestamp)}
                        </div>
                      </div>
                      {event.metadata && Object.keys(event.metadata).length > 0 && (
                        <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                          <div className="text-xs font-medium text-gray-700 mb-2">Metadata:</div>
                          <pre className="text-xs text-gray-600 overflow-x-auto">
                            {JSON.stringify(event.metadata, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'resources' && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Activity size={20} />
                Resource Usage
              </h3>
              <div className="space-y-3">
                {resourceUsage.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No resource usage data found for this instance.</p>
                ) : (
                  resourceUsage.map((usage) => (
                    <div key={usage.id} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="text-sm font-medium text-gray-900">
                          {formatDate(usage.timestamp)}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="text-center">
                          <div className="text-2xl font-bold text-blue-600">{formatCpuUsage(usage.cpu_usage)}%</div>
                          <div className="text-xs text-gray-500">CPU Usage</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-green-600">{formatBytes(usage.memory_usage)}</div>
                          <div className="text-xs text-gray-500">Memory</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-purple-600">{formatBytes(usage.disk_usage)}</div>
                          <div className="text-xs text-gray-500">Disk</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-orange-600">{formatBytes(usage.network_in + usage.network_out)}</div>
                          <div className="text-xs text-gray-500">Network</div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'configuration' && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Settings size={20} />
                Configuration
              </h3>
              
              {/* Tags */}
              {instance.tags && Object.keys(instance.tags).length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-medium text-gray-900 flex items-center gap-2">
                    <Tag size={16} />
                    Tags
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(instance.tags).map(([key, value]) => (
                      <span key={key} className="px-3 py-1 bg-blue-100 text-blue-800 text-sm rounded-full">
                        {key}: {value}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Configuration */}
              {instance.config && Object.keys(instance.config).length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-medium text-gray-900">Configuration</h4>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <pre className="text-sm text-gray-700 overflow-x-auto">
                      {JSON.stringify(instance.config, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {/* Devices */}
              {instance.devices && Object.keys(instance.devices).length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-medium text-gray-900">Devices</h4>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <pre className="text-sm text-gray-700 overflow-x-auto">
                      {JSON.stringify(instance.devices, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {/* Notes */}
              {instance.notes && (
                <div className="space-y-3">
                  <h4 className="font-medium text-gray-900">Notes</h4>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-gray-700">{instance.notes}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InstanceDetails;
