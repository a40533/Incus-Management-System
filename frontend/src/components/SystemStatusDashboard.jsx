import React, { useState, useEffect } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  PieChart, 
  Pie, 
  Cell, 
  LineChart, 
  Line, 
  ResponsiveContainer,
  Area,
  AreaChart
} from 'recharts';
import { 
  Download, 
  RefreshCw, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Clock,
  TrendingUp,
  TrendingDown,
  Activity,
  Shield,
  Server,
  Network
} from 'lucide-react';
import loggingService from '../services/loggingService';

const SystemStatusDashboard = ({ instances, events, networks, profiles, resourceUsage }) => {
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedReportType, setSelectedReportType] = useState('system_overview');
  const [timeRange, setTimeRange] = useState('7d');

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

  useEffect(() => {
    generateReport();
  }, [selectedReportType, timeRange]);

  const generateReport = async () => {
    setLoading(true);
    try {
      const report = await loggingService.generateReport(selectedReportType, {
        timeRange,
        filters: {}
      });
      setReportData(report);
    } catch (error) {
      console.error('Failed to generate report:', error);
    } finally {
      setLoading(false);
    }
  };

  const getEventChartData = () => {
    if (!reportData?.summary?.event_statistics) return [];
    
    return Object.entries(reportData.summary.event_statistics).map(([type, count]) => ({
      name: type.replace('_', ' ').toUpperCase(),
      value: count,
      count
    }));
  };

  const getInstanceStatusData = () => {
    if (!reportData?.summary?.instance_statistics) return [];
    
    return Object.entries(reportData.summary.instance_statistics).map(([status, count]) => ({
      name: status.toUpperCase(),
      value: count,
      count
    }));
  };

  const getResourceTrendData = () => {
    if (!resourceUsage || resourceUsage.length === 0) return [];
    
    return resourceUsage.slice(-20).map((usage, index) => ({
      time: new Date(usage.timestamp).toLocaleDateString(),
      cpu: usage.cpu_usage || 0,
      memory: ((usage.memory_usage || 0) / (1024 * 1024 * 1024)).toFixed(2), // Convert to GB
      disk: ((usage.disk_usage || 0) / (1024 * 1024 * 1024)).toFixed(2) // Convert to GB
    }));
  };

  const getSystemHealthScore = () => {
    if (!reportData) return 0;
    
    const { event_statistics, instance_statistics, average_resource_usage } = reportData.summary;
    
    let score = 100;
    
    // Deduct points for errors
    const errorCount = event_statistics?.error || 0;
    score -= Math.min(errorCount * 2, 30);
    
    // Deduct points for stopped instances
    const stoppedCount = instance_statistics?.stopped || 0;
    const totalInstances = Object.values(instance_statistics || {}).reduce((sum, count) => sum + count, 0);
    if (totalInstances > 0) {
      score -= (stoppedCount / totalInstances) * 20;
    }
    
    // Deduct points for high resource usage
    if (average_resource_usage?.cpu > 80) score -= 15;
    if (average_resource_usage?.memory > 85) score -= 10;
    if (average_resource_usage?.disk > 90) score -= 10;
    
    return Math.max(score, 0);
  };

  const exportReport = (format) => {
    if (!reportData) return;
    
    if (format === 'json') {
      loggingService.exportToJSON(reportData, `${selectedReportType}_report`);
    } else if (format === 'csv') {
      loggingService.exportToCSV(reportData, `${selectedReportType}_report`);
    }
  };

  const healthScore = getSystemHealthScore();
  const eventChartData = getEventChartData();
  const instanceStatusData = getInstanceStatusData();
  const resourceTrendData = getResourceTrendData();

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-900">Infrastructure Reports & Analytics</h2>
          <div className="flex items-center gap-3">
            <select
              value={selectedReportType}
              onChange={(e) => setSelectedReportType(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value="system_overview">System Overview</option>
              <option value="security_audit">Security Audit</option>
              <option value="performance_analysis">Performance Analysis</option>
              <option value="user_activity">User Activity</option>
              <option value="error_analysis">Error Analysis</option>
            </select>
            
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value="1d">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
            
            <button
              onClick={generateReport}
              disabled={loading}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <button
            onClick={() => exportReport('json')}
            className="flex items-center gap-2 bg-green-600 text-white px-3 py-2 rounded-lg hover:bg-green-700 text-sm"
          >
            <Download className="h-4 w-4" />
            Export JSON
          </button>
          
          <button
            onClick={() => exportReport('csv')}
            className="flex items-center gap-2 bg-purple-600 text-white px-3 py-2 rounded-lg hover:bg-purple-700 text-sm"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
          <span className="ml-2 text-gray-600">Generating report...</span>
        </div>
      ) : reportData ? (
        <>
          {/* System Health Score */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">System Health Score</h3>
              <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${
                healthScore >= 90 ? 'bg-green-100 text-green-800' :
                healthScore >= 70 ? 'bg-yellow-100 text-yellow-800' :
                'bg-red-100 text-red-800'
              }`}>
                {healthScore >= 90 ? <CheckCircle className="h-4 w-4" /> :
                 healthScore >= 70 ? <AlertTriangle className="h-4 w-4" /> :
                 <XCircle className="h-4 w-4" />}
                {healthScore.toFixed(0)}%
              </div>
            </div>
            
            <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
              <div 
                className={`h-3 rounded-full transition-all duration-500 ${
                  healthScore >= 90 ? 'bg-green-500' :
                  healthScore >= 70 ? 'bg-yellow-500' :
                  'bg-red-500'
                }`}
                style={{ width: `${healthScore}%` }}
              ></div>
            </div>
            
            {reportData.recommendations && reportData.recommendations.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-medium text-gray-900">Recommendations:</h4>
                {reportData.recommendations.map((rec, index) => (
                  <div key={index} className={`flex items-start gap-2 p-3 rounded-lg ${
                    rec.type === 'critical' ? 'bg-red-50 border border-red-200' :
                    rec.type === 'warning' ? 'bg-yellow-50 border border-yellow-200' :
                    'bg-blue-50 border border-blue-200'
                  }`}>
                    <AlertTriangle className={`h-4 w-4 mt-0.5 ${
                      rec.type === 'critical' ? 'text-red-600' :
                      rec.type === 'warning' ? 'text-yellow-600' :
                      'text-blue-600'
                    }`} />
                    <div>
                      <p className="font-medium text-sm">{rec.title}</p>
                      <p className="text-sm text-gray-600">{rec.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Event Distribution */}
            {eventChartData.length > 0 && (
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Event Distribution</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={eventChartData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {eventChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Instance Status */}
            {instanceStatusData.length > 0 && (
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Instance Status</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={instanceStatusData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#8884d8" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Resource Usage Trends */}
            {resourceTrendData.length > 0 && (
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 lg:col-span-2">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Resource Usage Trends</h3>
                <ResponsiveContainer width="100%" height={400}>
                  <AreaChart data={resourceTrendData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="time" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Area type="monotone" dataKey="cpu" stackId="1" stroke="#8884d8" fill="#8884d8" name="CPU %" />
                    <Area type="monotone" dataKey="memory" stackId="2" stroke="#82ca9d" fill="#82ca9d" name="Memory (GB)" />
                    <Area type="monotone" dataKey="disk" stackId="3" stroke="#ffc658" fill="#ffc658" name="Disk (GB)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Summary Statistics */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Report Summary</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Activity className="h-5 w-5 text-blue-600" />
                  <span className="font-medium text-blue-900">Total Events</span>
                </div>
                <p className="text-2xl font-bold text-blue-900">
                  {reportData.summary?.total_events || 0}
                </p>
              </div>
              
              <div className="bg-green-50 p-4 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Server className="h-5 w-5 text-green-600" />
                  <span className="font-medium text-green-900">Total Instances</span>
                </div>
                <p className="text-2xl font-bold text-green-900">
                  {reportData.summary?.total_instances || 0}
                </p>
              </div>
              
              <div className="bg-purple-50 p-4 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Network className="h-5 w-5 text-purple-600" />
                  <span className="font-medium text-purple-900">Networks</span>
                </div>
                <p className="text-2xl font-bold text-purple-900">
                  {networks?.length || 0}
                </p>
              </div>
              
              <div className="bg-orange-50 p-4 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="h-5 w-5 text-orange-600" />
                  <span className="font-medium text-orange-900">Profiles</span>
                </div>
                <p className="text-2xl font-bold text-orange-900">
                  {profiles?.length || 0}
                </p>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="bg-white p-12 rounded-xl shadow-sm border border-gray-200 text-center">
          <Activity className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">No report data available. Please generate a report.</p>
        </div>
      )}
    </div>
  );
};

export default SystemStatusDashboard;
