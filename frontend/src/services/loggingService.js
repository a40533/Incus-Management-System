import { API_BASE_URL } from "../utils/constants";
import Cookies from "js-cookie";

class CentralizedLoggingService {
  constructor() {
    this.eventTypes = [
      'created', 'started', 'stopped', 'restarted', 'deleted',
      'backup_created', 'snapshot_created', 'config_changed',
      'package_install', 'command_execution', 'terminal_access',
      'network_changed', 'profile_changed', 'error', 'other'
    ];
    
    this.logLevels = ['DEBUG', 'INFO', 'WARNING', 'ERROR', 'CRITICAL'];
  }

  // Helper function for API calls
  async makeApiRequest(endpoint, options = {}) {
    const accessToken = Cookies.get('access_token');
    const headers = {
      'Content-Type': 'application/json',
      ...(accessToken && { 'Authorization': `Bearer ${accessToken}` }),
      ...options.headers
    };
    
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }
    
    return response.json();
  }

  // Fetch all events with filtering options
  async getEvents(filters = {}) {
    try {
      let endpoint = 'instance-events/';
      const params = new URLSearchParams();
      
      if (filters.event_type) params.append('event_type', filters.event_type);
      if (filters.user_id) params.append('user_id', filters.user_id);
      if (filters.instance_id) params.append('instance_id', filters.instance_id);
      if (filters.start_date) params.append('start_date', filters.start_date);
      if (filters.end_date) params.append('end_date', filters.end_date);
      if (filters.limit) params.append('limit', filters.limit);
      
      if (params.toString()) {
        endpoint += `?${params.toString()}`;
      }
      
      const data = await this.makeApiRequest(endpoint);
      return Array.isArray(data) ? data : (data.results || []);
    } catch (error) {
      console.error('Failed to fetch events:', error);
      return [];
    }
  }

  // Fetch events for a specific instance
  async getInstanceEvents(instanceId, filters = {}) {
    try {
      const endpoint = `instance-events/instance_events/?instance_id=${instanceId}`;
      const data = await this.makeApiRequest(endpoint);
      return Array.isArray(data) ? data : (data.results || []);
    } catch (error) {
      console.error('Failed to fetch instance events:', error);
      return [];
    }
  }

  // Create a new event log entry
  async logEvent(eventData) {
    try {
      const data = await this.makeApiRequest('instance-events/', {
        method: 'POST',
        body: JSON.stringify(eventData)
      });
      return data;
    } catch (error) {
      console.error('Failed to log event:', error);
      throw error;
    }
  }

  // Generate comprehensive reports
  async generateReport(reportType, options = {}) {
    try {
      const timeRange = options.timeRange || '7d';
      const endDate = new Date();
      const startDate = new Date();
      
      // Calculate start date based on time range
      switch (timeRange) {
        case '1d':
          startDate.setDate(endDate.getDate() - 1);
          break;
        case '7d':
          startDate.setDate(endDate.getDate() - 7);
          break;
        case '30d':
          startDate.setDate(endDate.getDate() - 30);
          break;
        case '90d':
          startDate.setDate(endDate.getDate() - 90);
          break;
        default:
          startDate.setDate(endDate.getDate() - 7);
      }

      const filters = {
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString(),
        ...options.filters
      };

      switch (reportType) {
        case 'system_overview':
          return await this.generateSystemOverviewReport(filters);
        case 'security_audit':
          return await this.generateSecurityAuditReport(filters);
        case 'performance_analysis':
          return await this.generatePerformanceReport(filters);
        case 'user_activity':
          return await this.generateUserActivityReport(filters);
        case 'error_analysis':
          return await this.generateErrorAnalysisReport(filters);
        default:
          return await this.generateSystemOverviewReport(filters);
      }
    } catch (error) {
      console.error('Failed to generate report:', error);
      throw error;
    }
  }

  // System Overview Report
  async generateSystemOverviewReport(filters) {
    const [events, instances, resourceUsage] = await Promise.all([
      this.getEvents(filters),
      this.makeApiRequest('instances/'),
      this.makeApiRequest('instance-resource-usage/')
    ]);

    const instancesList = Array.isArray(instances) ? instances : (instances.results || []);
    const resourceList = Array.isArray(resourceUsage) ? resourceUsage : (resourceUsage.results || []);

    // Event statistics
    const eventStats = events.reduce((acc, event) => {
      acc[event.event_type] = (acc[event.event_type] || 0) + 1;
      return acc;
    }, {});

    // Instance statistics
    const instanceStats = instancesList.reduce((acc, instance) => {
      acc[instance.status] = (acc[instance.status] || 0) + 1;
      return acc;
    }, {});

    // Resource utilization
    const avgResourceUsage = resourceList.length > 0 ? {
      cpu: resourceList.reduce((sum, r) => sum + (r.cpu_usage || 0), 0) / resourceList.length,
      memory: resourceList.reduce((sum, r) => sum + (r.memory_usage || 0), 0) / resourceList.length,
      disk: resourceList.reduce((sum, r) => sum + (r.disk_usage || 0), 0) / resourceList.length
    } : { cpu: 0, memory: 0, disk: 0 };

    return {
      reportType: 'system_overview',
      timestamp: new Date().toISOString(),
      period: filters,
      summary: {
        total_events: events.length,
        total_instances: instancesList.length,
        event_statistics: eventStats,
        instance_statistics: instanceStats,
        average_resource_usage: avgResourceUsage
      },
      events: events.slice(0, 100), // Last 100 events
      instances: instancesList,
      recommendations: this.generateRecommendations(eventStats, instanceStats, avgResourceUsage)
    };
  }

  // Security Audit Report
  async generateSecurityAuditReport(filters) {
    const events = await this.getEvents({
      ...filters,
      event_type: 'error'
    });

    const securityEvents = events.filter(event => 
      event.description.toLowerCase().includes('failed') ||
      event.description.toLowerCase().includes('error') ||
      event.description.toLowerCase().includes('unauthorized') ||
      event.event_type === 'error'
    );

    const userActivities = events.reduce((acc, event) => {
      const username = event.user?.username || 'unknown';
      if (!acc[username]) {
        acc[username] = { events: 0, errors: 0, lastActivity: null };
      }
      acc[username].events++;
      if (event.event_type === 'error') acc[username].errors++;
      if (!acc[username].lastActivity || new Date(event.timestamp) > new Date(acc[username].lastActivity)) {
        acc[username].lastActivity = event.timestamp;
      }
      return acc;
    }, {});

    return {
      reportType: 'security_audit',
      timestamp: new Date().toISOString(),
      period: filters,
      summary: {
        total_security_events: securityEvents.length,
        unique_users: Object.keys(userActivities).length,
        high_risk_users: Object.entries(userActivities)
          .filter(([_, data]) => data.errors > 5)
          .map(([username, data]) => ({ username, ...data }))
      },
      security_events: securityEvents,
      user_activities: userActivities,
      recommendations: this.generateSecurityRecommendations(securityEvents, userActivities)
    };
  }

  // Performance Analysis Report
  async generatePerformanceReport(filters) {
    const resourceUsage = await this.makeApiRequest('instance-resource-usage/');
    const resourceList = Array.isArray(resourceUsage) ? resourceUsage : (resourceUsage.results || []);
    
    // Filter by date range
    const filteredResources = resourceList.filter(resource => {
      const timestamp = new Date(resource.timestamp);
      const startDate = new Date(filters.start_date);
      const endDate = new Date(filters.end_date);
      return timestamp >= startDate && timestamp <= endDate;
    });

    // Calculate performance metrics
    const performanceMetrics = this.calculatePerformanceMetrics(filteredResources);
    
    return {
      reportType: 'performance_analysis',
      timestamp: new Date().toISOString(),
      period: filters,
      summary: performanceMetrics,
      resource_data: filteredResources,
      recommendations: this.generatePerformanceRecommendations(performanceMetrics)
    };
  }

  // Helper methods for generating recommendations
  generateRecommendations(eventStats, instanceStats, resourceUsage) {
    const recommendations = [];
    
    if (eventStats.error > 10) {
      recommendations.push({
        type: 'warning',
        title: 'High Error Rate',
        description: `${eventStats.error} errors detected. Review system logs for recurring issues.`
      });
    }
    
    if (resourceUsage.cpu > 80) {
      recommendations.push({
        type: 'critical',
        title: 'High CPU Usage',
        description: 'Average CPU usage exceeds 80%. Consider scaling or optimizing workloads.'
      });
    }
    
    if (instanceStats.stopped > instanceStats.running) {
      recommendations.push({
        type: 'info',
        title: 'Instance Utilization',
        description: 'More instances are stopped than running. Consider resource optimization.'
      });
    }
    
    return recommendations;
  }

  generateSecurityRecommendations(securityEvents, userActivities) {
    const recommendations = [];
    
    if (securityEvents.length > 20) {
      recommendations.push({
        type: 'critical',
        title: 'High Security Event Volume',
        description: 'Unusual number of security events detected. Investigate immediately.'
      });
    }
    
    Object.entries(userActivities).forEach(([username, data]) => {
      if (data.errors > 10) {
        recommendations.push({
          type: 'warning',
          title: `High Error Rate for User: ${username}`,
          description: `User ${username} has ${data.errors} errors. Review user permissions and activities.`
        });
      }
    });
    
    return recommendations;
  }

  calculatePerformanceMetrics(resourceData) {
    if (resourceData.length === 0) {
      return { avg_cpu: 0, avg_memory: 0, avg_disk: 0, peak_cpu: 0, peak_memory: 0, peak_disk: 0 };
    }

    const metrics = resourceData.reduce((acc, resource) => {
      acc.totalCpu += resource.cpu_usage || 0;
      acc.totalMemory += resource.memory_usage || 0;
      acc.totalDisk += resource.disk_usage || 0;
      acc.peakCpu = Math.max(acc.peakCpu, resource.cpu_usage || 0);
      acc.peakMemory = Math.max(acc.peakMemory, resource.memory_usage || 0);
      acc.peakDisk = Math.max(acc.peakDisk, resource.disk_usage || 0);
      return acc;
    }, {
      totalCpu: 0,
      totalMemory: 0,
      totalDisk: 0,
      peakCpu: 0,
      peakMemory: 0,
      peakDisk: 0
    });

    return {
      avg_cpu: metrics.totalCpu / resourceData.length,
      avg_memory: metrics.totalMemory / resourceData.length,
      avg_disk: metrics.totalDisk / resourceData.length,
      peak_cpu: metrics.peakCpu,
      peak_memory: metrics.peakMemory,
      peak_disk: metrics.peakDisk,
      data_points: resourceData.length
    };
  }

  generatePerformanceRecommendations(metrics) {
    const recommendations = [];
    
    if (metrics.peak_cpu > 95) {
      recommendations.push({
        type: 'critical',
        title: 'CPU Saturation Detected',
        description: 'Peak CPU usage reached 95%+. Immediate scaling required.'
      });
    }
    
    if (metrics.avg_cpu > 70) {
      recommendations.push({
        type: 'warning',
        title: 'High Average CPU Usage',
        description: 'Average CPU usage is high. Consider load balancing or scaling.'
      });
    }
    
    if (metrics.peak_memory > 90) {
      recommendations.push({
        type: 'warning',
        title: 'Memory Pressure',
        description: 'Peak memory usage is high. Monitor for memory leaks and consider scaling.'
      });
    }
    
    return recommendations;
  }

  // Export functions
  exportToJSON(data, filename = 'report') {
    const dataStr = JSON.stringify(data, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  exportToCSV(data, filename = 'report') {
    // Convert JSON data to CSV format
    if (!data || !Array.isArray(data.events)) return;
    
    let csvContent = 'Timestamp,Event Type,Description,User,Instance,Metadata\n';
    
    data.events.forEach(event => {
      const row = [
        event.timestamp,
        event.event_type,
        `"${event.description.replace(/"/g, '""')}"`,
        event.user?.username || 'System',
        event.instance?.name || 'N/A',
        `"${JSON.stringify(event.metadata || {}).replace(/"/g, '""')}"`
      ].join(',');
      csvContent += row + '\n';
    });
    
    const dataBlob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
}

// Create a singleton instance
const loggingService = new CentralizedLoggingService();
export default loggingService;
