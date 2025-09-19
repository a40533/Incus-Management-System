import React, { useState, useEffect } from 'react';
import { X, CheckCircle, AlertTriangle, XCircle, Info, AlertCircle } from 'lucide-react';
import notificationService from '../services/notificationService';

const ToastNotifications = () => {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    // Subscribe to new notifications
    const unsubscribe = notificationService.subscribe('notification_added', (notification) => {
      if (notification) {
        // Only show toast for important notifications
        if (notification.severity === 'critical' || notification.severity === 'error' || notification.severity === 'warning') {
          addToast(notification);
        }
      }
    });

    return unsubscribe;
  }, []);

  const addToast = (notification) => {
    const toast = {
      id: `toast_${notification.id}`,
      title: notification.title,
      message: notification.message,
      type: notification.type || notification.severity,
      duration: notification.persistent ? 0 : getDurationByType(notification.severity),
      timestamp: Date.now()
    };

    setToasts(current => [...current, toast]);

    // Auto-remove toast after duration
    if (toast.duration > 0) {
      setTimeout(() => {
        removeToast(toast.id);
      }, toast.duration);
    }
  };

  const removeToast = (toastId) => {
    setToasts(current => current.filter(toast => toast.id !== toastId));
  };

  const getDurationByType = (type) => {
    switch (type) {
      case 'critical':
        return 0; // Never auto-remove critical
      case 'error':
        return 8000; // 8 seconds
      case 'warning':
        return 6000; // 6 seconds
      case 'success':
        return 4000; // 4 seconds
      default:
        return 5000; // 5 seconds
    }
  };

  const getToastIcon = (type) => {
    const iconProps = { className: "h-5 w-5 flex-shrink-0" };
    
    switch (type) {
      case 'success':
        return <CheckCircle {...iconProps} className="h-5 w-5 text-green-500" />;
      case 'warning':
        return <AlertTriangle {...iconProps} className="h-5 w-5 text-yellow-500" />;
      case 'error':
        return <XCircle {...iconProps} className="h-5 w-5 text-red-500" />;
      case 'critical':
        return <AlertCircle {...iconProps} className="h-5 w-5 text-red-600" />;
      default:
        return <Info {...iconProps} className="h-5 w-5 text-blue-500" />;
    }
  };

  const getToastStyles = (type) => {
    switch (type) {
      case 'success':
        return 'bg-green-50 border-green-200 text-green-800';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200 text-yellow-800';
      case 'error':
        return 'bg-red-50 border-red-200 text-red-800';
      case 'critical':
        return 'bg-red-100 border-red-300 text-red-900';
      default:
        return 'bg-blue-50 border-blue-200 text-blue-800';
    }
  };

  const getProgressBarColor = (type) => {
    switch (type) {
      case 'success':
        return 'bg-green-500';
      case 'warning':
        return 'bg-yellow-500';
      case 'error':
        return 'bg-red-500';
      case 'critical':
        return 'bg-red-600';
      default:
        return 'bg-blue-500';
    }
  };

  return (
    <div className="fixed top-4 right-4 z-50 space-y-2 max-w-sm w-full">
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          toast={toast}
          onRemove={() => removeToast(toast.id)}
          icon={getToastIcon(toast.type)}
          styles={getToastStyles(toast.type)}
          progressBarColor={getProgressBarColor(toast.type)}
        />
      ))}
    </div>
  );
};

const Toast = ({ toast, onRemove, icon, styles, progressBarColor }) => {
  const [progress, setProgress] = useState(100);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Trigger entrance animation
    setTimeout(() => setIsVisible(true), 10);

    // Start progress countdown if duration is set
    if (toast.duration > 0) {
      const interval = setInterval(() => {
        const elapsed = Date.now() - toast.timestamp;
        const remaining = Math.max(0, toast.duration - elapsed);
        const progressPercent = (remaining / toast.duration) * 100;
        
        setProgress(progressPercent);
        
        if (remaining <= 0) {
          clearInterval(interval);
        }
      }, 100);

      return () => clearInterval(interval);
    }
  }, [toast.duration, toast.timestamp]);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(onRemove, 300); // Wait for exit animation
  };

  return (
    <div
      className={`
        transform transition-all duration-300 ease-in-out
        ${isVisible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}
        border rounded-lg shadow-lg p-4 ${styles}
        backdrop-blur-sm
      `}
    >
      <div className="flex items-start gap-3">
        {icon}
        
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-sm leading-5">
            {toast.title}
          </h4>
          {toast.message && (
            <p className="mt-1 text-sm opacity-90 leading-5">
              {toast.message}
            </p>
          )}
        </div>
        
        <button
          onClick={handleClose}
          className="flex-shrink-0 ml-2 opacity-70 hover:opacity-100 transition-opacity"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      
      {/* Progress Bar */}
      {toast.duration > 0 && progress > 0 && (
        <div className="mt-3 w-full bg-black bg-opacity-10 rounded-full h-1 overflow-hidden">
          <div 
            className={`h-full transition-all duration-100 ease-linear ${progressBarColor}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
};

export default ToastNotifications;
