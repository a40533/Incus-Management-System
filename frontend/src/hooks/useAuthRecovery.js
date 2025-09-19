import { useEffect } from 'react';
import { useAuthStore } from '../store/auth';
import cookieManager from '../utils/cookieManager';
import { logout } from '../utils/auth';

export const useAuthRecovery = () => {
  const { isLoggedIn } = useAuthStore();

  useEffect(() => {
    // Check for common auth issues on app load
    const checkAuthHealth = () => {
      try {
        // Test 1: Cookie support
        if (!cookieManager.testCookieSupport()) {
          console.warn('Cookie support is not available');
          return;
        }

        // Test 2: Check for token mismatch
        const hasTokens = cookieManager.getAuthCookie('access_token') && 
                         cookieManager.getAuthCookie('refresh_token');
        const hasUserData = isLoggedIn();

        // Test 3: Inconsistent state detection
        if (hasTokens && !hasUserData) {
          console.warn('Detected tokens without user data - attempting recovery');
          // Try to recover by reloading user data
          import('../utils/auth').then(({ setUser }) => {
            setUser().catch(() => {
              console.error('Auth recovery failed - clearing invalid state');
              logout();
            });
          });
        } else if (!hasTokens && hasUserData) {
          console.warn('Detected user data without tokens - clearing invalid state');
          logout();
        }

        // Test 4: Check for stuck loading states
        const authStore = useAuthStore.getState();
        if (authStore.loading) {
          setTimeout(() => {
            const currentState = useAuthStore.getState();
            if (currentState.loading) {
              console.warn('Auth stuck in loading state - forcing reset');
              currentState.setLoading(false);
            }
          }, 10000); // 10 second timeout
        }

      } catch (error) {
        console.error('Auth health check failed:', error);
      }
    };

    // Run health check after a delay to avoid interfering with normal auth flow
    const timer = setTimeout(checkAuthHealth, 2000);

    return () => clearTimeout(timer);
  }, [isLoggedIn]);

  // Auto-recovery for blank screens
  useEffect(() => {
    let consecutiveErrors = 0;
    
    const handleError = () => {
      consecutiveErrors++;
      if (consecutiveErrors >= 3) {
        console.warn('Multiple auth errors detected - triggering auto-recovery');
        cookieManager.clearAllAuthCookies();
        localStorage.setItem('auth_auto_recovery', Date.now().toString());
        window.location.href = '/login';
      }
    };

    const handleAuthError = (event) => {
      if (event.detail?.type === 'auth_error') {
        handleError();
      }
    };

    window.addEventListener('auth_error', handleAuthError);
    
    return () => {
      window.removeEventListener('auth_error', handleAuthError);
    };
  }, []);
};

// Utility to trigger auth error event
export const triggerAuthError = (details) => {
  window.dispatchEvent(new CustomEvent('auth_error', { detail: details }));
};
