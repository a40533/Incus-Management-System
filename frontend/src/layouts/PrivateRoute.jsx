import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/auth";
import { useEffect, useState, useRef } from "react";

const PrivateRoute = ({ children }) => {
  const { isLoggedIn, loading } = useAuthStore();
  const location = useLocation();
  const [isChecking, setIsChecking] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    
    // Don't run additional auth checks if MainWrapper already handled it
    // Just check the current state
    const timer = setTimeout(() => {
      if (mounted.current) {
        setIsChecking(false);
      }
    }, 100);

    return () => {
      mounted.current = false;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    return () => {
      mounted.current = false;
    };
  }, []);

  // Show loading while checking authentication
  if (isChecking || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Checking authentication...</p>
        </div>
      </div>
    );
  }

  // Check if user is logged in
  if (!isLoggedIn()) {
    // Redirect to login with the intended destination
    return <Navigate to="/login/" state={{ from: location }} replace />;
  }

  // User is authenticated, render the protected content
  return <>{children}</>;
};

export default PrivateRoute;
