import React from "react";
import { Route, Routes, BrowserRouter } from "react-router-dom";
import MainWrapper from "./layouts/MainWrapper";
import PrivateRoute from "./layouts/PrivateRoute";
import PublicRoute from "./layouts/PublicRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import AuthDebugger from "./components/AuthDebugger";
import Index from "./views/base/Index";
import Login from "./views/auth/Login";
import Register from "./views/auth/Register";
import ForgotPassword from "./views/auth/ForgotPassword";
import CreateNewPassword from "./views/auth/CreateNewPassword";
import TwoFactorSetup from "./views/auth/TwoFactorSetup";
import SecurityDashboard from "./views/auth/SecurityDashboard";
import Logout from "./views/auth/Logout";
import OAuthSuccess from "./pages/auth/OAuthSuccess";
import DashboardPage from "./views/incus/DashboardPage";
import DashboardOverview from "./components/DashboardOverview";
import ContainerManagement from "./pages/ContainerManagement";
import Profile from "./views/User/Profile";
import BaseHeader from "./views/partials/BaseHeader";
import { ProfileProvider } from "./views/plugin/Context";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AuthProvider } from "./contexts/AuthContext";

// Import notification system components
import NotificationsPage from "./pages/NotificationsPage";
import AlertManagement from "./components/AlertManagement";
import SystemStatusMonitor from "./components/SystemStatusMonitor";
import RealTimeEventDashboard from "./components/RealTimeEventDashboard";
import ToastNotifications from "./components/ToastNotifications";
import notificationService from "./services/notificationService";

// Simple NotFound page
const NotFound = () => (
  <div style={{padding: '2rem', textAlign: 'center'}}>
    <h1>404 - Not Found</h1>
    <p>The page you are looking for does not exist.</p>
    <a href="/" className="btn btn-primary">Go Home</a>
  </div>
);

function App() {
  // Initialize notification service when app starts
  React.useEffect(() => {
    notificationService.initialize();
    return () => {
      notificationService.cleanup();
    };
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <ProfileProvider>
              <MainWrapper>
              <Routes>
                {/* Public Routes - No authentication required */}
                <Route path="/" element={<Index />} />
                
                {/* Auth Routes - Only for non-authenticated users */}
                <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
                <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
                <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
                <Route path="/create-new-password" element={<PublicRoute><CreateNewPassword /></PublicRoute>} />
                <Route path="/logout" element={<Logout />} />

                {/* OAuth Routes */}
                <Route path="/auth/oauth-success" element={<OAuthSuccess />} />

                {/* Security Routes - Authentication required */}
                <Route path="/2fa-setup" element={<PrivateRoute><TwoFactorSetup /></PrivateRoute>} />
                <Route path="/security-dashboard" element={<PrivateRoute><SecurityDashboard /></PrivateRoute>} />

                {/* Protected Routes - Authentication required */}
                <Route path="/incus" element={<PrivateRoute><DashboardPage /></PrivateRoute>} />
                <Route path="/incus/overview" element={
                  <PrivateRoute>
                    <BaseHeader />
                    <div className="container mx-auto px-6 py-6">
                      <DashboardOverview />
                    </div>
                  </PrivateRoute>
                } />
                <Route path="/incus/containers" element={
                  <PrivateRoute>
                    <BaseHeader />
                    <ContainerManagement />
                  </PrivateRoute>
                } />
                
                {/* Notification system routes */}
                <Route path="/incus/notifications" element={
                  <PrivateRoute>
                    <NotificationsPage />
                  </PrivateRoute>
                } />
                <Route path="/incus/alerts" element={
                  <PrivateRoute>
                    <BaseHeader />
                    <div className="container mx-auto px-6 py-6">
                      <AlertManagement />
                    </div>
                  </PrivateRoute>
                } />
                <Route path="/incus/monitoring" element={
                  <PrivateRoute>
                    <BaseHeader />
                    <div className="container mx-auto px-6 py-6">
                      <SystemStatusMonitor />
                    </div>
                  </PrivateRoute>
                } />
                <Route path="/incus/events" element={
                  <PrivateRoute>
                    <BaseHeader />
                    <div className="container mx-auto px-6 py-6">
                      <RealTimeEventDashboard />
                    </div>
                  </PrivateRoute>
                } />
                
                <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />

                {/* Catch-all route for 404 */}
                <Route path="*" element={<NotFound />} />
              </Routes>
              <AuthDebugger />
              {/* Toast notifications overlay */}
              <ToastNotifications />
            </MainWrapper>
          </ProfileProvider>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  </ErrorBoundary>
);
}

export default App;
