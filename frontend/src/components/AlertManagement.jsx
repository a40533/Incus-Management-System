import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Edit2, 
  Trash2, 
  Power, 
  Save, 
  X, 
  AlertTriangle, 
  Clock, 
  Users, 
  Server,
  Bell,
  Mail,
  Volume2,
  Settings,
  Filter
} from 'lucide-react';
import notificationService from '../services/notificationService';

const AlertManagement = () => {
  const [alertRules, setAlertRules] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadAlertRules();
  }, []);

  const loadAlertRules = () => {
    const rules = notificationService.getAlertRules();
    setAlertRules(rules);
  };

  const handleCreateRule = (ruleData) => {
    const newRule = notificationService.createAlertRule(ruleData);
    loadAlertRules();
    setShowCreateModal(false);
  };

  const handleUpdateRule = (ruleId, updates) => {
    notificationService.updateAlertRule(ruleId, updates);
    loadAlertRules();
    setEditingRule(null);
  };

  const handleDeleteRule = (ruleId) => {
    if (window.confirm('Are you sure you want to delete this alert rule?')) {
      notificationService.deleteAlertRule(ruleId);
      loadAlertRules();
    }
  };

  const handleToggleRule = (ruleId) => {
    const rule = alertRules.find(r => r.id === ruleId);
    if (rule) {
      notificationService.updateAlertRule(ruleId, { enabled: !rule.enabled });
      loadAlertRules();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Alert Management</h2>
          <p className="text-gray-600 mt-1">Create and manage notification alert rules</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
        >
          <Plus className="h-4 w-4" />
          Create Alert Rule
        </button>
      </div>

      {/* Alert Rules List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Alert Rules</h3>
          
          {alertRules.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Bell className="h-12 w-12 mx-auto mb-3 text-gray-300" />
              <p>No alert rules configured</p>
              <button
                onClick={() => setShowCreateModal(true)}
                className="text-blue-600 hover:text-blue-700 mt-2"
              >
                Create your first alert rule
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {alertRules.map((rule) => (
                <AlertRuleCard
                  key={rule.id}
                  rule={rule}
                  onEdit={(rule) => setEditingRule(rule)}
                  onDelete={handleDeleteRule}
                  onToggle={handleToggleRule}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create Alert Rule Modal */}
      {showCreateModal && (
        <AlertRuleModal
          onSave={handleCreateRule}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {/* Edit Alert Rule Modal */}
      {editingRule && (
        <AlertRuleModal
          rule={editingRule}
          onSave={(data) => handleUpdateRule(editingRule.id, data)}
          onClose={() => setEditingRule(null)}
          isEditing
        />
      )}
    </div>
  );
};

// Alert Rule Card Component
const AlertRuleCard = ({ rule, onEdit, onDelete, onToggle }) => {
  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical':
        return 'text-red-600 bg-red-100';
      case 'error':
        return 'text-red-500 bg-red-50';
      case 'warning':
        return 'text-yellow-600 bg-yellow-100';
      default:
        return 'text-blue-600 bg-blue-100';
    }
  };

  return (
    <div className={`border rounded-lg p-4 ${rule.enabled ? 'border-gray-200' : 'border-gray-100 bg-gray-50'}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h4 className={`font-medium ${rule.enabled ? 'text-gray-900' : 'text-gray-500'}`}>
              {rule.name}
            </h4>
            <span className={`px-2 py-1 text-xs rounded-full ${getSeverityColor(rule.severity)}`}>
              {rule.severity || 'all'}
            </span>
            <span className={`px-2 py-1 text-xs rounded-full ${
              rule.enabled 
                ? 'bg-green-100 text-green-700' 
                : 'bg-gray-100 text-gray-500'
            }`}>
              {rule.enabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>
          
          <p className={`text-sm mb-3 ${rule.enabled ? 'text-gray-600' : 'text-gray-400'}`}>
            {rule.description}
          </p>
          
          <div className="flex items-center gap-4 text-xs text-gray-500">
            {rule.eventTypes && rule.eventTypes.length > 0 && (
              <span className="flex items-center gap-1">
                <Filter className="h-3 w-3" />
                Events: {rule.eventTypes.join(', ')}
              </span>
            )}
            {rule.instanceFilters && rule.instanceFilters.length > 0 && (
              <span className="flex items-center gap-1">
                <Server className="h-3 w-3" />
                Instances: {rule.instanceFilters.length}
              </span>
            )}
            {rule.timeConstraints && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Time limits
              </span>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => onToggle(rule.id)}
            className={`p-2 rounded-lg transition ${
              rule.enabled 
                ? 'text-green-600 hover:bg-green-50' 
                : 'text-gray-400 hover:bg-gray-100'
            }`}
            title={rule.enabled ? 'Disable rule' : 'Enable rule'}
          >
            <Power className="h-4 w-4" />
          </button>
          <button
            onClick={() => onEdit(rule)}
            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
            title="Edit rule"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => onDelete(rule.id)}
            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
            title="Delete rule"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

// Alert Rule Modal Component
const AlertRuleModal = ({ rule, onSave, onClose, isEditing = false }) => {
  const [formData, setFormData] = useState({
    name: rule?.name || '',
    title: rule?.title || '',
    description: rule?.description || '',
    enabled: rule?.enabled !== false,
    eventTypes: rule?.eventTypes || [],
    severity: rule?.severity || 'all',
    instanceFilters: rule?.instanceFilters || [],
    userFilters: rule?.userFilters || [],
    notificationType: rule?.notificationType || 'warning',
    customMessage: rule?.customMessage || '',
    persistent: rule?.persistent || false,
    timeConstraints: rule?.timeConstraints || {},
    actions: rule?.actions || []
  });

  const eventTypeOptions = [
    'created', 'started', 'stopped', 'restarted', 'deleted',
    'backup_created', 'snapshot_created', 'config_changed',
    'package_install', 'command_execution', 'terminal_access',
    'network_changed', 'profile_changed', 'error', 'other'
  ];

  const severityOptions = [
    { value: 'all', label: 'All' },
    { value: 'info', label: 'Info' },
    { value: 'warning', label: 'Warning' },
    { value: 'error', label: 'Error' },
    { value: 'critical', label: 'Critical' }
  ];

  const notificationTypeOptions = [
    { value: 'info', label: 'Info' },
    { value: 'warning', label: 'Warning' },
    { value: 'error', label: 'Error' },
    { value: 'critical', label: 'Critical' }
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(formData);
  };

  const handleEventTypeChange = (eventType, checked) => {
    setFormData(prev => ({
      ...prev,
      eventTypes: checked 
        ? [...prev.eventTypes, eventType]
        : prev.eventTypes.filter(t => t !== eventType)
    }));
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">
              {isEditing ? 'Edit Alert Rule' : 'Create Alert Rule'}
            </h2>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Rule Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Alert Title
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              rows={3}
            />
          </div>

          {/* Event Types */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Event Types (leave empty for all)
            </label>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
              {eventTypeOptions.map(eventType => (
                <label key={eventType} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={formData.eventTypes.includes(eventType)}
                    onChange={(e) => handleEventTypeChange(eventType, e.target.checked)}
                    className="rounded"
                  />
                  <span className="text-sm">{eventType.replace('_', ' ')}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Severity and Notification Type */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Severity Filter
              </label>
              <select
                value={formData.severity}
                onChange={(e) => setFormData(prev => ({ ...prev, severity: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              >
                {severityOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Notification Type
              </label>
              <select
                value={formData.notificationType}
                onChange={(e) => setFormData(prev => ({ ...prev, notificationType: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              >
                {notificationTypeOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Custom Message */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Custom Message (optional)
            </label>
            <textarea
              value={formData.customMessage}
              onChange={(e) => setFormData(prev => ({ ...prev, customMessage: e.target.value }))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
              rows={2}
              placeholder="Custom notification message template"
            />
          </div>

          {/* Options */}
          <div className="space-y-3">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.enabled}
                onChange={(e) => setFormData(prev => ({ ...prev, enabled: e.target.checked }))}
                className="rounded"
              />
              <span className="text-sm font-medium">Enable this alert rule</span>
            </label>
            
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.persistent}
                onChange={(e) => setFormData(prev => ({ ...prev, persistent: e.target.checked }))}
                className="rounded"
              />
              <span className="text-sm font-medium">Persistent notifications (require manual dismissal)</span>
            </label>
          </div>

          {/* Submit Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              {isEditing ? 'Update Rule' : 'Create Rule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AlertManagement;
