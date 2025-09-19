// Incus Management - Auth Recovery Script
// Run this in browser console if you experience blank screens

console.log('🔧 Starting Incus Management Auth Recovery...');

// Clear all cookies
function clearAllCookies() {
  const cookies = document.cookie.split(";");
  
  for (let cookie of cookies) {
    const eqPos = cookie.indexOf("=");
    const name = eqPos > -1 ? cookie.substr(0, eqPos).trim() : cookie.trim();
    
    // Try multiple deletion strategies
    document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
    document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=${window.location.hostname}`;
    document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=.${window.location.hostname}`;
  }
}

// Clear storage
function clearStorage() {
  localStorage.clear();
  sessionStorage.clear();
  
  // Clear IndexedDB if it exists
  if ('indexedDB' in window) {
    indexedDB.databases?.().then(databases => {
      databases.forEach(db => {
        indexedDB.deleteDatabase(db.name);
      });
    });
  }
}

// Clear service worker cache
function clearServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(registrations => {
      registrations.forEach(registration => {
        registration.unregister();
      });
    });
  }
  
  if ('caches' in window) {
    caches.keys().then(cacheNames => {
      cacheNames.forEach(cacheName => {
        caches.delete(cacheName);
      });
    });
  }
}

// Execute recovery
try {
  clearAllCookies();
  clearStorage();
  clearServiceWorker();
  
  console.log('✅ Auth recovery completed successfully!');
  console.log('🔄 Refreshing page...');
  
  // Redirect to login
  setTimeout(() => {
    window.location.href = '/login';
  }, 1000);
  
} catch (error) {
  console.error('❌ Auth recovery failed:', error);
  console.log('🔄 Trying force refresh...');
  window.location.reload(true);
}
