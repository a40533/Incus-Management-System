import { API_BASE_URL } from "../utils/constants";
import Cookies from "js-cookie";

class NotificationService {
  constructor() {
    this.notifications = [];
    this.alertRules = [];
    this.subscribers = [];
    this.eventSubscribers = {};
    this.settings = this.loadSettings();
    this.isPolling = false;
    this.pollInterval = null;
    this.websocket = null;
    
    // Initialize notification system
    this.initializeNotificationSystem();
  }

  // Create a new notification directly
  createNotification(notification) {
    const fullNotification = {
      id: notification.id || `notification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      title: notification.title || 'Notification',
      message: notification.message || '',
      type: notification.type || 'info',
      severity: notification.severity || 'info',
      timestamp: notification.timestamp || new Date().toISOString(),
      source: notification.source || 'manual',
      instance: notification.instance || null,
      metadata: notification.metadata || {},
      actions: notification.actions || [],
      persistent: notification.persistent || false,
      read: false
    };
    
    this.addNotification(fullNotification);
    return fullNotification;
  }

  // Initialize the notification system
  initializeNotificationSystem() {
    // Start polling for new events (disabled to reduce API calls)
    // this.startPolling();
    
    // Load existing alert rules
    this.loadAlertRules();
    
    // Initialize WebSocket if available
    this.initializeWebSocket();
  }

  // WebSocket initialization for real-time notifications
  initializeWebSocket() {
    try {
      const token = Cookies.get('access_token');
      if (!token) return;

      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProtocol}//${window.location.host}/ws/notifications/`;
      
      this.websocket = new WebSocket(wsUrl);
      
      this.websocket.onopen = () => {
        console.log('Notification WebSocket connected');
        // Send authentication token
        this.websocket.send(JSON.stringify({
          type: 'auth',
          token: token
        }));
      };
      
      this.websocket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleWebSocketMessage(data);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };
      
      this.websocket.onclose = () => {
        console.log('Notification WebSocket disconnected');
        // Attempt to reconnect after 5 seconds
        setTimeout(() => this.initializeWebSocket(), 5000);
      };
      
      this.websocket.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    } catch (error) {
      console.error('Failed to initialize WebSocket:', error);
      // Fall back to polling only
    }
  }

  // Handle WebSocket messages
  handleWebSocketMessage(data) {
    switch (data.type) {
      case 'notification':
        this.addNotification(data.notification);
        break;
      case 'alert':
        this.processAlert(data.alert);
        break;
      case 'system_status':
        this.handleSystemStatusUpdate(data.status);
        break;
      default:
        console.log('Unknown WebSocket message type:', data.type);
    }
  }

  // Start polling for new events
  startPolling() {
    if (this.isPolling) return;
    
    this.isPolling = true;
    this.pollInterval = setInterval(() => {
      this.checkForNewEvents();
    }, 180000); // Poll every 3 minutes to reduce API calls
  }

  // Stop polling
  stopPolling() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    this.isPolling = false;
  }

  // Check for new events and generate notifications
  async checkForNewEvents() {
    try {
      const lastCheck = localStorage.getItem('lastNotificationCheck') || 
                       new Date(Date.now() - 5 * 60 * 1000).toISOString(); // 5 minutes ago
      
      const response = await this.makeApiRequest(`instance-events/?timestamp__gte=${lastCheck}`);
      const events = Array.isArray(response) ? response : (response.results || []);
      
      // Process each event for potential notifications
      events.forEach(event => this.processEventForNotification(event));
      
      // Update last check timestamp
      localStorage.setItem('lastNotificationCheck', new Date().toISOString());
    } catch (error) {
      console.error('Failed to check for new events:', error);
    }
  }

  // Process events and create notifications based on alert rules
  processEventForNotification(event) {
    // Check if this event matches any alert rules
    this.alertRules.forEach(rule => {
      if (this.doesEventMatchRule(event, rule)) {
        const notification = this.createNotificationFromEvent(event, rule);
        this.addNotification(notification);
      }
    });

    // Create notifications for critical events regardless of rules
    if (this.isCriticalEvent(event)) {
      const notification = this.createCriticalNotification(event);
      this.addNotification(notification);
    }
  }

  // Check if event matches alert rule
  doesEventMatchRule(event, rule) {
    if (!rule.enabled) return false;
    
    // Check event type
    if (rule.eventTypes && rule.eventTypes.length > 0) {
      if (!rule.eventTypes.includes(event.event_type)) return false;
    }
    
    // Check severity
    if (rule.severity && rule.severity !== 'all') {
      const eventSeverity = this.getEventSeverity(event);
      if (eventSeverity !== rule.severity) return false;
    }
    
    // Check instance filters
    if (rule.instanceFilters && rule.instanceFilters.length > 0) {
      if (!event.instance || !rule.instanceFilters.includes(event.instance.name)) {
        return false;
      }
    }
    
    // Check user filters
    if (rule.userFilters && rule.userFilters.length > 0) {
      if (!event.user || !rule.userFilters.includes(event.user.username)) {
        return false;
      }
    }
    
    // Check time constraints
    if (rule.timeConstraints) {
      const eventTime = new Date(event.timestamp);
      const currentHour = eventTime.getHours();
      
      if (rule.timeConstraints.startHour !== undefined && 
          rule.timeConstraints.endHour !== undefined) {
        if (currentHour < rule.timeConstraints.startHour || 
            currentHour > rule.timeConstraints.endHour) {
          return false;
        }
      }
    }
    
    return true;
  }

  // Determine if event is critical
  isCriticalEvent(event) {
    const criticalTypes = ['error', 'deleted', 'security_breach', 'resource_exhausted'];
    return criticalTypes.includes(event.event_type) ||
           event.description.toLowerCase().includes('critical') ||
           event.description.toLowerCase().includes('failed');
  }

  // Get event severity level
  getEventSeverity(event) {
    if (event.event_type === 'error' || event.description.toLowerCase().includes('error')) {
      return 'error';
    }
    if (event.event_type === 'deleted' || event.description.toLowerCase().includes('critical')) {
      return 'critical';
    }
    if (event.event_type === 'stopped' || event.description.toLowerCase().includes('warning')) {
      return 'warning';
    }
    return 'info';
  }

  // Create notification from event and rule
  createNotificationFromEvent(event, rule) {
    return {
      id: `rule_${rule.id}_${event.id}_${Date.now()}`,
      title: rule.title || `${event.event_type.toUpperCase()} Alert`,
      message: rule.customMessage || event.description,
      type: rule.notificationType || this.getEventSeverity(event),
      severity: this.getEventSeverity(event),
      timestamp: new Date().toISOString(),
      source: 'alert_rule',
      sourceId: rule.id,
      eventId: event.id,
      instanceName: event.instance?.name,
      userName: event.user?.username,
      metadata: {
        rule: rule.name,
        eventType: event.event_type,
        originalEvent: event
      },
      actions: rule.actions || [],
      persistent: rule.persistent || false,
      read: false
    };
  }

  // Create critical notification
  createCriticalNotification(event) {
    return {
      id: `critical_${event.id}_${Date.now()}`,
      title: 'Critical System Alert',
      message: `Critical event detected: ${event.description}`,
      type: 'critical',
      severity: 'critical',
      timestamp: new Date().toISOString(),
      source: 'system',
      eventId: event.id,
      instanceName: event.instance?.name,
      userName: event.user?.username,
      metadata: {
        eventType: event.event_type,
        originalEvent: event
      },
      actions: [
        { type: 'view_details', label: 'View Details' },
        { type: 'acknowledge', label: 'Acknowledge' }
      ],
      persistent: true,
      read: false
    };
  }

  // Add notification to the system
  addNotification(notification) {
    // Avoid duplicates
    const exists = this.notifications.find(n => n.id === notification.id);
    if (exists) return;
    
    // Add to notifications array
    this.notifications.unshift(notification);
    
    // Limit to maximum number of notifications
    if (this.notifications.length > this.settings.maxNotifications) {
      this.notifications = this.notifications.slice(0, this.settings.maxNotifications);
    }
    
    // Save to localStorage
    this.saveNotifications();
    
    // Notify subscribers
    this.notifySubscribers('notification_added', notification);
    
    // Show browser notification if enabled
    if (this.settings.browserNotifications && notification.severity !== 'info') {
      this.showBrowserNotification(notification);
    }
    
    // Play sound if enabled
    if (this.settings.soundNotifications && notification.severity === 'critical') {
      this.playNotificationSound();
    }
    
    // Send email if configured
    if (this.settings.emailNotifications && notification.severity === 'critical') {
      this.sendEmailNotification(notification);
    }
  }

  // Process alert from external source
  processAlert(alert) {
    const notification = {
      id: `alert_${alert.id}_${Date.now()}`,
      title: alert.title || 'System Alert',
      message: alert.message,
      type: alert.type || 'warning',
      severity: alert.severity || 'warning',
      timestamp: alert.timestamp || new Date().toISOString(),
      source: 'external_alert',
      sourceId: alert.id,
      metadata: alert.metadata || {},
      actions: alert.actions || [],
      persistent: alert.persistent || false,
      read: false
    };
    
    this.addNotification(notification);
  }

  // Handle system status updates
  handleSystemStatusUpdate(status) {
    if (status.health_score < 70) {
      const notification = {
        id: `system_health_${Date.now()}`,
        title: 'System Health Warning',
        message: `System health score dropped to ${status.health_score}%. Please check system status.`,
        type: 'warning',
        severity: 'warning',
        timestamp: new Date().toISOString(),
        source: 'system_monitor',
        metadata: { health_score: status.health_score },
        actions: [
          { type: 'view_dashboard', label: 'View Dashboard' }
        ],
        persistent: true,
        read: false
      };
      
      this.addNotification(notification);
    }
  }

  // Show browser notification
  showBrowserNotification(notification) {
    if (!('Notification' in window)) return;
    
    if (Notification.permission === 'granted') {
      new Notification(notification.title, {
        body: notification.message,
        icon: this.getNotificationIcon(notification.type),
        tag: notification.id,
        requireInteraction: notification.persistent
      });
    } else if (Notification.permission === 'default') {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          this.showBrowserNotification(notification);
        }
      });
    }
  }

  // Play notification sound
  playNotificationSound() {
    if (!this.settings.soundNotifications) return;
    
    try {
      const audio = new Audio('/notification-sound.mp3');
      audio.volume = 0.5;
      audio.play().catch(error => {
        console.log('Could not play notification sound:', error);
      });
    } catch (error) {
      console.log('Audio not supported:', error);
    }
  }

  // Send email notification (via API)
  async sendEmailNotification(notification) {
    try {
      await this.makeApiRequest('notifications/send-email/', {
        method: 'POST',
        body: JSON.stringify({
          notification_id: notification.id,
          title: notification.title,
          message: notification.message,
          severity: notification.severity
        })
      });
    } catch (error) {
      console.error('Failed to send email notification:', error);
    }
  }

  // Get notification icon based on type
  getNotificationIcon(type) {
    const icons = {
      info: '/icons/info.png',
      success: '/icons/success.png',
      warning: '/icons/warning.png',
      error: '/icons/error.png',
      critical: '/icons/critical.png'
    };
    return icons[type] || icons.info;
  }

  // Mark notification as read
  markAsRead(notificationId) {
    const notification = this.notifications.find(n => n.id === notificationId);
    if (notification) {
      notification.read = true;
      this.saveNotifications();
      this.notifySubscribers('notification_updated', notification);
    }
  }

  // Mark all notifications as read
  markAllAsRead() {
    this.notifications.forEach(notification => {
      notification.read = true;
    });
    this.saveNotifications();
    this.notifySubscribers('all_notifications_read');
  }

  // Delete notification
  deleteNotification(notificationId) {
    const index = this.notifications.findIndex(n => n.id === notificationId);
    if (index > -1) {
      const notification = this.notifications[index];
      this.notifications.splice(index, 1);
      this.saveNotifications();
      this.notifySubscribers('notification_deleted', notification);
    }
  }

  // Clear all notifications
  clearAllNotifications() {
    this.notifications = [];
    this.saveNotifications();
    this.notifySubscribers('all_notifications_cleared');
  }

  // Get notifications with filtering
  getNotifications(filters = {}) {
    let filtered = [...this.notifications];
    
    if (filters.unreadOnly) {
      filtered = filtered.filter(n => !n.read);
    }
    
    if (filters.type) {
      filtered = filtered.filter(n => n.type === filters.type);
    }
    
    if (filters.severity) {
      filtered = filtered.filter(n => n.severity === filters.severity);
    }
    
    if (filters.source) {
      filtered = filtered.filter(n => n.source === filters.source);
    }
    
    if (filters.limit) {
      filtered = filtered.slice(0, filters.limit);
    }
    
    return filtered;
  }

  // Get unread count
  getUnreadCount() {
    return this.notifications.filter(n => !n.read).length;
  }

  // Refresh notifications from server
  async refreshFromServer() {
    try {
      // Manually trigger a notification update
      this.notifySubscribers('refresh_requested');
      return true;
    } catch (error) {
      console.error('Failed to refresh notifications from server:', error);
      return false;
    }
  }

  // Subscribe to specific notification events
  subscribe(eventType, callback) {
    // If only callback provided (backward compatibility)
    if (typeof eventType === 'function') {
      const generalCallback = eventType;
      this.subscribers.push(generalCallback);
      return () => {
        const index = this.subscribers.indexOf(generalCallback);
        if (index > -1) {
          this.subscribers.splice(index, 1);
        }
      };
    }

    // Event-specific subscription
    if (!this.eventSubscribers) {
      this.eventSubscribers = {};
    }
    if (!this.eventSubscribers[eventType]) {
      this.eventSubscribers[eventType] = [];
    }
    
    this.eventSubscribers[eventType].push(callback);
    
    return () => {
      const index = this.eventSubscribers[eventType].indexOf(callback);
      if (index > -1) {
        this.eventSubscribers[eventType].splice(index, 1);
      }
    };
  }

  // Notify all subscribers
  notifySubscribers(event, data = null) {
    // Notify general subscribers
    this.subscribers.forEach(callback => {
      try {
        callback(event, data);
      } catch (error) {
        console.error('Error in notification subscriber:', error);
      }
    });

    // Notify event-specific subscribers
    if (this.eventSubscribers && this.eventSubscribers[event]) {
      this.eventSubscribers[event].forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('Error in notification event subscriber:', error);
        }
      });
    }
  }

  // Alert Rules Management
  createAlertRule(rule) {
    const newRule = {
      id: `rule_${Date.now()}`,
      name: rule.name,
      title: rule.title,
      description: rule.description,
      enabled: rule.enabled !== false,
      eventTypes: rule.eventTypes || [],
      severity: rule.severity || 'all',
      instanceFilters: rule.instanceFilters || [],
      userFilters: rule.userFilters || [],
      timeConstraints: rule.timeConstraints,
      notificationType: rule.notificationType || 'warning',
      customMessage: rule.customMessage,
      actions: rule.actions || [],
      persistent: rule.persistent || false,
      created: new Date().toISOString()
    };
    
    this.alertRules.push(newRule);
    this.saveAlertRules();
    return newRule;
  }

  updateAlertRule(ruleId, updates) {
    const rule = this.alertRules.find(r => r.id === ruleId);
    if (rule) {
      Object.assign(rule, updates);
      this.saveAlertRules();
      return rule;
    }
    return null;
  }

  deleteAlertRule(ruleId) {
    const index = this.alertRules.findIndex(r => r.id === ruleId);
    if (index > -1) {
      const rule = this.alertRules[index];
      this.alertRules.splice(index, 1);
      this.saveAlertRules();
      return rule;
    }
    return null;
  }

  getAlertRules() {
    return [...this.alertRules];
  }

  // Settings Management
  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    this.saveSettings();
    
    // Apply settings changes
    if (newSettings.hasOwnProperty('browserNotifications')) {
      this.requestNotificationPermission();
    }
  }

  getSettings() {
    return { ...this.settings };
  }

  loadSettings() {
    try {
      const saved = localStorage.getItem('notificationSettings');
      return saved ? JSON.parse(saved) : this.getDefaultSettings();
    } catch (error) {
      console.error('Failed to load notification settings:', error);
      return this.getDefaultSettings();
    }
  }

  saveSettings() {
    try {
      localStorage.setItem('notificationSettings', JSON.stringify(this.settings));
    } catch (error) {
      console.error('Failed to save notification settings:', error);
    }
  }

  getDefaultSettings() {
    return {
      browserNotifications: true,
      soundNotifications: true,
      emailNotifications: false,
      maxNotifications: 100,
      autoMarkRead: false,
      showTimestamps: true,
      groupSimilar: true,
      enableRealTime: true
    };
  }

  // Request browser notification permission
  requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }

  // Load and save data
  saveNotifications() {
    try {
      localStorage.setItem('notifications', JSON.stringify(this.notifications));
    } catch (error) {
      console.error('Failed to save notifications:', error);
    }
  }

  loadNotifications() {
    try {
      const saved = localStorage.getItem('notifications');
      this.notifications = saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.error('Failed to load notifications:', error);
      this.notifications = [];
    }
  }

  saveAlertRules() {
    try {
      localStorage.setItem('alertRules', JSON.stringify(this.alertRules));
    } catch (error) {
      console.error('Failed to save alert rules:', error);
    }
  }

  loadAlertRules() {
    try {
      const saved = localStorage.getItem('alertRules');
      this.alertRules = saved ? JSON.parse(saved) : this.getDefaultAlertRules();
    } catch (error) {
      console.error('Failed to load alert rules:', error);
      this.alertRules = this.getDefaultAlertRules();
    }
  }

  getDefaultAlertRules() {
    return [
      {
        id: 'default_critical',
        name: 'Critical Events',
        title: 'Critical System Alert',
        description: 'Alert for all critical system events',
        enabled: true,
        eventTypes: ['error', 'deleted'],
        severity: 'critical',
        notificationType: 'critical',
        persistent: true,
        created: new Date().toISOString()
      },
      {
        id: 'default_instance_down',
        name: 'Instance Down',
        title: 'Instance Stopped',
        description: 'Alert when instances are stopped unexpectedly',
        enabled: true,
        eventTypes: ['stopped'],
        severity: 'warning',
        notificationType: 'warning',
        persistent: false,
        created: new Date().toISOString()
      }
    ];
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

  // Public initialize method for manual initialization
  initialize() {
    // Re-initialize if needed
    if (!this.isPolling) {
      this.initializeNotificationSystem();
    }
    return this;
  }

  // Cleanup
  cleanup() {
    this.destroy();
  }

  // Cleanup
  destroy() {
    this.stopPolling();
    if (this.websocket) {
      this.websocket.close();
    }
    this.subscribers = [];
  }
}

// Create singleton instance
const notificationService = new NotificationService();

// Load existing data
notificationService.loadNotifications();

export default notificationService;
