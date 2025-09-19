import React, { useState, useEffect, useRef } from 'react';
import { Bell, X, CheckCircle, AlertCircle, Info, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import notificationService from '../services/notificationService';

const NotificationDropdown = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef(null);

  useEffect(() => {
    // Load initial notifications
    loadNotifications();

    // Subscribe to new notifications for real-time updates
    const unsubscribe = notificationService.subscribe('notification_added', (notification) => {
      loadNotifications();
    });

    // Subscribe to notification updates
    const unsubscribeUpdated = notificationService.subscribe('notification_updated', () => {
      loadNotifications();
    });

    // Set up real-time polling for notifications
    const pollInterval = setInterval(() => {
      loadNotifications();
    }, 30000); // Poll every 30 seconds

    // Handle click outside to close dropdown
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      unsubscribe();
      unsubscribeUpdated();
      clearInterval(pollInterval);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const loadNotifications = async () => {
    try {
      const allNotifications = await notificationService.getNotifications();
      // Get recent notifications (last 10)
      const recent = allNotifications.slice(0, 10);
      setNotifications(recent);
      
      // Count unread notifications
      const unread = allNotifications.filter(n => !n.read).length;
      setUnreadCount(unread);
    } catch (error) {
      console.error('Failed to load notifications:', error);
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      await notificationService.markAsRead(notificationId);
      loadNotifications();
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      loadNotifications();
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  };

  const getSeverityIcon = (type) => {
    switch (type) {
      case 'error':
      case 'critical':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'warning':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      case 'success':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      default:
        return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="dropdown" ref={dropdownRef}>
      <button
        className="nav-link btn btn-link position-relative d-flex align-items-center"
        style={{ 
          border: 'none', 
          background: 'none', 
          color: 'rgba(255,255,255,.55)',
          padding: '0.5rem 0.75rem',
          borderRadius: '0.375rem',
          transition: 'all 0.2s ease',
          height: '38px'
        }}
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        onMouseEnter={(e) => {
          e.target.style.backgroundColor = 'rgba(255,255,255,0.1)';
          e.target.style.color = 'rgba(255,255,255,0.75)';
        }}
        onMouseLeave={(e) => {
          e.target.style.backgroundColor = 'transparent';
          e.target.style.color = 'rgba(255,255,255,.55)';
        }}
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span 
            className="position-absolute badge rounded-pill bg-danger d-flex align-items-center justify-content-center"
            style={{
              top: '-2px',
              right: '-2px',
              minWidth: '20px',
              height: '20px',
              fontSize: '0.65rem',
              fontWeight: '600',
              border: '2px solid #343a40'
            }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="dropdown-menu dropdown-menu-end show" style={{ width: '420px', maxHeight: '600px', boxShadow: '0 10px 25px rgba(0,0,0,0.15)', border: '1px solid #e0e0e0' }}>
          <div className="dropdown-header d-flex justify-content-between align-items-center p-3" style={{ backgroundColor: '#f8f9fa', borderBottom: '1px solid #e9ecef' }}>
            <h6 className="mb-0 fw-bold text-dark">Notifications</h6>
            <div className="d-flex gap-2 align-items-center">
              {unreadCount > 0 && (
                <button
                  className="btn btn-sm btn-outline-primary px-3 py-1"
                  onClick={markAllAsRead}
                  style={{ fontSize: '0.75rem', borderRadius: '15px' }}
                >
                  <CheckCircle size={12} className="me-1" />
                  Mark all read
                </button>
              )}
              <Link
                to="/incus/notifications"
                className="btn btn-sm btn-primary px-3 py-1"
                onClick={() => setIsOpen(false)}
                style={{ fontSize: '0.75rem', borderRadius: '15px' }}
              >
                View All
              </Link>
            </div>
          </div>

          <div style={{ maxHeight: '450px', overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <div className="text-center py-5 text-muted">
                <Bell size={48} className="mb-3 opacity-50" />
                <p className="mb-0 fw-medium">No notifications</p>
                <small className="text-muted">You're all caught up!</small>
              </div>
            ) : (
              notifications.map((notification, index) => (
                <div
                  key={notification.id}
                  className={`dropdown-item-text p-3 ${
                    !notification.read ? 'bg-light border-start border-primary border-3' : ''
                  } ${index !== notifications.length - 1 ? 'border-bottom' : ''}`}
                  style={{ 
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    borderColor: '#e9ecef !important'
                  }}
                  onClick={() => !notification.read && markAsRead(notification.id)}
                  onMouseEnter={(e) => {
                    e.target.style.backgroundColor = '#f8f9fa';
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.backgroundColor = !notification.read ? '#f8f9fa' : 'transparent';
                  }}
                >
                  <div className="d-flex align-items-start gap-3">
                    <div className="flex-shrink-0 mt-1">
                      {getSeverityIcon(notification.type)}
                    </div>
                    <div className="flex-grow-1" style={{ minWidth: '0' }}>
                      <div className="d-flex justify-content-between align-items-start mb-1">
                        <h6 className={`mb-0 text-truncate ${!notification.read ? 'fw-bold' : 'fw-semibold'}`} style={{ fontSize: '0.875rem', lineHeight: '1.25' }}>
                          {notification.title}
                        </h6>
                        {!notification.read && (
                          <span className="badge bg-primary rounded-pill ms-2" style={{ fontSize: '0.65rem' }}>New</span>
                        )}
                      </div>
                      <p className="mb-2 text-muted" style={{ fontSize: '0.8rem', lineHeight: '1.4' }}>
                        {notification.message}
                      </p>
                      <div className="d-flex justify-content-between align-items-center">
                        <small className="text-muted" style={{ fontSize: '0.7rem' }}>
                          {formatTimestamp(notification.timestamp)}
                        </small>
                        {notification.instance && (
                          <span className="badge bg-secondary" style={{ fontSize: '0.65rem' }}>
                            {notification.instance}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {notifications.length > 0 && (
            <>
              <div className="dropdown-divider my-0"></div>
              <div className="text-center p-3" style={{ backgroundColor: '#f8f9fa' }}>
                <Link
                  to="/incus/notifications"
                  className="btn btn-sm btn-outline-primary px-4 py-2"
                  onClick={() => setIsOpen(false)}
                  style={{ fontSize: '0.8rem', borderRadius: '20px', fontWeight: '500' }}
                >
                  View All Notifications ({unreadCount > 0 ? `${unreadCount} unread` : 'All read'})
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationDropdown;
