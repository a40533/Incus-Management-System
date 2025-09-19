import React, { useEffect, useState } from "react";
import useIncusStore from "../store/incus";
import { API_BASE_URL } from "../utils/constants";
import * as api from "../utils/axios";
import Cookies from "js-cookie";
import { 
  Server, 
  Cpu, 
  HardDrive, 
  Network, 
  Activity, 
  TrendingUp, 
  Clock,
  AlertCircle,
  CheckCircle,
  XCircle,
  RefreshCw,
  Shield,
  Wifi,
  MemoryStick,
  Database,
  Users,
  Settings,
  FileText,
  Download,
  Calendar,
  Filter,
  Search,
  BarChart3,
  PieChart,
  LineChart
} from "lucide-react";

const DashboardOverview = ({ onTabChange }) => {
  const { 
    instances, 
    resourceUsage, 
    fetchMyInstances, 
    fetchResourceUsage, 
    fetchDashboardStats,
    loading, 
    error 
  } = useIncusStore();
  
  const [timeRange, setTimeRange] = useState('24h');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [networks, setNetworks] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [dashboardError, setDashboardError] = useState(null);
  const [events, setEvents] = useState([]);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [showReportsModal, setShowReportsModal] = useState(false);
  const [logFilter, setLogFilter] = useState('all');
  const [reportType, setReportType] = useState('status');
  const [reportTimeRange, setReportTimeRange] = useState('7d');
  const [dashboardStats, setDashboardStats] = useState(null);

  // Helper function for API calls
  const makeApiRequest = async (endpoint) => {
    const accessToken = Cookies.get('access_token');
    const headers = accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {};
    
    const response = await fetch(`${API_BASE_URL}${endpoint}`, { headers });
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }
    return response.json();
  };

  const fetchAdditionalData = async () => {
    try {
      setDashboardError(null);
      
      // Fetch networks
      try {
        const networksData = await makeApiRequest('networks/');
        console.log('Networks data received:', networksData);
        
        // Handle both array and paginated response
        const networksList = Array.isArray(networksData) 
          ? networksData 
          : (networksData.results || []);
        setNetworks(networksList);
      } catch (error) {
        console.error('Failed to fetch networks:', error);
        setNetworks([]);
      }

      // Fetch profiles
      try {
        const profilesData = await makeApiRequest('profiles/');
        console.log('Profiles data received:', profilesData);
        
        // Handle both array and paginated response
        const profilesList = Array.isArray(profilesData) 
          ? profilesData 
          : (profilesData.results || []);
        setProfiles(profilesList);
      } catch (error) {
        console.error('Failed to fetch profiles:', error);
        setProfiles([]);
      }

      // Fetch events for logging
      try {
        const eventsData = await makeApiRequest('instance-events/');
        console.log('Events data received:', eventsData);
        
        const eventsList = Array.isArray(eventsData) 
          ? eventsData 
          : (eventsData.results || []);
        setEvents(eventsList);
      } catch (error) {
        console.error('Failed to fetch events:', error);
        setEvents([]);
      }

      setLastUpdated(new Date());
    } catch (error) {
      console.error('Failed to fetch additional data:', error);
      setDashboardError(error.message);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      try {
        await fetchMyInstances();
        
        // First refresh resources to ensure we have latest data
        try {
          const refreshResponse = await api.refreshInstanceResources();
        } catch (refreshError) {
          console.warn("Could not refresh resources:", refreshError);
        }
        
        await fetchResourceUsage(null, timeRange === '24h' ? 24 : timeRange === '7d' ? 168 : 720);
        await fetchAdditionalData();
        
        // Fetch dashboard stats for better resource calculations
        const stats = await fetchDashboardStats();
        if (stats) {
          setDashboardStats(stats);
        }
      } catch (error) {
        console.error("Failed to load overview data:", error);
        setDashboardError(error.message);
      }
    };
    
    loadData();
  }, [fetchMyInstances, fetchResourceUsage, fetchDashboardStats, timeRange]);

  const refreshData = async () => {
    setIsRefreshing(true);
    try {
      // First refresh resources and network info from Incus
      try {
        await api.refreshInstanceResources();
        await api.refreshInstanceNetworkInfo();
      } catch (refreshError) {
        console.warn("Could not refresh live data from Incus:", refreshError);
      }
      
      await fetchMyInstances();
      await fetchResourceUsage(null, timeRange === '24h' ? 24 : timeRange === '7d' ? 168 : 720);
      await fetchAdditionalData();
      
      // Refresh dashboard stats
      const stats = await fetchDashboardStats();
      if (stats) {
        setDashboardStats(stats);
      }
      
      setLastUpdated(new Date());
    } catch (error) {
      console.error("Failed to refresh data:", error);
      setDashboardError(error.message);
    } finally {
      setIsRefreshing(false);
    }
  };

  const getStatusCount = (status) => {
    return instances.filter(instance => 
      instance.status?.toLowerCase() === status.toLowerCase()
    ).length;
  };

  const getStatusCounts = () => {
    // Use dashboard stats if available
    if (dashboardStats && dashboardStats.status_distribution) {
      return dashboardStats.status_distribution;
    }
    
    // Fallback to calculating from instances
    const counts = {
      running: 0,
      stopped: 0,
      starting: 0,
      stopping: 0,
      error: 0,
      other: 0
    };

    instances.forEach(instance => {
      const status = instance.status?.toLowerCase() || 'unknown';
      if (counts.hasOwnProperty(status)) {
        counts[status]++;
      } else {
        counts.other++;
      }
    });

    return counts;
  };

  const getTotalResources = () => {
    // Use dashboard stats if available for more accurate data
    if (dashboardStats && dashboardStats.totals) {
      return {
        cpu: dashboardStats.totals.cpu_cores,
        memory: dashboardStats.totals.memory_bytes,
        disk: dashboardStats.totals.disk_bytes
      };
    }
    
    // Fallback to calculating from instances
    if (!instances || instances.length === 0) {
      return { cpu: 0, memory: 0, disk: 0 };
    }

    const result = instances.reduce((acc, instance) => {
      // Parse numeric values more carefully
      const cpuCount = parseInt(instance.cpu_count) || 0;
      const memorySize = parseInt(instance.memory_size) || 0;
      const diskSize = parseInt(instance.disk_size) || 0;

      return {
        cpu: acc.cpu + cpuCount,
        memory: acc.memory + memorySize,
        disk: acc.disk + diskSize
      };
    }, { cpu: 0, memory: 0, disk: 0 });
    
    return result;
  };

  const formatBytes = (bytes) => {
    // Handle undefined, null, NaN, or non-numeric values
    if (bytes === undefined || bytes === null || isNaN(bytes) || bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getResourceUtilization = () => {
    // Use dashboard stats if available for accurate utilization
    if (dashboardStats && dashboardStats.resource_utilization) {
      return {
        cpu: dashboardStats.resource_utilization.cpu_usage_percent || 0,
        memory: dashboardStats.resource_utilization.memory_usage_percent || 0,
        disk: dashboardStats.resource_utilization.disk_usage_percent || 0,
        network: 0 // Network utilization not yet implemented
      };
    }
    
    // Fallback to resourceUsage data
    if (!resourceUsage || resourceUsage.length === 0) {
      return { cpu: 0, memory: 0, disk: 0, network: 0 };
    }
    
    const latest = resourceUsage[resourceUsage.length - 1];
    
    // Return actual usage values as percentages if available
    const result = {
      cpu: latest.cpu_usage || 0,
      memory: latest.memory_usage || 0,
      disk: latest.disk_usage || 0,
      network: latest.network_usage || 0
    };
    
    return result;
  };

  const getNetworkStats = () => {
    const active = networks.filter(n => 
      n.status === 'active' || n.status === 'up' || (!n.status && n.name)
    ).length;
    
    const error = networks.filter(n => 
      n.status === 'error' || n.status === 'down'
    ).length;
    
    const inactive = networks.length - active - error;
    
    return { active, error, inactive, total: networks.length };
  };

  const getProfileStats = () => {
    const active = profiles.filter(p => 
      !p.restricted || p.restricted === false
    ).length;
    
    const restricted = profiles.filter(p => 
      p.restricted === true
    ).length;
    
    return { active, restricted, total: profiles.length };
  };

  const getRecentActivity = () => {
    const activities = [];
    
    if (instances.length === 0) {
      activities.push({ 
        type: 'info', 
        message: 'No instances found', 
        time: 'Just now',
        icon: Server 
      });
    } else {
      const statusCounts = getStatusCounts();
      
      activities.push({ 
        type: 'success', 
        message: `${instances.length} total instances`, 
        time: 'Just now',
        icon: Server 
      });
      
      if (statusCounts.running > 0) {
        activities.push({ 
          type: 'success', 
          message: `${statusCounts.running} instances running`, 
          time: 'Just now',
          icon: CheckCircle 
        });
      }
      
      if (statusCounts.stopped > 0) {
        activities.push({ 
          type: 'warning', 
          message: `${statusCounts.stopped} instances stopped`, 
          time: 'Just now',
          icon: XCircle 
        });
      }
      
      if (statusCounts.error > 0) {
        activities.push({ 
          type: 'error', 
          message: `${statusCounts.error} instances in error state`, 
          time: 'Just now',
          icon: AlertCircle 
        });
      }
    }
    
    // Add network and profile activity
    if (networks.length > 0) {
      const networkStats = getNetworkStats();
      activities.push({ 
        type: 'info', 
        message: `${networkStats.active}/${networkStats.total} networks active`, 
        time: 'Just now',
        icon: Network 
      });
    }
    
    if (profiles.length > 0) {
      const profileStats = getProfileStats();
      activities.push({ 
        type: 'info', 
        message: `${profileStats.total} profiles configured`, 
        time: 'Just now',
        icon: Shield 
      });
    }
    
    return activities.slice(0, 5); // Limit to 5 most recent activities
  };

  const totalResources = getTotalResources();
  const utilization = getResourceUtilization();
  const statusCounts = getStatusCounts();
  const networkStats = getNetworkStats();
  const profileStats = getProfileStats();

  // Centralized Logging Functions
  const getFilteredEvents = () => {
    if (logFilter === 'all') return events;
    return events.filter(event => event.event_type === logFilter);
  };

  const generateStatusReport = () => {
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        total_instances: instances.length,
        running_instances: statusCounts.running,
        stopped_instances: statusCounts.stopped,
        error_instances: statusCounts.error,
        total_networks: networkStats.total,
        active_networks: networkStats.active,
        total_profiles: profileStats.total
      },
      resource_utilization: utilization,
      instance_details: instances.map(instance => ({
        name: instance.name,
        status: instance.status,
        cpu_cores: instance.cpu_count,
        memory_mb: Math.round(instance.memory_size / (1024 * 1024)),
        disk_gb: Math.round(instance.disk_size / (1024 * 1024 * 1024)),
        created_at: instance.created_at,
        user: instance.user?.username || 'Unknown'
      })),
      network_details: networks.map(network => ({
        name: network.name,
        type: network.type || network.network_type,
        status: network.status,
        managed: network.managed
      }))
    };
    return report;
  };

  const generateEventsReport = () => {
    const eventsByType = events.reduce((acc, event) => {
      acc[event.event_type] = (acc[event.event_type] || 0) + 1;
      return acc;
    }, {});

    const eventsByDay = events.reduce((acc, event) => {
      const day = new Date(event.timestamp).toDateString();
      acc[day] = (acc[day] || 0) + 1;
      return acc;
    }, {});

    return {
      timestamp: new Date().toISOString(),
      total_events: events.length,
      events_by_type: eventsByType,
      events_by_day: eventsByDay,
      recent_events: events.slice(0, 20).map(event => ({
        type: event.event_type,
        description: event.description,
        timestamp: event.timestamp,
        user: event.user?.username || 'Unknown',
        instance: event.instance?.name || 'N/A'
      }))
    };
  };

  const exportReport = (reportData, filename) => {
    const dataStr = JSON.stringify(reportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportCSVReport = (reportData, filename) => {
    let csvContent = '';
    
    if (reportType === 'status') {
      csvContent = 'Instance Name,Status,CPU Cores,Memory (MB),Disk (GB),Created At,User\n';
      reportData.instance_details.forEach(instance => {
        csvContent += `${instance.name},${instance.status},${instance.cpu_cores},${instance.memory_mb},${instance.disk_gb},${instance.created_at},${instance.user}\n`;
      });
    } else if (reportType === 'events') {
      csvContent = 'Event Type,Description,Timestamp,User,Instance\n';
      reportData.recent_events.forEach(event => {
        csvContent += `${event.type},"${event.description}",${event.timestamp},${event.user},${event.instance}\n`;
      });
    }
    
    const dataBlob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading && instances.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <RefreshCw className="h-12 w-12 text-blue-600 animate-spin mx-auto mb-4" />
          <p className="text-lg text-gray-600">Loading overview data...</p>
        </div>
      </div>
    );
  }

  if ((error || dashboardError) && instances.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-600 mx-auto mb-4" />
          <p className="text-lg text-gray-600 mb-2">Failed to load overview data</p>
          <p className="text-sm text-red-600 mb-4">{error || dashboardError}</p>
          <button
            onClick={refreshData}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with refresh button and last updated */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">System Overview</h2>
          <p className="text-sm text-gray-500 mt-1">
            Last updated: {lastUpdated.toLocaleTimeString()}
          </p>
        </div>
        <button
          onClick={refreshData}
          disabled={isRefreshing}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          {isRefreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* Error Banner */}
      {dashboardError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center">
            <AlertCircle className="h-5 w-5 text-red-600 mr-2" />
            <p className="text-red-800 text-sm">{dashboardError}</p>
            <button
              onClick={() => setDashboardError(null)}
              className="ml-auto text-red-600 hover:text-red-800"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Resource Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Server className="h-6 w-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Instances</p>
              <p className="text-2xl font-bold text-gray-900">{instances.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <Cpu className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total CPU Cores</p>
              <p className="text-2xl font-bold text-gray-900">{totalResources.cpu}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 rounded-lg">
              <MemoryStick className="h-6 w-6 text-purple-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Memory</p>
              <p className="text-2xl font-bold text-gray-900">{formatBytes(totalResources.memory)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-orange-100 rounded-lg">
              <Database className="h-6 w-6 text-orange-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Storage</p>
              <p className="text-2xl font-bold text-gray-900">{formatBytes(totalResources.disk)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Secondary Resource Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-indigo-100 rounded-lg">
              <Wifi className="h-6 w-6 text-indigo-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Networks</p>
              <p className="text-2xl font-bold text-gray-900">{networkStats.total}</p>
              <p className="text-xs text-green-600">{networkStats.active} active</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-teal-100 rounded-lg">
              <Shield className="h-6 w-6 text-teal-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Profiles</p>
              <p className="text-2xl font-bold text-gray-900">{profileStats.total}</p>
              <p className="text-xs text-blue-600">{profileStats.active} public</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <CheckCircle className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Running</p>
              <p className="text-2xl font-bold text-gray-900">{statusCounts.running}</p>
              <p className="text-xs text-gray-500">instances</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <XCircle className="h-6 w-6 text-red-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Stopped</p>
              <p className="text-2xl font-bold text-gray-900">{statusCounts.stopped}</p>
              <p className="text-xs text-gray-500">instances</p>
            </div>
          </div>
        </div>
      </div>

      {/* Status Distribution and Resource Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Instance Status Distribution</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-600">Running</span>
              </div>
              <span className="font-medium">{statusCounts.running}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                <span className="text-sm text-gray-600">Stopped</span>
              </div>
              <span className="font-medium">{statusCounts.stopped}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                <span className="text-sm text-gray-600">Starting</span>
              </div>
              <span className="font-medium">{statusCounts.starting}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                <span className="text-sm text-gray-600">Stopping</span>
              </div>
              <span className="font-medium">{statusCounts.stopping}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-red-700 rounded-full"></div>
                <span className="text-sm text-gray-600">Error</span>
              </div>
              <span className="font-medium">{statusCounts.error}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-gray-500 rounded-full"></div>
                <span className="text-sm text-gray-600">Other</span>
              </div>
              <span className="font-medium">{statusCounts.other}</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Resource Utilization</h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600">CPU Usage</span>
                <span className="font-medium">{utilization.cpu.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
                  style={{ width: `${Math.min(Math.max(utilization.cpu, 0), 100)}%` }}
                ></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600">Memory Usage</span>
                <span className="font-medium">{utilization.memory.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-green-600 h-2 rounded-full transition-all duration-300" 
                  style={{ width: `${Math.min(Math.max(utilization.memory, 0), 100)}%` }}
                ></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600">Disk Usage</span>
                <span className="font-medium">{utilization.disk.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-purple-600 h-2 rounded-full transition-all duration-300" 
                  style={{ width: `${Math.min(Math.max(utilization.disk, 0), 100)}%` }}
                ></div>
              </div>
            </div>
            {utilization.network > 0 && (
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">Network Usage</span>
                  <span className="font-medium">{utilization.network.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-orange-600 h-2 rounded-full transition-all duration-300" 
                    style={{ width: `${Math.min(Math.max(utilization.network, 0), 100)}%` }}
                  ></div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Network and Profile Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Network Status</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-600">Active</span>
              </div>
              <span className="font-medium">{networkStats.active}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                <span className="text-sm text-gray-600">Error/Down</span>
              </div>
              <span className="font-medium">{networkStats.error}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-gray-500 rounded-full"></div>
                <span className="text-sm text-gray-600">Inactive</span>
              </div>
              <span className="font-medium">{networkStats.inactive}</span>
            </div>
          </div>
          {networkStats.total === 0 && (
            <p className="text-sm text-gray-500 italic mt-3">No networks configured</p>
          )}
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Profile Status</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-600">Public/Available</span>
              </div>
              <span className="font-medium">{profileStats.active}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                <span className="text-sm text-gray-600">Restricted</span>
              </div>
              <span className="font-medium">{profileStats.restricted}</span>
            </div>
          </div>
          {profileStats.total === 0 && (
            <p className="text-sm text-gray-500 italic mt-3">No profiles configured</p>
          )}
        </div>
      </div>

      {/* Recent Activity and Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">System Activity</h3>
            <Activity className="h-5 w-5 text-gray-400" />
          </div>
          <div className="space-y-3">
            {getRecentActivity().map((activity, index) => {
              const IconComponent = activity.icon;
              return (
                <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                  <div className={`p-1 rounded-full ${
                    activity.type === 'info' ? 'bg-blue-100 text-blue-600' :
                    activity.type === 'success' ? 'bg-green-100 text-green-600' :
                    activity.type === 'warning' ? 'bg-yellow-100 text-yellow-600' :
                    activity.type === 'error' ? 'bg-red-100 text-red-600' :
                    'bg-gray-100 text-gray-600'
                  }`}>
                    <IconComponent size={14} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">
                      {activity.message}
                    </p>
                    <p className="text-xs text-gray-500">{activity.time}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Quick Actions</h3>
            <TrendingUp className="h-5 w-5 text-gray-400" />
          </div>
          <div className="space-y-3">
            <button 
              onClick={() => window.location.href = '/incus#instances'}
              className="w-full text-left p-3 bg-blue-50 hover:bg-blue-100 rounded-lg transition"
            >
              <div className="flex items-center gap-3">
                <Server className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="text-sm font-medium text-gray-900">Manage Instances</p>
                  <p className="text-xs text-gray-500">View and manage your containers</p>
                </div>
              </div>
            </button>
            <button 
              onClick={() => window.location.href = '/incus#networks'}
              className="w-full text-left p-3 bg-green-50 hover:bg-green-100 rounded-lg transition"
            >
              <div className="flex items-center gap-3">
                <Network className="h-5 w-5 text-green-600" />
                <div>
                  <p className="text-sm font-medium text-gray-900">Network Configuration</p>
                  <p className="text-xs text-gray-500">Configure network settings</p>
                </div>
              </div>
            </button>
            <button 
              onClick={() => window.location.href = '/incus#profiles'}
              className="w-full text-left p-3 bg-purple-50 hover:bg-purple-100 rounded-lg transition"
            >
              <div className="flex items-center gap-3">
                <Shield className="h-5 w-5 text-purple-600" />
                <div>
                  <p className="text-sm font-medium text-gray-900">Profile Management</p>
                  <p className="text-xs text-gray-500">Configure instance profiles</p>
                </div>
              </div>
            </button>
            <button 
              onClick={refreshData}
              disabled={isRefreshing}
              className="w-full text-left p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition disabled:opacity-50"
            >
              <div className="flex items-center gap-3">
                <RefreshCw className={`h-5 w-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
                <div>
                  <p className="text-sm font-medium text-gray-900">Refresh Data</p>
                  <p className="text-xs text-gray-500">Update all dashboard information</p>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Centralized Logging & Reporting Panel */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Centralized Logging & Reporting System</h3>
          <div className="flex gap-2">
            <button
              onClick={() => setShowLogsModal(true)}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
            >
              <FileText className="h-4 w-4" />
              View System Logs
            </button>
            <button
              onClick={() => setShowReportsModal(true)}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition"
            >
              <BarChart3 className="h-4 w-4" />
              Generate Reports
            </button>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Activity className="h-5 w-5 text-blue-600" />
              <span className="font-medium text-blue-900">Total Events</span>
            </div>
            <p className="text-2xl font-bold text-blue-900">{events.length}</p>
            <p className="text-sm text-blue-700">Last 30 days</p>
          </div>
          
          <div className="bg-green-50 p-4 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <span className="font-medium text-green-900">System Uptime</span>
            </div>
            <p className="text-2xl font-bold text-green-900">{Math.round((statusCounts.running / instances.length) * 100 || 0)}%</p>
            <p className="text-sm text-green-700">Instances running</p>
          </div>
          
          <div className="bg-purple-50 p-4 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <PieChart className="h-5 w-5 text-purple-600" />
              <span className="font-medium text-purple-900">Resource Usage</span>
            </div>
            <p className="text-2xl font-bold text-purple-900">{utilization.cpu.toFixed(1)}%</p>
            <p className="text-sm text-purple-700">Average CPU</p>
          </div>
        </div>
      </div>

      {/* Time Range Selector */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Data Time Range</h3>
          <div className="flex gap-2">
            {[
              { value: '24h', label: '24 Hours' },
              { value: '7d', label: '7 Days' },
              { value: '30d', label: '30 Days' }
            ].map((option) => (
              <button
                key={option.value}
                onClick={() => setTimeRange(option.value)}
                className={`px-3 py-1 text-sm rounded-lg transition ${
                  timeRange === option.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Centralized Logs Modal */}
      {showLogsModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden mx-4">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-gray-900">System Event Logs</h2>
                <button
                  onClick={() => setShowLogsModal(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <XCircle className="h-6 w-6" />
                </button>
              </div>
              
              <div className="flex items-center gap-4 mt-4">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-gray-500" />
                  <select
                    value={logFilter}
                    onChange={(e) => setLogFilter(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-1 text-sm"
                  >
                    <option value="all">All Events</option>
                    <option value="created">Created</option>
                    <option value="started">Started</option>
                    <option value="stopped">Stopped</option>
                    <option value="error">Errors</option>
                    <option value="config_changed">Config Changes</option>
                  </select>
                </div>
                
                <button
                  onClick={() => exportCSVReport(generateEventsReport(), 'system_events')}
                  className="flex items-center gap-2 bg-blue-600 text-white px-3 py-1 rounded-lg hover:bg-blue-700 transition text-sm"
                >
                  <Download className="h-4 w-4" />
                  Export CSV
                </button>
              </div>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-96">
              <div className="space-y-3">
                {getFilteredEvents().length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <Activity className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                    <p>No events found matching the selected filter.</p>
                  </div>
                ) : (
                  getFilteredEvents().slice(0, 50).map((event, index) => (
                    <div key={index} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`px-2 py-1 text-xs rounded-full ${
                              event.event_type === 'error' ? 'bg-red-100 text-red-800' :
                              event.event_type === 'started' ? 'bg-green-100 text-green-800' :
                              event.event_type === 'stopped' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-blue-100 text-blue-800'
                            }`}>
                              {event.event_type}
                            </span>
                            <span className="text-sm font-medium text-gray-900">
                              {event.instance?.name || 'System'}
                            </span>
                          </div>
                          <p className="text-sm text-gray-700 mb-2">{event.description}</p>
                          <div className="flex items-center gap-4 text-xs text-gray-500">
                            <span>User: {event.user?.username || 'System'}</span>
                            <span>Time: {new Date(event.timestamp).toLocaleString()}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reports Generation Modal */}
      {showReportsModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden mx-4">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-gray-900">Generate Infrastructure Reports</h2>
                <button
                  onClick={() => setShowReportsModal(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <XCircle className="h-6 w-6" />
                </button>
              </div>
              
              <div className="flex items-center gap-4 mt-4">
                <div className="flex items-center gap-2">
                  <PieChart className="h-4 w-4 text-gray-500" />
                  <select
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-1 text-sm"
                  >
                    <option value="status">Container Status Report</option>
                    <option value="events">Event History Report</option>
                    <option value="resources">Resource Usage Report</option>
                    <option value="network">Network Infrastructure Report</option>
                  </select>
                </div>
                
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-gray-500" />
                  <select
                    value={reportTimeRange}
                    onChange={(e) => setReportTimeRange(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-1 text-sm"
                  >
                    <option value="1d">Last 24 Hours</option>
                    <option value="7d">Last 7 Days</option>
                    <option value="30d">Last 30 Days</option>
                    <option value="90d">Last 90 Days</option>
                  </select>
                </div>
              </div>
            </div>
            
            <div className="p-6">
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="font-medium text-gray-900 mb-2">Report Preview</h3>
                  {reportType === 'status' && (
                    <div className="text-sm text-gray-700">
                      <p>This report includes: Container statuses, resource allocations, user assignments, and operational metrics.</p>
                      <p className="mt-1">Coverage: {instances.length} containers, {networkStats.total} networks, {profileStats.total} profiles</p>
                    </div>
                  )}
                  {reportType === 'events' && (
                    <div className="text-sm text-gray-700">
                      <p>This report includes: System events, user actions, errors, and configuration changes.</p>
                      <p className="mt-1">Coverage: {events.length} events from {reportTimeRange}</p>
                    </div>
                  )}
                  {reportType === 'resources' && (
                    <div className="text-sm text-gray-700">
                      <p>This report includes: CPU, memory, disk usage trends, and capacity planning data.</p>
                      <p className="mt-1">Coverage: Resource utilization across all instances</p>
                    </div>
                  )}
                  {reportType === 'network' && (
                    <div className="text-sm text-gray-700">
                      <p>This report includes: Network configurations, IP allocations, connectivity status.</p>
                      <p className="mt-1">Coverage: {networkStats.total} networks and infrastructure status</p>
                    </div>
                  )}
                </div>
                
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      const reportData = reportType === 'status' ? generateStatusReport() : generateEventsReport();
                      exportReport(reportData, `${reportType}_report`);
                    }}
                    className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
                  >
                    <Download className="h-4 w-4" />
                    Export JSON
                  </button>
                  
                  <button
                    onClick={() => {
                      const reportData = reportType === 'status' ? generateStatusReport() : generateEventsReport();
                      exportCSVReport(reportData, `${reportType}_report`);
                    }}
                    className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition"
                  >
                    <Download className="h-4 w-4" />
                    Export CSV
                  </button>
                  
                  <button
                    onClick={() => {
                      const reportData = reportType === 'status' ? generateStatusReport() : generateEventsReport();
                      const printWindow = window.open('', '_blank');
                      printWindow.document.write(`
                        <html>
                          <head><title>${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report</title></head>
                          <body>
                            <h1>Incus Management - ${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report</h1>
                            <p>Generated: ${new Date().toLocaleString()}</p>
                            <pre>${JSON.stringify(reportData, null, 2)}</pre>
                          </body>
                        </html>
                      `);
                      printWindow.document.close();
                      printWindow.print();
                    }}
                    className="flex items-center gap-2 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition"
                  >
                    <FileText className="h-4 w-4" />
                    Print Report
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardOverview;
