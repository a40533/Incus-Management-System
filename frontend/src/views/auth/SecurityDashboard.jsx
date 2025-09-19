import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import BaseHeader from "../partials/BaseHeader";
import { useAuth } from "../../contexts/AuthContext";
import Swal from "sweetalert2";

function SecurityDashboard() {
  const [securityEvents, setSecurityEvents] = useState([]);
  const [loginHistory, setLoginHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const navigate = useNavigate();
  const { isAuthenticated, user, getSecurityDashboard, changePassword, disable2FA } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login", { replace: true });
      return;
    }

    loadSecurityData();
  }, [isAuthenticated, navigate]);

  const loadSecurityData = async () => {
    setIsLoading(true);
    try {
      const result = await getSecurityDashboard();
      if (result.success) {
        setSecurityEvents(result.security_events || []);
        setLoginHistory(result.login_history || []);
      }
    } catch (error) {
      console.error("Failed to load security data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePassword = async () => {
    const { value: formValues } = await Swal.fire({
      title: 'Change Password',
      html: `
        <input id="current_password" type="password" class="swal2-input" placeholder="Current Password">
        <input id="new_password" type="password" class="swal2-input" placeholder="New Password">
        <input id="confirm_password" type="password" class="swal2-input" placeholder="Confirm New Password">
      `,
      focusConfirm: false,
      preConfirm: () => {
        const currentPassword = document.getElementById('current_password').value;
        const newPassword = document.getElementById('new_password').value;
        const confirmPassword = document.getElementById('confirm_password').value;
        
        if (!currentPassword || !newPassword || !confirmPassword) {
          Swal.showValidationMessage('Please fill in all fields');
          return false;
        }
        
        if (newPassword !== confirmPassword) {
          Swal.showValidationMessage('New passwords do not match');
          return false;
        }
        
        if (newPassword.length < 8) {
          Swal.showValidationMessage('New password must be at least 8 characters long');
          return false;
        }
        
        return { currentPassword, newPassword, confirmPassword };
      }
    });

    if (formValues) {
      try {
        const result = await changePassword(formValues.currentPassword, formValues.newPassword);
        
        if (result.success) {
          Swal.fire({
            icon: 'success',
            title: 'Password Changed',
            text: 'Your password has been successfully updated.',
            confirmButtonColor: '#28a745'
          });
        } else {
          Swal.fire({
            icon: 'error',
            title: 'Failed to Change Password',
            text: result.error,
            confirmButtonColor: '#d33'
          });
        }
      } catch (error) {
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: 'An unexpected error occurred. Please try again.',
          confirmButtonColor: '#d33'
        });
      }
    }
  };

  const handleDisable2FA = async () => {
    const result = await Swal.fire({
      title: 'Disable Two-Factor Authentication?',
      text: 'This will make your account less secure. Are you sure?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, disable it'
    });

    if (result.isConfirmed) {
      try {
        const disableResult = await disable2FA();
        
        if (disableResult.success) {
          Swal.fire({
            icon: 'success',
            title: '2FA Disabled',
            text: 'Two-factor authentication has been disabled.',
            confirmButtonColor: '#28a745'
          });
          // Refresh user data
          window.location.reload();
        } else {
          Swal.fire({
            icon: 'error',
            title: 'Failed to Disable',
            text: disableResult.error,
            confirmButtonColor: '#d33'
          });
        }
      } catch (error) {
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: 'An unexpected error occurred. Please try again.',
          confirmButtonColor: '#d33'
        });
      }
    }
  };

  const getEventIcon = (eventType) => {
    switch (eventType) {
      case 'login_success': return 'fas fa-sign-in-alt text-success';
      case 'login_failed': return 'fas fa-times-circle text-danger';
      case 'password_changed': return 'fas fa-key text-warning';
      case '2fa_enabled': return 'fas fa-shield-alt text-success';
      case '2fa_disabled': return 'fas fa-shield-alt text-warning';
      case 'account_locked': return 'fas fa-lock text-danger';
      default: return 'fas fa-info-circle text-info';
    }
  };

  const formatEventType = (eventType) => {
    return eventType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  if (isLoading) {
    return (
      <>
        <BaseHeader />
        <div className="container mt-5 pt-5 text-center">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="mt-3">Loading security dashboard...</p>
        </div>
      </>
    );
  }

  return (
    <>
      <BaseHeader />

      <section className="container mt-5 pt-5">
        <div className="row">
          <div className="col-12">
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h2 className="fw-bold">
                <i className="fas fa-shield-alt me-2"></i>
                Security Dashboard
              </h2>
              <Link to="/incus" className="btn btn-outline-primary">
                <i className="fas fa-arrow-left me-2"></i>
                Back to Dashboard
              </Link>
            </div>
          </div>
        </div>

        <div className="row g-4">
          {/* Security Overview */}
          <div className="col-md-6 col-lg-4">
            <div className="card h-100">
              <div className="card-header bg-primary text-white">
                <h5 className="mb-0">
                  <i className="fas fa-user-shield me-2"></i>
                  Account Security
                </h5>
              </div>
              <div className="card-body">
                <div className="d-flex align-items-center mb-3">
                  <div className="me-3">
                    <i className={`fas fa-${user?.totp_enabled ? 'shield-alt text-success' : 'shield text-warning'} fa-2x`}></i>
                  </div>
                  <div>
                    <h6 className="mb-1">Two-Factor Authentication</h6>
                    <span className={`badge ${user?.totp_enabled ? 'bg-success' : 'bg-warning'}`}>
                      {user?.totp_enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                </div>

                <div className="d-grid gap-2">
                  {user?.totp_enabled ? (
                    <button 
                      className="btn btn-outline-danger btn-sm"
                      onClick={handleDisable2FA}
                    >
                      <i className="fas fa-times me-2"></i>
                      Disable 2FA
                    </button>
                  ) : (
                    <Link to="/2fa-setup" className="btn btn-outline-primary btn-sm">
                      <i className="fas fa-shield-alt me-2"></i>
                      Enable 2FA
                    </Link>
                  )}
                  
                  <button 
                    className="btn btn-outline-secondary btn-sm"
                    onClick={handleChangePassword}
                  >
                    <i className="fas fa-key me-2"></i>
                    Change Password
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Account Information */}
          <div className="col-md-6 col-lg-4">
            <div className="card h-100">
              <div className="card-header bg-info text-white">
                <h5 className="mb-0">
                  <i className="fas fa-info-circle me-2"></i>
                  Account Info
                </h5>
              </div>
              <div className="card-body">
                <div className="mb-3">
                  <small className="text-muted">Email</small>
                  <div className="fw-bold">{user?.email}</div>
                </div>
                
                <div className="mb-3">
                  <small className="text-muted">Full Name</small>
                  <div className="fw-bold">{user?.full_name}</div>
                </div>
                
                <div className="mb-3">
                  <small className="text-muted">Account Status</small>
                  <div>
                    <span className={`badge ${user?.is_verified ? 'bg-success' : 'bg-warning'}`}>
                      {user?.is_verified ? 'Verified' : 'Unverified'}
                    </span>
                  </div>
                </div>

                <div className="mb-3">
                  <small className="text-muted">Member Since</small>
                  <div className="fw-bold">
                    {user?.date_joined ? new Date(user.date_joined).toLocaleDateString() : 'N/A'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Security Score */}
          <div className="col-md-12 col-lg-4">
            <div className="card h-100">
              <div className="card-header bg-success text-white">
                <h5 className="mb-0">
                  <i className="fas fa-chart-line me-2"></i>
                  Security Score
                </h5>
              </div>
              <div className="card-body text-center">
                <div className="mb-3">
                  <div className="display-4 fw-bold text-success">
                    {user?.totp_enabled ? '85' : '65'}%
                  </div>
                  <small className="text-muted">Overall Security</small>
                </div>
                
                <div className="progress mb-3">
                  <div 
                    className="progress-bar bg-success" 
                    role="progressbar" 
                    style={{ width: `${user?.totp_enabled ? '85' : '65'}%` }}
                  ></div>
                </div>

                <small className="text-muted">
                  {user?.totp_enabled 
                    ? 'Great! Your account is well protected.' 
                    : 'Enable 2FA to improve your security score.'
                  }
                </small>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Security Events */}
        <div className="row mt-4">
          <div className="col-12">
            <div className="card">
              <div className="card-header">
                <h5 className="mb-0">
                  <i className="fas fa-history me-2"></i>
                  Recent Security Events
                </h5>
              </div>
              <div className="card-body">
                {securityEvents.length > 0 ? (
                  <div className="list-group list-group-flush">
                    {securityEvents.slice(0, 10).map((event, index) => (
                      <div key={index} className="list-group-item">
                        <div className="d-flex align-items-center">
                          <div className="me-3">
                            <i className={getEventIcon(event.event_type)}></i>
                          </div>
                          <div className="flex-grow-1">
                            <div className="fw-bold">{formatEventType(event.event_type)}</div>
                            <small className="text-muted">
                              IP: {event.ip_address} • {new Date(event.timestamp).toLocaleString()}
                            </small>
                            {event.details && (
                              <div className="small text-muted mt-1">{event.details}</div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-muted py-4">
                    <i className="fas fa-shield-alt fa-3x mb-3"></i>
                    <p>No security events recorded yet.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Login History */}
        <div className="row mt-4">
          <div className="col-12">
            <div className="card">
              <div className="card-header">
                <h5 className="mb-0">
                  <i className="fas fa-sign-in-alt me-2"></i>
                  Recent Login History
                </h5>
              </div>
              <div className="card-body">
                {loginHistory.length > 0 ? (
                  <div className="table-responsive">
                    <table className="table table-striped">
                      <thead>
                        <tr>
                          <th>Status</th>
                          <th>Date & Time</th>
                          <th>IP Address</th>
                          <th>User Agent</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loginHistory.slice(0, 10).map((login, index) => (
                          <tr key={index}>
                            <td>
                              <span className={`badge ${login.success ? 'bg-success' : 'bg-danger'}`}>
                                {login.success ? 'Success' : 'Failed'}
                              </span>
                            </td>
                            <td>{new Date(login.timestamp).toLocaleString()}</td>
                            <td className="font-monospace">{login.ip_address}</td>
                            <td className="small text-muted" style={{ maxWidth: '200px' }}>
                              {login.user_agent ? login.user_agent.substring(0, 50) + '...' : 'N/A'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center text-muted py-4">
                    <i className="fas fa-clock fa-3x mb-3"></i>
                    <p>No login history available.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default SecurityDashboard;
