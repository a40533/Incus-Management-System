import React, { useState, useEffect } from 'react';
import { 
  AlertCircle, 
  Shield, 
  Activity, 
  TrendingDown, 
  TrendingUp, 
  Server, 
  Network, 
  Database,
  Clock,
  Bell
} from 'lucide-react';
import notificationService from '../services/notificationService';
import useIncusStore from '../store/incus';

const SystemStatusMonitor = () => {
  const { instances, resourceUsage, loading } = useIncusStore();
  const [systemHealth, setSystemHealth] = useState({});
  const [alerts, setAlerts] = useState([]);
  const [thresholds, setThresholds] = useState({
    cpu: { warning: 70, critical: 85 },
    memory: { warning: 80, critical: 90 },
    disk: { warning: 85, critical: 95 },
    errorRate: { warning: 10, critical: 20 },
    downInstances: { warning: 20, critical: 40 } // percentage
  });

  useEffect(() => {
    if (!loading && instances.length > 0) {
      analyzeSystemHealth();
    }
    
    // Send a test notification when the component first loads
    if (!loading) {
      notificationService.createNotification({
        title: 'System Monitor Initialized',
        message: 'System monitoring is now active and watching for events.',
        type: 'info',
        severity: 'info',
        timestamp: new Date().toISOString(),
        persistent: false
      });
    }
  }, [instances, resourceUsage, loading]);

  useEffect(() => {
    // Set up periodic health checks and data fetching
    const interval = setInterval(() => {
      if (!loading) {
        // Re-fetch instances to get latest status (force refresh)
        const { fetchInstances, fetchInstanceEvents } = useIncusStore.getState();
        fetchInstances(true);  // Force refresh
        fetchInstanceEvents(null, true);  // Force refresh
        
        // Analyze health with updated data
        if (instances.length > 0) {
          analyzeSystemHealth();
        }
      }
    }, 300000); // Check every 5 minutes instead of 1 minute

    return () => clearInterval(interval);
  }, [loading, instances]);

  const analyzeSystemHealth = () => {
    const health = calculateSystemHealth();
    setSystemHealth(health);
    
    // Check for threshold violations and create alerts
    checkThresholds(health);
  };

  const calculateSystemHealth = () => {
    // Calculate instance statistics
    const totalInstances = instances.length;
    const runningInstances = instances.filter(i => i.status === 'running' || i.status === 'Running').length;
    const stoppedInstances = instances.filter(i => i.status === 'stopped' || i.status === 'Stopped').length;
    const errorInstances = instances.filter(i => i.status === 'error' || i.status === 'Error').length;
    
    const instanceAvailability = totalInstances > 0 ? (runningInstances / totalInstances) * 100 : 100;
    const errorRate = totalInstances > 0 ? (errorInstances / totalInstances) * 100 : 0;

    // Calculate average resource usage
    const avgResourceUsage = calculateAverageResourceUsage();

    // Calculate overall health score
    const healthScore = calculateHealthScore({
      instanceAvailability,
      errorRate,
      resourceUsage: avgResourceUsage
    });

    return {
      healthScore,
      instanceAvailability,
      errorRate,
      totalInstances,
      runningInstances,
      stoppedInstances,
      errorInstances,
      resourceUsage: avgResourceUsage,
      lastUpdated: new Date().toISOString()
    };
  };

  const calculateAverageResourceUsage = () => {
    if (!resourceUsage || resourceUsage.length === 0) {
      return { cpu: 0, memory: 0, disk: 0 };
    }

    // Get recent resource data (last 10 entries)
    const recentData = resourceUsage.slice(-10);
    
    const totals = recentData.reduce(
      (acc, curr) => ({
        cpu: acc.cpu + (curr.cpu_usage || 0),
        memory: acc.memory + (curr.memory_usage || 0),
        disk: acc.disk + (curr.disk_usage || 0)
      }),
      { cpu: 0, memory: 0, disk: 0 }
    );

    return {
      cpu: totals.cpu / recentData.length,
      memory: totals.memory / recentData.length,
      disk: totals.disk / recentData.length
    };
  };

  const calculateHealthScore = ({ instanceAvailability, errorRate, resourceUsage }) => {
    let score = 100;

    // Deduct points for low instance availability
    score -= (100 - instanceAvailability) * 0.5;

    // Deduct points for errors
    score -= errorRate * 2;

    // Deduct points for high resource usage
    if (resourceUsage.cpu > thresholds.cpu.critical) score -= 20;
    else if (resourceUsage.cpu > thresholds.cpu.warning) score -= 10;

    if (resourceUsage.memory > thresholds.memory.critical) score -= 15;
    else if (resourceUsage.memory > thresholds.memory.warning) score -= 8;

    if (resourceUsage.disk > thresholds.disk.critical) score -= 15;
    else if (resourceUsage.disk > thresholds.disk.warning) score -= 8;

    return Math.max(0, Math.round(score));
  };

  const checkThresholds = (health) => {
    const newAlerts = [];

    // Check CPU usage
    if (health.resourceUsage.cpu > thresholds.cpu.critical) {
      newAlerts.push(createAlert('critical', 'CPU Usage Critical', 
        `CPU usage is at ${health.resourceUsage.cpu.toFixed(1)}%, exceeding critical threshold of ${thresholds.cpu.critical}%`));
    } else if (health.resourceUsage.cpu > thresholds.cpu.warning) {
      newAlerts.push(createAlert('warning', 'CPU Usage High', 
        `CPU usage is at ${health.resourceUsage.cpu.toFixed(1)}%, exceeding warning threshold of ${thresholds.cpu.warning}%`));
    }

    // Check Memory usage
    if (health.resourceUsage.memory > thresholds.memory.critical) {
      newAlerts.push(createAlert('critical', 'Memory Usage Critical', 
        `Memory usage is at ${health.resourceUsage.memory.toFixed(1)}%, exceeding critical threshold of ${thresholds.memory.critical}%`));
    } else if (health.resourceUsage.memory > thresholds.memory.warning) {
      newAlerts.push(createAlert('warning', 'Memory Usage High', 
        `Memory usage is at ${health.resourceUsage.memory.toFixed(1)}%, exceeding warning threshold of ${thresholds.memory.warning}%`));
    }

    // Check Disk usage
    if (health.resourceUsage.disk > thresholds.disk.critical) {
      newAlerts.push(createAlert('critical', 'Disk Usage Critical', 
        `Disk usage is at ${health.resourceUsage.disk.toFixed(1)}%, exceeding critical threshold of ${thresholds.disk.critical}%`));
    } else if (health.resourceUsage.disk > thresholds.disk.warning) {
      newAlerts.push(createAlert('warning', 'Disk Usage High', 
        `Disk usage is at ${health.resourceUsage.disk.toFixed(1)}%, exceeding warning threshold of ${thresholds.disk.warning}%`));
    }

    // Check error rate
    if (health.errorRate > thresholds.errorRate.critical) {
      newAlerts.push(createAlert('critical', 'High Error Rate', 
        `${health.errorRate.toFixed(1)}% of instances are in error state`));
    } else if (health.errorRate > thresholds.errorRate.warning) {
      newAlerts.push(createAlert('warning', 'Elevated Error Rate', 
        `${health.errorRate.toFixed(1)}% of instances are in error state`));
    }

    // Check instance availability
    if (health.instanceAvailability < (100 - thresholds.downInstances.critical)) {
      newAlerts.push(createAlert('critical', 'Low Instance Availability', 
        `Only ${health.instanceAvailability.toFixed(1)}% of instances are running`));
    } else if (health.instanceAvailability < (100 - thresholds.downInstances.warning)) {
      newAlerts.push(createAlert('warning', 'Reduced Instance Availability', 
        `${health.instanceAvailability.toFixed(1)}% of instances are running`));
    }

    // Check overall health score
    if (health.healthScore < 50) {
      newAlerts.push(createAlert('critical', 'Critical System Health', 
        `System health score is ${health.healthScore}. Immediate attention required.`));
    } else if (health.healthScore < 70) {
      newAlerts.push(createAlert('warning', 'Poor System Health', 
        `System health score is ${health.healthScore}. System optimization recommended.`));
    }

    // Send new alerts to notification service only
    newAlerts.forEach(alert => {
      notificationService.processAlert(alert);
    });

    // Don't display alerts locally - they should appear in notifications
    // setAlerts(newAlerts);
  };

  const createAlert = (severity, title, message) => ({
    id: `system_${severity}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    title,
    message,
    type: severity,
    severity,
    timestamp: new Date().toISOString(),
    source: 'system_monitor',
    metadata: {
      systemHealth,
      thresholds
    },
    actions: [
      { type: 'view_dashboard', label: 'View Dashboard' },
      { type: 'acknowledge', label: 'Acknowledge' }
    ],
    persistent: severity === 'critical'
  });

  const getHealthScoreColor = (score) => {
    if (score >= 90) return 'text-green-600';
    if (score >= 70) return 'text-yellow-600';
    if (score >= 50) return 'text-orange-600';
    return 'text-red-600';
  };

  const getHealthScoreBg = (score) => {
    if (score >= 90) return 'bg-green-100 border-green-200';
    if (score >= 70) return 'bg-yellow-100 border-yellow-200';
    if (score >= 50) return 'bg-orange-100 border-orange-200';
    return 'bg-red-100 border-red-200';
  };

  const getUsageColor = (usage, thresholds) => {
    if (usage > thresholds.critical) return 'text-red-600 bg-red-100';
    if (usage > thresholds.warning) return 'text-yellow-600 bg-yellow-100';
    return 'text-green-600 bg-green-100';
  };

  if (loading || !systemHealth.lastUpdated) {
    return (
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="flex items-center gap-3">
          <Activity className="h-6 w-6 text-blue-600 animate-pulse" />
          <div>
            <h3 className="text-lg font-semibold text-gray-900">System Health Monitor</h3>
            <p className="text-sm text-gray-600">Analyzing system health...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* System Health Overview */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-blue-600" />
            <div>
              <h3 className="text-lg font-semibold text-gray-900">System Health Monitor</h3>
              <p className="text-sm text-gray-600">
                Last updated: {new Date(systemHealth.lastUpdated).toLocaleString()}
              </p>
            </div>
          </div>
          
          <div className={`px-4 py-2 rounded-lg border ${getHealthScoreBg(systemHealth.healthScore)}`}>
            <div className="text-center">
              <div className={`text-2xl font-bold ${getHealthScoreColor(systemHealth.healthScore)}`}>
                {systemHealth.healthScore}%
              </div>
              <div className="text-xs text-gray-600">Health Score</div>
            </div>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Instance Availability */}
          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
            <div className="flex items-center gap-2 mb-2">
              <Server className="h-5 w-5 text-blue-600" />
              <span className="font-medium text-blue-900">Instance Availability</span>
            </div>
            <div className="text-2xl font-bold text-blue-900">
              {systemHealth.instanceAvailability.toFixed(1)}%
            </div>
            <div className="text-sm text-blue-700">
              {systemHealth.runningInstances}/{systemHealth.totalInstances} running
            </div>
          </div>

          {/* Error Rate */}
          <div className={`p-4 rounded-lg border ${getUsageColor(systemHealth.errorRate, thresholds.errorRate)}`}>
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="h-5 w-5" />
              <span className="font-medium">Error Rate</span>
            </div>
            <div className="text-2xl font-bold">
              {systemHealth.errorRate.toFixed(1)}%
            </div>
            <div className="text-sm opacity-80">
              {systemHealth.errorInstances} instances
            </div>
          </div>

          {/* CPU Usage */}
          <div className={`p-4 rounded-lg border ${getUsageColor(systemHealth.resourceUsage.cpu, thresholds.cpu)}`}>
            <div className="flex items-center gap-2 mb-2">
              <Activity className="h-5 w-5" />
              <span className="font-medium">CPU Usage</span>
            </div>
            <div className="text-2xl font-bold">
              {systemHealth.resourceUsage.cpu.toFixed(1)}%
            </div>
            <div className="text-sm opacity-80">
              Average utilization
            </div>
          </div>

          {/* Memory Usage */}
          <div className={`p-4 rounded-lg border ${getUsageColor(systemHealth.resourceUsage.memory, thresholds.memory)}`}>
            <div className="flex items-center gap-2 mb-2">
              <Database className="h-5 w-5" />
              <span className="font-medium">Memory Usage</span>
            </div>
            <div className="text-2xl font-bold">
              {systemHealth.resourceUsage.memory.toFixed(1)}%
            </div>
            <div className="text-sm opacity-80">
              Average utilization
            </div>
          </div>
        </div>
      </div>

      {/* Threshold Configuration */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Alert Thresholds</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(thresholds).map(([key, threshold]) => (
            <div key={key} className="bg-gray-50 p-4 rounded-lg">
              <h4 className="font-medium text-gray-900 mb-2 capitalize">
                {key.replace(/([A-Z])/g, ' $1').trim()}
              </h4>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-yellow-600">Warning:</span>
                  <span>{threshold.warning}%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-red-600">Critical:</span>
                  <span>{threshold.critical}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SystemStatusMonitor;
