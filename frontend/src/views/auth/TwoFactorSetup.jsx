import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import BaseHeader from "../partials/BaseHeader";
import { useAuth } from "../../contexts/AuthContext";
import Swal from "sweetalert2";

function TwoFactorSetup() {
  const [qrCodeUrl, setQrCodeUrl] = useState("");
  const [backupCodes, setBackupCodes] = useState([]);
  const [verificationCode, setVerificationCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false);
  const [step, setStep] = useState(1); // 1: QR Code, 2: Verification, 3: Backup Codes

  const navigate = useNavigate();
  const { isAuthenticated, enable2FA, verify2FA, disable2FA, user } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login", { replace: true });
      return;
    }

    // Check if 2FA is already enabled
    if (user?.totp_enabled) {
      setIsEnabled(true);
    }
  }, [isAuthenticated, navigate, user]);

  const handleEnable2FA = async () => {
    try {
      const result = await enable2FA();
      
      if (result.success) {
        setQrCodeUrl(result.qr_code_url);
        setStep(2);
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Setup Failed',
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
  };

  const handleVerify2FA = async (e) => {
    e.preventDefault();
    setIsVerifying(true);

    try {
      const result = await verify2FA(verificationCode);
      
      if (result.success) {
        setBackupCodes(result.backup_codes);
        setStep(3);
        setIsEnabled(true);
        
        Swal.fire({
          icon: 'success',
          title: '2FA Enabled!',
          text: 'Two-factor authentication has been successfully enabled for your account.',
          confirmButtonColor: '#28a745'
        });
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Verification Failed',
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
      setIsVerifying(false);
    }
  };

  const handleDisable2FA = async () => {
    const result = await Swal.fire({
      title: 'Disable Two-Factor Authentication?',
      text: 'This will make your account less secure. Are you sure you want to continue?',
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
          setIsEnabled(false);
          setStep(1);
          setQrCodeUrl("");
          setBackupCodes([]);
          
          Swal.fire({
            icon: 'success',
            title: '2FA Disabled',
            text: 'Two-factor authentication has been disabled.',
            confirmButtonColor: '#28a745'
          });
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

  const downloadBackupCodes = () => {
    const content = `Two-Factor Authentication Backup Codes
Generated: ${new Date().toLocaleString()}
Account: ${user?.email}

IMPORTANT: Save these codes in a safe place. Each code can only be used once.

${backupCodes.join('\n')}

Keep these codes safe and secure!`;

    const blob = new Blob([content], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '2fa-backup-codes.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  return (
    <>
      <BaseHeader />

      <section className="container mt-5 pt-5">
        <div className="row justify-content-center">
          <div className="col-lg-8 col-md-10">
            <div className="card shadow">
              <div className="card-header bg-primary text-white">
                <h3 className="mb-0">
                  <i className="fas fa-shield-alt me-2"></i>
                  Two-Factor Authentication
                </h3>
              </div>
              
              <div className="card-body p-5">
                {isEnabled ? (
                  // 2FA is already enabled
                  <div className="text-center">
                    <div className="mb-4">
                      <i className="fas fa-check-circle fa-4x text-success mb-3"></i>
                      <h4 className="fw-bold">Two-Factor Authentication is Enabled</h4>
                      <p className="text-muted">
                        Your account is protected with two-factor authentication.
                      </p>
                    </div>

                    <div className="row g-3">
                      <div className="col-md-6">
                        <button 
                          className="btn btn-outline-primary w-100"
                          onClick={() => navigate("/security-dashboard")}
                        >
                          <i className="fas fa-tachometer-alt me-2"></i>
                          Security Dashboard
                        </button>
                      </div>
                      <div className="col-md-6">
                        <button 
                          className="btn btn-outline-danger w-100"
                          onClick={handleDisable2FA}
                        >
                          <i className="fas fa-times me-2"></i>
                          Disable 2FA
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  // Setup flow
                  <>
                    {step === 1 && (
                      <div className="text-center">
                        <div className="mb-4">
                          <i className="fas fa-mobile-alt fa-4x text-primary mb-3"></i>
                          <h4 className="fw-bold">Secure Your Account</h4>
                          <p className="text-muted">
                            Add an extra layer of security to your account with two-factor authentication.
                          </p>
                        </div>

                        <div className="alert alert-info" role="alert">
                          <i className="fas fa-info-circle me-2"></i>
                          You'll need an authenticator app like Google Authenticator, Authy, or Microsoft Authenticator.
                        </div>

                        <button 
                          className="btn btn-primary btn-lg"
                          onClick={handleEnable2FA}
                        >
                          <i className="fas fa-shield-alt me-2"></i>
                          Enable Two-Factor Authentication
                        </button>
                      </div>
                    )}

                    {step === 2 && (
                      <div>
                        <div className="row">
                          <div className="col-md-6 text-center">
                            <h5 className="fw-bold mb-3">Scan QR Code</h5>
                            {qrCodeUrl && (
                              <img 
                                src={qrCodeUrl} 
                                alt="QR Code for 2FA Setup" 
                                className="img-fluid border rounded"
                                style={{ maxWidth: "200px" }}
                              />
                            )}
                            <p className="text-muted mt-3 small">
                              Scan this QR code with your authenticator app
                            </p>
                          </div>
                          
                          <div className="col-md-6">
                            <h5 className="fw-bold mb-3">Verify Setup</h5>
                            <form onSubmit={handleVerify2FA}>
                              <div className="mb-3">
                                <label htmlFor="verificationCode" className="form-label">
                                  Enter verification code
                                </label>
                                <input
                                  type="text"
                                  id="verificationCode"
                                  className="form-control form-control-lg text-center"
                                  placeholder="000000"
                                  maxLength="6"
                                  value={verificationCode}
                                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                                  required
                                />
                                <div className="form-text">
                                  Enter the 6-digit code from your authenticator app
                                </div>
                              </div>
                              
                              <div className="d-grid gap-2">
                                <button 
                                  type="submit" 
                                  className="btn btn-success"
                                  disabled={isVerifying || verificationCode.length !== 6}
                                >
                                  {isVerifying ? (
                                    <>
                                      <span className="spinner-border spinner-border-sm me-2"></span>
                                      Verifying...
                                    </>
                                  ) : (
                                    <>
                                      <i className="fas fa-check me-2"></i>
                                      Verify & Enable
                                    </>
                                  )}
                                </button>
                                
                                <button 
                                  type="button" 
                                  className="btn btn-outline-secondary"
                                  onClick={() => setStep(1)}
                                >
                                  <i className="fas fa-arrow-left me-2"></i>
                                  Back
                                </button>
                              </div>
                            </form>
                          </div>
                        </div>
                      </div>
                    )}

                    {step === 3 && (
                      <div className="text-center">
                        <div className="mb-4">
                          <i className="fas fa-key fa-4x text-warning mb-3"></i>
                          <h4 className="fw-bold">Save Your Backup Codes</h4>
                          <p className="text-muted">
                            Store these backup codes in a safe place. You can use them to access your account if you lose your phone.
                          </p>
                        </div>

                        <div className="alert alert-warning" role="alert">
                          <i className="fas fa-exclamation-triangle me-2"></i>
                          Each backup code can only be used once. Save them securely!
                        </div>

                        <div className="row justify-content-center">
                          <div className="col-md-8">
                            <div className="card bg-light">
                              <div className="card-body">
                                <div className="row g-2">
                                  {backupCodes.map((code, index) => (
                                    <div key={index} className="col-md-6">
                                      <code className="d-block p-2 bg-white border rounded text-center">
                                        {code}
                                      </code>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4">
                          <div className="d-grid gap-2 d-md-flex justify-content-md-center">
                            <button 
                              className="btn btn-primary"
                              onClick={downloadBackupCodes}
                            >
                              <i className="fas fa-download me-2"></i>
                              Download Codes
                            </button>
                            
                            <button 
                              className="btn btn-success"
                              onClick={() => navigate("/incus")}
                            >
                              <i className="fas fa-check me-2"></i>
                              Complete Setup
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default TwoFactorSetup;
