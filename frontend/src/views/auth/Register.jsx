import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import BaseHeader from "../partials/BaseHeader";
import { useAuth } from "../../contexts/AuthContext";
import Swal from "sweetalert2";

function Register() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPassword2, setShowPassword2] = useState(false);
  const [agreeToTerms, setAgreeToTerms] = useState(false);

  const navigate = useNavigate();
  const { register, isAuthenticated } = useAuth();

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/incus", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    // Basic validation
    if (!agreeToTerms) {
      Swal.fire({
        icon: 'warning',
        title: 'Terms Required',
        text: 'Please agree to the Terms of Service and Privacy Policy to continue.',
        confirmButtonColor: '#f39c12'
      });
      setIsLoading(false);
      return;
    }

    if (password !== password2) {
      Swal.fire({
        icon: 'error',
        title: 'Passwords Don\'t Match',
        text: 'Please ensure both password fields match.',
        confirmButtonColor: '#d33'
      });
      setIsLoading(false);
      return;
    }

    try {
      const result = await register(fullName, email, password, password2);
      
      if (result.success) {
        Swal.fire({
          icon: 'success',
          title: 'Registration Successful!',
          html: `
            <p>Welcome ${fullName}! Your account has been created successfully.</p>
            <p><strong>Important:</strong> Please check your email and click the verification link to activate your account.</p>
          `,
          confirmButtonColor: '#28a745',
          confirmButtonText: 'Go to Login'
        }).then(() => {
          navigate("/login/");
        });
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Registration Failed',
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
    } finally {
      setIsLoading(false);
    }
  };

  const handleOAuthRegister = async (provider) => {
    try {
      // Get the base URL for the backend (using Vite env variables)
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
      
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
        text: `Failed to initiate ${provider} registration. Please try again.`,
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
                  <h1 className="mb-1 fw-bold">Sign up</h1>
                  <span>
                    Already have an account?
                    <Link to="/login/" className="ms-1">
                      Sign In
                    </Link>
                  </span>
                </div>

                {/* OAuth Registration Buttons */}
                <div className="mb-4">
                  <div className="d-grid gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-danger d-flex align-items-center justify-content-center"
                      onClick={() => handleOAuthRegister('Google')}
                    >
                      <i className="fab fa-google me-2"></i>
                      Sign up with Google
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-dark d-flex align-items-center justify-content-center"
                      onClick={() => handleOAuthRegister('GitHub')}
                    >
                      <i className="fab fa-github me-2"></i>
                      Sign up with GitHub
                    </button>
                  </div>
                  
                  <div className="position-relative my-4">
                    <hr />
                    <div className="position-absolute top-50 start-50 translate-middle bg-white px-3">
                      <small className="text-muted">or</small>
                    </div>
                  </div>
                </div>
                {/* Form */}
                <form
                  className="needs-validation"
                  noValidate=""
                  onSubmit={handleSubmit}
                >
                  {/* Full Name */}
                  <div className="mb-3">
                    <label htmlFor="full_name" className="form-label">
                      Full Name
                    </label>
                    <input
                      type="text"
                      id="full_name"
                      className="form-control"
                      name="full_name"
                      placeholder="John Doe"
                      required=""
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                    <div className="invalid-feedback">
                      Please enter your full name.
                    </div>
                  </div>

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
                    <div className="form-text">
                      Password must be at least 8 characters long and contain uppercase, lowercase, numbers, and special characters.
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div className="mb-3">
                    <label htmlFor="password2" className="form-label">
                      Confirm Password
                    </label>
                    <div className="input-group">
                      <input
                        type={showPassword2 ? "text" : "password"}
                        id="password2"
                        className="form-control"
                        name="password2"
                        placeholder="**************"
                        required=""
                        value={password2}
                        onChange={(e) => setPassword2(e.target.value)}
                      />
                      <button
                        className="btn btn-outline-secondary"
                        type="button"
                        onClick={() => setShowPassword2(!showPassword2)}
                      >
                        <i className={`fas ${showPassword2 ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                      </button>
                    </div>
                    <div className="invalid-feedback">
                      Passwords must match.
                    </div>
                  </div>

                  {/* Terms and Conditions */}
                  <div className="mb-3">
                    <div className="form-check">
                      <input
                        type="checkbox"
                        className="form-check-input"
                        id="agreeToTerms"
                        checked={agreeToTerms}
                        onChange={(e) => setAgreeToTerms(e.target.checked)}
                        required
                      />
                      <label className="form-check-label" htmlFor="agreeToTerms">
                        I agree to the <Link to="/terms" target="_blank">Terms of Service</Link> and <Link to="/privacy" target="_blank">Privacy Policy</Link>
                      </label>
                    </div>
                  </div>
                  {/* Submit Button */}
                  <div>
                    <div className="d-grid">
                      <button 
                        type="submit" 
                        className="btn btn-primary"
                        disabled={isLoading || !agreeToTerms}
                      >
                        {isLoading ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                            Creating Account...
                          </>
                        ) : (
                          <>
                            Sign Up <i className="fas fa-user-plus ms-1"></i>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>

                {/* Additional Information */}
                <div className="text-center mt-4">
                  <small className="text-muted">
                    By signing up, you'll receive a verification email to activate your account.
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

export default Register;
