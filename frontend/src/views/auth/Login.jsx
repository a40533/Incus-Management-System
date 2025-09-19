import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import BaseHeader from "../partials/BaseHeader";
import { useAuth } from "../../contexts/AuthContext";
import Swal from "sweetalert2";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [requires2FA, setRequires2FA] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated } = useAuth();

  // Get the intended destination from location state, or default to /incus
  const from = location.state?.from?.pathname || "/incus";

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, from]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const result = await login(email, password, totpCode);
      
      if (result.success) {
        // Show success message
        Swal.fire({
          icon: 'success',
          title: 'Welcome back!',
          text: `Hello ${result.user.full_name}, you've been logged in successfully.`,
          timer: 2000,
          showConfirmButton: false
        });
        
        // Redirect to the intended destination or default route
        navigate(from, { replace: true });
      } else {
        // Check if 2FA is required
        if (result.error && result.error.includes('2FA')) {
          setRequires2FA(true);
          Swal.fire({
            icon: 'info',
            title: '2FA Required',
            text: 'Please enter your two-factor authentication code.',
            confirmButtonColor: '#3085d6'
          });
        } else if (result.error && result.error.includes('Email not verified')) {
          Swal.fire({
            icon: 'warning',
            title: 'Email Not Verified',
            text: 'Please verify your email address before logging in. Check your inbox for the verification link.',
            confirmButtonColor: '#f39c12'
          });
        } else if (result.error && result.error.includes('Account is temporarily locked')) {
          Swal.fire({
            icon: 'error',
            title: 'Account Locked',
            text: 'Your account has been temporarily locked due to multiple failed login attempts. Please try again later.',
            confirmButtonColor: '#d33'
          });
        } else {
          Swal.fire({
            icon: 'error',
            title: 'Login Failed',
            text: result.error,
            confirmButtonColor: '#d33'
          });
        }
      }
    } catch (error) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'An unexpected error occurred. Please try again.',
        confirmButtonColor: '#d33'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleOAuthLogin = async (provider) => {
    console.log(`NEW VERSION: Starting OAuth flow for ${provider}`);
    try {
      // Get the base URL for the backend (using Vite env variables)
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
      
      console.log(`Redirecting to: ${baseUrl}/accounts/${provider.toLowerCase()}/login/`);
      
      // Redirect to Django allauth OAuth endpoint
      if (provider === 'Google') {
        window.location.href = `${baseUrl}/accounts/google/login/`;
      } else if (provider === 'GitHub') {
        window.location.href = `${baseUrl}/accounts/github/login/`;
      }
    } catch (error) {
      console.error(`${provider} OAuth error:`, error);
      Swal.fire({
        icon: 'error',
        title: 'Authentication Error',
        text: `Failed to initiate ${provider} login. Please try again.`,
        confirmButtonColor: '#d33'
      });
    }
  };

  return (
    <>
      <BaseHeader />

      <section
        className="container d-flex flex-column vh-100"
        style={{ marginTop: "150px" }}
      >
        <div className="row align-items-center justify-content-center g-0 h-lg-100 py-8">
          <div className="col-lg-5 col-md-8 py-8 py-xl-0">
            <div className="card shadow">
              <div className="card-body p-6">
                <div className="mb-4">
                  <h1 className="mb-1 fw-bold">Sign in</h1>
                  <span>
                    Don't have an account?
                    <Link to="/register/" className="ms-1">
                      Sign up
                    </Link>
                  </span>
                </div>

                {/* OAuth Login Buttons */}
                <div className="mb-4">
                  <div className="d-grid gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-danger d-flex align-items-center justify-content-center"
                      onClick={() => handleOAuthLogin('Google')}
                    >
                      <i className="fab fa-google me-2"></i>
                      Continue with Google
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-dark d-flex align-items-center justify-content-center"
                      onClick={() => handleOAuthLogin('GitHub')}
                    >
                      <i className="fab fa-github me-2"></i>
                      Continue with GitHub
                    </button>
                  </div>
                  
                  <div className="position-relative my-4">
                    <hr />
                    <div className="position-absolute top-50 start-50 translate-middle bg-white px-3">
                      <small className="text-muted">or</small>
                    </div>
                  </div>
                </div>

                {/* Login Form */}
                <form
                  className="needs-validation"
                  noValidate=""
                  onSubmit={handleSubmit}
                >
                  {/* Email */}
                  <div className="mb-3">
                    <label htmlFor="email" className="form-label">
                      Email Address
                    </label>
                    <input
                      type="email"
                      id="email"
                      className="form-control"
                      name="email"
                      placeholder="johndoe@gmail.com"
                      required=""
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                    <div className="invalid-feedback">
                      Please enter a valid email address.
                    </div>
                  </div>

                  {/* Password */}
                  <div className="mb-3">
                    <label htmlFor="password" className="form-label">
                      Password
                    </label>
                    <div className="input-group">
                      <input
                        type={showPassword ? "text" : "password"}
                        id="password"
                        className="form-control"
                        name="password"
                        placeholder="**************"
                        required=""
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        className="btn btn-outline-secondary"
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                      </button>
                    </div>
                    <div className="invalid-feedback">
                      Please enter your password.
                    </div>
                  </div>

                  {/* 2FA Code */}
                  {requires2FA && (
                    <div className="mb-3">
                      <label htmlFor="totpCode" className="form-label">
                        Two-Factor Authentication Code
                      </label>
                      <input
                        type="text"
                        id="totpCode"
                        className="form-control"
                        name="totpCode"
                        placeholder="Enter 6-digit code or backup code"
                        maxLength="8"
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value)}
                        autoComplete="one-time-code"
                      />
                      <div className="form-text">
                        Enter the 6-digit code from your authenticator app, or use one of your backup codes.
                      </div>
                    </div>
                  )}

                  {/* Remember Me & Forgot Password */}
                  <div className="d-lg-flex justify-content-between align-items-center mb-4">
                    <div className="form-check">
                      <input
                        type="checkbox"
                        className="form-check-input"
                        id="rememberme"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                      />
                      <label className="form-check-label" htmlFor="rememberme">
                        Remember me
                      </label>
                    </div>
                    <div>
                      <Link to="/forgot-password/">Forgot your password?</Link>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div>
                    <div className="d-grid">
                      <button 
                        type="submit" 
                        className="btn btn-primary"
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                            Processing...
                          </>
                        ) : (
                          <>
                            Sign in <i className="fas fa-sign-in-alt ms-1"></i>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>

                {/* Help Text */}
                <div className="text-center mt-4">
                  <small className="text-muted">
                    Need help? <Link to="/support">Contact Support</Link>
                  </small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default Login;