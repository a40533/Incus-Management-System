import React, { useState, useEffect } from 'react';
import cookieManager from '../utils/cookieManager';
import { logout } from '../utils/auth';

const AuthDebugger = () => {
  const [isVisible, setIsVisible] = useState(false);
  const [debugInfo, setDebugInfo] = useState(null);

  const handleClearCookies = () => {
    cookieManager.clearAllAuthCookies();
    localStorage.clear();
    sessionStorage.clear();
    logout();
    window.location.href = '/login';
  };

  const handleDebugCookies = () => {
    cookieManager.debugCookies();
    setDebugInfo({
      cookies: cookieManager.getAuthCookie('access_token') ? 'Present' : 'Missing',
      cookieSupport: cookieManager.testCookieSupport(),
      timestamp: new Date().toISOString()
    });
  };

  const handleForceRefresh = () => {
    window.location.reload();
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 right-4 bg-red-100 border border-red-300 rounded-lg p-3 shadow-lg z-50 max-w-sm">
      <div className="text-sm font-medium text-red-800 mb-2">
        🔧 Auth Debugger
      </div>
      <div className="space-y-2">
        <button 
          onClick={handleClearCookies}
          className="w-full text-xs bg-red-600 text-white px-2 py-1 rounded hover:bg-red-700"
        >
          Clear All Auth Data
        </button>
        <button 
          onClick={handleDebugCookies}
          className="w-full text-xs bg-blue-600 text-white px-2 py-1 rounded hover:bg-blue-700"
        >
          Debug Cookies
        </button>
        <button 
          onClick={handleForceRefresh}
          className="w-full text-xs bg-green-600 text-white px-2 py-1 rounded hover:bg-green-700"
        >
          Force Refresh
        </button>
        <button 
          onClick={() => setIsVisible(false)}
          className="w-full text-xs bg-gray-600 text-white px-2 py-1 rounded hover:bg-gray-700"
        >
          Hide
        </button>
      </div>
      {debugInfo && (
        <div className="mt-2 p-2 bg-gray-100 rounded text-xs">
          <div>Cookies: {debugInfo.cookies}</div>
          <div>Support: {debugInfo.cookieSupport ? 'Yes' : 'No'}</div>
          <div>Time: {debugInfo.timestamp}</div>
        </div>
      )}
    </div>
  );
};

export default AuthDebugger;
