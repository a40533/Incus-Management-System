import React, { useState, useEffect, useRef } from 'react';
import { 
  Activity,
  Server,
  Network,
  Database,
  Clock,
  Filter,
  Pause,
  Play,
  Download,
  Eye,
  AlertCircle,
  CheckCircle,
  Info,
  XCircle,
  RefreshCw
} from 'lucide-react';
import notificationService from '../services/notificationService';
import useIncusStore from '../store/incus';

const RealTimeEventDashboard = () => {
  const { instances, logs, instanceEvents, fetchInstanceEvents } = useIncusStore();
  const [events, setEvents] = useState([]);
  const [filteredEvents, setFilteredEvents] = useState([]);
  const [filters, setFilters] = useState({
    type: 'all',
    severity: 'all',
    instance: 'all',
    timeRange: '1h'
  });
  const [isPaused, setIsPaused] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [stats, setStats] = useState({});
  const eventsRef = useRef([]);
  const containerRef = useRef(null);

  const eventTypes = [
    { value: 'all', label: 'All Events' },
    { value: 'instance', label: 'Instance Events' },
    { value: 'network', label: 'Network Events' },
    { value: 'storage', label: 'Storage Events' },
    { value: 'image', label: 'Image Events' },
    { value: 'project', label: 'Project Events' },
    { value: 'operation', label: 'Operation Events' },
    { value: 'logging', label: 'System Logs' }
  ];

  const severityLevels = [
    { value: 'all', label: 'All Severities' },
    { value: 'info', label: 'Info' },
    { value: 'warning', label: 'Warning' },
    { value: 'error', label: 'Error' },
    { value: 'critical', label: 'Critical' }
  ];

  const timeRanges = [
    { value: '15m', label: 'Last 15 minutes' },
    { value: '1h', label: 'Last hour' },
    { value: '6h', label: 'Last 6 hours' },
    { value: '24h', label: 'Last 24 hours' },
    { value: 'all', label: 'All time' }
  ];

  useEffect(() => {
    // Initialize with existing logs and events
    const allEvents = [];
    
    // Add logs if available
    if (logs && logs.length > 0) {
      const transformedLogs = logs.map(transformLogToEvent).filter(Boolean);
      allEvents.push(...transformedLogs);
    }
    
    // Add instance events if available
    if (instanceEvents && instanceEvents.length > 0) {
      const transformedEvents = instanceEvents.map(transformInstanceEventToEvent).filter(Boolean);
      allEvents.push(...transformedEvents);
    }
    
    // Sort by timestamp (newest first)
    allEvents.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    eventsRef.current = [...allEvents];
    setEvents([...allEvents]);

    // Fetch latest instance events
    fetchInstanceEvents();

    // Subscribe to real-time events
    const unsubscribe = notificationService.subscribe('system_event', handleRealtimeEvent);
    
    // Subscribe to notification events (these are created when instances are created/modified)
    const unsubscribeNotifications = notificationService.subscribe('notification_added', handleNotificationEvent);

    // Set up periodic event fetching
    const intervalId = setInterval(() => {
      if (!isPaused) {
        fetchInstanceEvents(null, true);  // Force refresh to get latest events
      }
    }, 120000); // Fetch every 2 minutes instead of 30 seconds

    return () => {
      unsubscribe();
      unsubscribeNotifications();
      clearInterval(intervalId);
    };
  }, [isPaused, logs, instanceEvents]);

  useEffect(() => {
    applyFilters();
  }, [events, filters]);

  useEffect(() => {
    if (autoScroll && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [filteredEvents, autoScroll]);

  useEffect(() => {
    calculateStats();
  }, [filteredEvents]);

  const transformLogToEvent = (log) => {
    if (!log) return null;

    return {
      id: log.id || `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: log.timestamp || new Date().toISOString(),
      type: determineEventType(log),
      severity: log.level || 'info',
      title: log.action || log.message || 'System Event',
      message: log.message || log.details || '',
      instance: log.instance_name || log.instance || null,
      metadata: {
        user: log.user,
        project: log.project,
        operation_id: log.operation_id,
        source: log.source || 'system',
        ...log
      }
    };
  };

  const transformInstanceEventToEvent = (instanceEvent) => {
    if (!instanceEvent) return null;

    return {
      id: instanceEvent.id || `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: instanceEvent.timestamp || instanceEvent.created_at || new Date().toISOString(),
      type: 'instance',
      severity: determineSeverityFromEvent(instanceEvent),
      title: instanceEvent.action || instanceEvent.event_type || 'Instance Event',
      message: instanceEvent.description || instanceEvent.message || `Instance ${instanceEvent.action}`,
      instance: instanceEvent.instance_name || instanceEvent.instance?.name || null,
      metadata: {
        user: instanceEvent.user?.username || instanceEvent.user,
        project: instanceEvent.project,
        operation_id: instanceEvent.operation_id,
        source: 'instance_events',
        ...instanceEvent
      }
    };
  };

  const determineSeverityFromEvent = (event) => {
    const action = (event.action || event.event_type || '').toLowerCase();
    if (action.includes('error') || action.includes('failed') || action.includes('crashed')) {
      return 'error';
    }
    if (action.includes('warning') || action.includes('timeout')) {
      return 'warning';
    }
    if (action.includes('created') || action.includes('started') || action.includes('completed')) {
      return 'info';
    }
    return 'info';
  };

  const determineEventType = (log) => {
    if (log.instance_name || log.instance) return 'instance';
    if (log.action && log.action.includes('network')) return 'network';
    if (log.action && log.action.includes('storage')) return 'storage';
    if (log.action && log.action.includes('image')) return 'image';
    if (log.action && log.action.includes('project')) return 'project';
    if (log.operation_id) return 'operation';
    return 'logging';
  };

  const handleRealtimeEvent = (eventData) => {
    if (isPaused) return;

    const newEvent = {
      id: `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString(),
      type: eventData.type || 'logging',
      severity: eventData.severity || 'info',
      title: eventData.title || 'System Event',
      message: eventData.message || '',
      instance: eventData.instance,
      metadata: eventData.metadata || {}
    };

    eventsRef.current = [newEvent, ...eventsRef.current].slice(0, 1000); // Keep last 1000 events
    setEvents([...eventsRef.current]);
  };

  const handleNotificationEvent = (notification) => {
    if (isPaused) return;

    const newEvent = {
      id: `notification_${notification.id}`,
      timestamp: notification.timestamp,
      type: 'notification',
      severity: notification.type || 'info',
      title: notification.title,
      message: notification.message,
      instance: notification.metadata?.instance,
      metadata: {
        ...notification.metadata,
        source: 'notification_system',
        notification_id: notification.id
      }
    };

    eventsRef.current = [newEvent, ...eventsRef.current].slice(0, 1000);
    setEvents([...eventsRef.current]);
  };

  const generateSimulatedEvent = () => {
    const types = ['instance', 'network', 'storage', 'operation'];
    const severities = ['info', 'warning', 'error'];
    const actions = [
      'Instance started',
      'Instance stopped',
      'Network configuration updated',
      'Storage volume created',
      'Operation completed',
      'Resource limit exceeded',
      'Connection established',
      'Backup completed'
    ];

    const randomInstance = instances.length > 0 
      ? instances[Math.floor(Math.random() * instances.length)]
      : null;

    const newEvent = {
      id: `sim_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString(),
      type: types[Math.floor(Math.random() * types.length)],
      severity: severities[Math.floor(Math.random() * severities.length)],
      title: actions[Math.floor(Math.random() * actions.length)],
      message: `Simulated event for demonstration purposes`,
      instance: randomInstance?.name || null,
      metadata: {
        source: 'simulation',
        instance_id: randomInstance?.name,
        project: 'default'
      }
    };

    eventsRef.current = [newEvent, ...eventsRef.current].slice(0, 1000);
    setEvents([...eventsRef.current]);
  };

  const applyFilters = () => {
    let filtered = [...events];

    // Filter by type
    if (filters.type !== 'all') {
      filtered = filtered.filter(event => event.type === filters.type);
    }

    // Filter by severity
    if (filters.severity !== 'all') {
      filtered = filtered.filter(event => event.severity === filters.severity);
    }

    // Filter by instance
    if (filters.instance !== 'all') {
      filtered = filtered.filter(event => event.instance === filters.instance);
    }

    // Filter by time range
    if (filters.timeRange !== 'all') {
      const now = new Date();
      const cutoff = new Date(now);
      
      switch (filters.timeRange) {
        case '15m':
          cutoff.setMinutes(now.getMinutes() - 15);
          break;
        case '1h':
          cutoff.setHours(now.getHours() - 1);
          break;
        case '6h':
          cutoff.setHours(now.getHours() - 6);
          break;
        case '24h':
          cutoff.setDate(now.getDate() - 1);
          break;
        default:
          break;
      }

      if (filters.timeRange !== 'all') {
        filtered = filtered.filter(event => new Date(event.timestamp) >= cutoff);
      }
    }

    setFilteredEvents(filtered);
  };

  const calculateStats = () => {
    const stats = {
      total: filteredEvents.length,
      info: filteredEvents.filter(e => e.severity === 'info').length,
      warning: filteredEvents.filter(e => e.severity === 'warning').length,
      error: filteredEvents.filter(e => e.severity === 'error').length,
      critical: filteredEvents.filter(e => e.severity === 'critical').length,
      byType: {}
    };

    eventTypes.forEach(type => {
      if (type.value !== 'all') {
        stats.byType[type.value] = filteredEvents.filter(e => e.type === type.value).length;
      }
    });

    setStats(stats);
  };

  const exportEvents = () => {
    const dataStr = JSON.stringify(filteredEvents, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `events_export_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const clearEvents = () => {
    eventsRef.current = [];
    setEvents([]);
    setFilteredEvents([]);
  };

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'critical':
        return <XCircle className="h-4 w-4 text-red-600" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'warning':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      case 'info':
      default:
        return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  const getSeverityBg = (severity) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-50 border-red-200';
      case 'error':
        return 'bg-red-50 border-red-200';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200';
      case 'info':
      default:
        return 'bg-blue-50 border-blue-200';
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'instance':
        return <Server className="h-4 w-4" />;
      case 'network':
        return <Network className="h-4 w-4" />;
      case 'storage':
        return <Database className="h-4 w-4" />;
      default:
        return <Activity className="h-4 w-4" />;
    }
  };

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString() + '.' + date.getMilliseconds().toString().padStart(3, '0');
  };

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Activity className="h-6 w-6 text-blue-600" />
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Real-time Event Dashboard</h3>
              <p className="text-sm text-gray-600">Live system events and activity monitoring</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPaused(!isPaused)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${
                isPaused 
                  ? 'bg-green-100 text-green-700 hover:bg-green-200' 
                  : 'bg-red-100 text-red-700 hover:bg-red-200'
              }`}
            >
              {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              {isPaused ? 'Resume' : 'Pause'}
            </button>
            
            <button
              onClick={exportEvents}
              className="flex items-center gap-2 px-3 py-2 bg-blue-100 text-blue-700 rounded-lg text-sm font-medium hover:bg-blue-200"
            >
              <Download className="h-4 w-4" />
              Export
            </button>
            
            <button
              onClick={clearEvents}
              className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200"
            >
              <RefreshCw className="h-4 w-4" />
              Clear
            </button>
          </div>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-4">
          <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
            <div className="text-2xl font-bold text-blue-900">{stats.total || 0}</div>
            <div className="text-sm text-blue-700">Total Events</div>
          </div>
          <div className="bg-green-50 p-3 rounded-lg border border-green-200">
            <div className="text-2xl font-bold text-green-900">{stats.info || 0}</div>
            <div className="text-sm text-green-700">Info</div>
          </div>
          <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-200">
            <div className="text-2xl font-bold text-yellow-900">{stats.warning || 0}</div>
            <div className="text-sm text-yellow-700">Warnings</div>
          </div>
          <div className="bg-red-50 p-3 rounded-lg border border-red-200">
            <div className="text-2xl font-bold text-red-900">{stats.error || 0}</div>
            <div className="text-sm text-red-700">Errors</div>
          </div>
          <div className="bg-red-100 p-3 rounded-lg border border-red-300">
            <div className="text-2xl font-bold text-red-900">{stats.critical || 0}</div>
            <div className="text-sm text-red-700">Critical</div>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Event Type</label>
            <select
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {eventTypes.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Severity</label>
            <select
              value={filters.severity}
              onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {severityLevels.map(level => (
                <option key={level.value} value={level.value}>{level.label}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Instance</label>
            <select
              value={filters.instance}
              onChange={(e) => setFilters({ ...filters, instance: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Instances</option>
              {instances.map(instance => (
                <option key={instance.name} value={instance.name}>{instance.name}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Time Range</label>
            <select
              value={filters.timeRange}
              onChange={(e) => setFilters({ ...filters, timeRange: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {timeRanges.map(range => (
                <option key={range.value} value={range.value}>{range.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Auto-scroll toggle */}
        <div className="mt-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700">Auto-scroll to latest events</span>
          </label>
        </div>
      </div>

      {/* Events List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="p-4 border-b border-gray-200">
          <h4 className="font-medium text-gray-900">Live Events Stream</h4>
          {isPaused && (
            <p className="text-sm text-yellow-600 mt-1">
              Event stream is paused. Click Resume to continue receiving events.
            </p>
          )}
        </div>
        
        <div 
          ref={containerRef}
          className="h-96 overflow-y-auto"
        >
          {filteredEvents.length === 0 ? (
            <div className="flex items-center justify-center h-full text-gray-500">
              <div className="text-center">
                <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No events match the current filters</p>
              </div>
            </div>
          ) : (
            <div className="space-y-1 p-4">
              {filteredEvents.map((event) => (
                <div
                  key={event.id}
                  className={`p-3 rounded-lg border cursor-pointer hover:shadow-sm transition-shadow ${getSeverityBg(event.severity)}`}
                  onClick={() => setSelectedEvent(event)}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex items-center gap-2 mt-0.5">
                      {getSeverityIcon(event.severity)}
                      {getTypeIcon(event.type)}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-gray-900">{event.title}</span>
                        {event.instance && (
                          <span className="px-2 py-0.5 bg-gray-100 text-gray-700 text-xs rounded">
                            {event.instance}
                          </span>
                        )}
                      </div>
                      
                      {event.message && (
                        <p className="text-sm text-gray-700 mb-1">{event.message}</p>
                      )}
                      
                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatTimestamp(event.timestamp)}
                        </span>
                        <span className="capitalize">{event.type}</span>
                        <span className="capitalize">{event.severity}</span>
                      </div>
                    </div>
                    
                    <Eye className="h-4 w-4 text-gray-400" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Event Detail Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full mx-4 max-h-96 overflow-hidden">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">Event Details</h3>
                <button
                  onClick={() => setSelectedEvent(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XCircle className="h-6 w-6" />
                </button>
              </div>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-80">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Title</label>
                  <p className="text-gray-900">{selectedEvent.title}</p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700">Message</label>
                  <p className="text-gray-900">{selectedEvent.message || 'No message'}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Timestamp</label>
                    <p className="text-gray-900">{new Date(selectedEvent.timestamp).toLocaleString()}</p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Type</label>
                    <p className="text-gray-900 capitalize">{selectedEvent.type}</p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Severity</label>
                    <p className="text-gray-900 capitalize">{selectedEvent.severity}</p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Instance</label>
                    <p className="text-gray-900">{selectedEvent.instance || 'N/A'}</p>
                  </div>
                </div>
                
                {selectedEvent.metadata && Object.keys(selectedEvent.metadata).length > 0 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Metadata</label>
                    <pre className="bg-gray-100 p-3 rounded-lg text-sm overflow-x-auto">
                      {JSON.stringify(selectedEvent.metadata, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RealTimeEventDashboard;
