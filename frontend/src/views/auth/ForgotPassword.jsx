import { useState, useEffect } from "react";
import BaseHeader from "../partials/BaseHeader";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import Swal from "sweetalert2";
function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isEmailSent, setIsEmailSent] = useState(false);

  const navigate = useNavigate();
  const { isAuthenticated, forgotPassword } = useAuth();

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/incus", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const result = await forgotPassword(email);
      
      if (result.success) {
        setIsEmailSent(true);
        Swal.fire({
          icon: 'success',
          title: 'Reset Email Sent!',
          html: `
            <p>We've sent a password reset link to <strong>${email}</strong></p>
            <p>Please check your email and follow the instructions to reset your password.</p>
            <p><small>The link will expire in 1 hour.</small></p>
          `,
          confirmButtonColor: '#28a745',
          confirmButtonText: 'Back to Login'
        }).then(() => {
          navigate("/login/");
        });
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Failed to Send Email',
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
                  <h1 className="mb-1 fw-bold">Forgot Password</h1>
                  <span>Let's help you get back into your account</span>
                </div>

                {!isEmailSent ? (
                  <>
                    <form
                      className="needs-validation"
                      noValidate=""
                      onSubmit={handleEmailSubmit}
                    >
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
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                        <div className="form-text">
                          We'll send password reset instructions to this email address.
                        </div>
                        <div className="invalid-feedback">
                          Please enter a valid email address.
                        </div>
                      </div>

                      <div className="mb-4">
                        <div className="d-grid">
                          <button 
                            type="submit" 
                            className="btn btn-primary"
                            disabled={isLoading || !email}
                          >
                            {isLoading ? (
                              <>
                                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                                Sending...
                              </>
                            ) : (
                              <>
                                Send Reset Link <i className="fas fa-paper-plane ms-1"></i>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </form>

                    <div className="text-center">
                      <Link to="/login/" className="btn btn-link">
                        <i className="fas fa-arrow-left me-1"></i>
                        Back to Login
                      </Link>
                    </div>
                  </>
                ) : (
                  <div className="text-center">
                    <div className="mb-4">
                      <i className="fas fa-envelope-open fa-3x text-primary mb-3"></i>
                      <h4 className="fw-bold">Check Your Email</h4>
                      <p className="text-muted">
                        We've sent password reset instructions to <strong>{email}</strong>
                      </p>
                    </div>
                    
                    <div className="d-grid gap-2">
                      <button 
                        className="btn btn-outline-primary"
                        onClick={() => setIsEmailSent(false)}
                      >
                        <i className="fas fa-redo me-1"></i>
                        Try Different Email
                      </button>
                      <Link to="/login/" className="btn btn-primary">
                        <i className="fas fa-arrow-left me-1"></i>
                        Back to Login
                      </Link>
                    </div>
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

export default ForgotPassword;
