import { useEffect, useState, useRef } from "react";
import { setUser } from "../utils/auth";
import { useAuthRecovery } from "../hooks/useAuthRecovery";

let isAuthInitialized = false;
let authPromise = null;

const MainWrapper = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const mounted = useRef(true);
  
  // Enable automatic auth recovery
  useAuthRecovery();

  useEffect(() => {
    mounted.current = true;
    
    const initializeAuth = async () => {
      // Prevent multiple simultaneous initialization attempts
      if (isAuthInitialized && !authPromise) {
        setLoading(false);
        return;
      }

      if (authPromise) {
        // Wait for existing auth initialization
        try {
          await authPromise;
        } catch (error) {
          console.error("Auth initialization failed:", error);
        }
        if (mounted.current) {
          setLoading(false);
        }
        return;
      }

      // Create new auth promise
      authPromise = (async () => {
        try {
          await setUser();
          isAuthInitialized = true;
        } catch (error) {
          console.error("Authentication initialization failed:", error);
          // Don't mark as initialized on error to allow retry
        }
      })();

      // Set a timeout as a fallback
      const timeout = setTimeout(() => {
        if (mounted.current) {
          console.warn("Authentication took too long, continuing with app load");
          setLoading(false);
        }
      }, 5000);

      try {
        await authPromise;
      } finally {
        clearTimeout(timeout);
        authPromise = null;
        if (mounted.current) {
          setLoading(false);
        }
      }
    };

    initializeAuth();

    return () => {
      mounted.current = false;
    };
  }, []);

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        backgroundColor: 'var(--bg-secondary)',
        color: 'var(--text-primary)'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="mt-3" style={{ color: 'var(--text-muted)' }}>Loading application...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default MainWrapper;
