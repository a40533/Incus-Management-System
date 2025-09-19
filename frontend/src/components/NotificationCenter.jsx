import React, { useState, useEffect, useRef } from 'react';
import { 
  Bell, 
  X, 
  Check, 
  AlertCircle, 
  Info, 
  CheckCircle, 
  XCircle, 
  AlertTriangle,
  Settings,
  Trash2,
  Eye,
  EyeOff,
  Filter
} from 'lucide-react';
import notificationService from '../services/notificationService';

const NotificationCenter = () => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState('all');
  const [showSettings, setShowSettings] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    // Load initial notifications
    updateNotifications();

    // Subscribe to notification updates
    const unsubscribe = notificationService.subscribe((event, data) => {
      updateNotifications();
    });

    // Click outside handler
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      unsubscribe();
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const updateNotifications = () => {
    const allNotifications = notificationService.getNotifications();
    setNotifications(allNotifications);
    setUnreadCount(notificationService.getUnreadCount());
  };

  const getFilteredNotifications = () => {
    const filters = {};
    
    if (filter === 'unread') {
      filters.unreadOnly = true;
    } else if (filter !== 'all') {
      filters.type = filter;
    }
    
    return notificationService.getNotifications(filters);
  };

  const handleMarkAsRead = (notificationId) => {
    notificationService.markAsRead(notificationId);
  };

  const handleMarkAllAsRead = () => {
    notificationService.markAllAsRead();
  };

  const handleDeleteNotification = (notificationId) => {
    notificationService.deleteNotification(notificationId);
  };

  const handleClearAll = () => {
    notificationService.clearAllNotifications();
  };

  const getNotificationIcon = (type) => {
    const iconProps = { className: "h-4 w-4" };
    
    switch (type) {
      case 'success':
        return <CheckCircle {...iconProps} className="h-4 w-4 text-green-600" />;
      case 'warning':
        return <AlertTriangle {...iconProps} className="h-4 w-4 text-yellow-600" />;
      case 'error':
        return <XCircle {...iconProps} className="h-4 w-4 text-red-600" />;
      case 'critical':
        return <AlertCircle {...iconProps} className="h-4 w-4 text-red-700" />;
      default:
        return <Info {...iconProps} className="h-4 w-4 text-blue-600" />;
    }
  };

  const getNotificationBgColor = (notification) => {
    if (!notification.read) {
      switch (notification.type) {
        case 'success':
          return 'bg-green-50 border-green-200';
        case 'warning':
          return 'bg-yellow-50 border-yellow-200';
        case 'error':
          return 'bg-red-50 border-red-200';
        case 'critical':
          return 'bg-red-100 border-red-300';
        default:
          return 'bg-blue-50 border-blue-200';
      }
    }
    return 'bg-gray-50 border-gray-200';
  };

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const filteredNotifications = getFilteredNotifications();

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Notification Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
      >
        <Bell className="h-6 w-6" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-medium">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notification Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-96 bg-white rounded-lg shadow-xl border border-gray-200 z-50 max-h-96 overflow-hidden">
          {/* Header */}
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Notifications</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className="p-1 text-gray-500 hover:text-gray-700 rounded"
                >
                  <Settings className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1 text-gray-500 hover:text-gray-700 rounded"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            
            {/* Filter Tabs */}
            <div className="flex gap-2 mt-3">
              {[
                { key: 'all', label: 'All' },
                { key: 'unread', label: 'Unread' },
                { key: 'critical', label: 'Critical' },
                { key: 'warning', label: 'Warnings' }
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setFilter(tab.key)}
                  className={`px-3 py-1 text-sm rounded-full transition ${
                    filter === tab.key
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            
            {/* Action Buttons */}
            {filteredNotifications.length > 0 && (
              <div className="flex gap-2 mt-3">
                <button
                  onClick={handleMarkAllAsRead}
                  className="flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded"
                >
                  <Check className="h-3 w-3" />
                  Mark All Read
                </button>
                <button
                  onClick={handleClearAll}
                  className="flex items-center gap-1 px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear All
                </button>
              </div>
            )}
          </div>

          {/* Notifications List */}
          <div className="max-h-80 overflow-y-auto">
            {filteredNotifications.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                <Bell className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p className="text-sm">No notifications</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {filteredNotifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`p-4 hover:bg-gray-50 transition-colors border-l-4 ${getNotificationBgColor(notification)}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 mt-0.5">
                        {getNotificationIcon(notification.type)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between">
                          <h4 className={`text-sm font-medium ${
                            notification.read ? 'text-gray-700' : 'text-gray-900'
                          }`}>
                            {notification.title}
                          </h4>
                          <div className="flex items-center gap-1 ml-2">
                            {!notification.read && (
                              <button
                                onClick={() => handleMarkAsRead(notification.id)}
                                className="p-1 text-gray-400 hover:text-blue-600 rounded"
                                title="Mark as read"
                              >
                                <Eye className="h-3 w-3" />
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteNotification(notification.id)}
                              className="p-1 text-gray-400 hover:text-red-600 rounded"
                              title="Delete notification"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        
                        <p className={`text-sm mt-1 ${
                          notification.read ? 'text-gray-500' : 'text-gray-700'
                        }`}>
                          {notification.message}
                        </p>
                        
                        <div className="flex items-center justify-between mt-2">
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <span>{formatTimestamp(notification.timestamp)}</span>
                            {notification.instanceName && (
                              <>
                                <span>•</span>
                                <span>{notification.instanceName}</span>
                              </>
                            )}
                            {notification.userName && (
                              <>
                                <span>•</span>
                                <span>{notification.userName}</span>
                              </>
                            )}
                          </div>
                          
                          {notification.actions && notification.actions.length > 0 && (
                            <div className="flex gap-1">
                              {notification.actions.map((action, index) => (
                                <button
                                  key={index}
                                  onClick={() => {
                                    // Handle action
                                    console.log('Action clicked:', action);
                                  }}
                                  className="px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition"
                                >
                                  {action.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Settings Panel */}
          {showSettings && (
            <div className="border-t border-gray-200 p-4 bg-gray-50">
              <NotificationSettings onClose={() => setShowSettings(false)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Notification Settings Component
const NotificationSettings = ({ onClose }) => {
  const [settings, setSettings] = useState(notificationService.getSettings());

  const handleSettingChange = (key, value) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    notificationService.updateSettings(newSettings);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-gray-900">Notification Settings</h4>
        <button
          onClick={onClose}
          className="text-gray-500 hover:text-gray-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      
      <div className="space-y-2">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={settings.browserNotifications}
            onChange={(e) => handleSettingChange('browserNotifications', e.target.checked)}
            className="rounded"
          />
          <span className="text-sm">Browser notifications</span>
        </label>
        
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={settings.soundNotifications}
            onChange={(e) => handleSettingChange('soundNotifications', e.target.checked)}
            className="rounded"
          />
          <span className="text-sm">Sound notifications</span>
        </label>
        
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={settings.emailNotifications}
            onChange={(e) => handleSettingChange('emailNotifications', e.target.checked)}
            className="rounded"
          />
          <span className="text-sm">Email notifications</span>
        </label>
        
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={settings.autoMarkRead}
            onChange={(e) => handleSettingChange('autoMarkRead', e.target.checked)}
            className="rounded"
          />
          <span className="text-sm">Auto-mark as read</span>
        </label>
      </div>
    </div>
  );
};

export default NotificationCenter;
