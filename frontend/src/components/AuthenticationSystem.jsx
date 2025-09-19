import React, { useState, useContext, createContext, useEffect } from 'react';

// Authentication Context
const AuthContext = createContext();

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

// Auth Provider Component
export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    useEffect(() => {
        checkAuthStatus();
    }, []);

    const checkAuthStatus = async () => {
        const token = localStorage.getItem('access_token');
        if (token) {
            try {
                const response = await fetch('/api/v1/user/profile/', {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
                
                if (response.ok) {
                    const userData = await response.json();
                    setUser(userData);
                    setIsAuthenticated(true);
                } else {
                    // Token is invalid, remove it
                    localStorage.removeItem('access_token');
                    localStorage.removeItem('refresh_token');
                }
            } catch (error) {
                console.error('Auth check failed:', error);
            }
        }
        setLoading(false);
    };

    const login = async (email, password, totpCode = null) => {
        try {
            const response = await fetch('/api/v1/user/token/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    email,
                    password,
                    totp_code: totpCode
                })
            });

            if (response.ok) {
                const data = await response.json();
                localStorage.setItem('access_token', data.access);
                localStorage.setItem('refresh_token', data.refresh);
                
                // Get user profile
                await checkAuthStatus();
                
                return { success: true, user: data.user };
            } else {
                const error = await response.json();
                return { success: false, error: error.detail || 'Login failed' };
            }
        } catch (error) {
            return { success: false, error: 'Network error' };
        }
    };

    const register = async (fullName, email, password, password2) => {
        try {
            const response = await fetch('/api/v1/user/register/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    full_name: fullName,
                    email,
                    password,
                    password2
                })
            });

            if (response.ok) {
                const data = await response.json();
                return { success: true, message: data.message };
            } else {
                const error = await response.json();
                return { success: false, error };
            }
        } catch (error) {
            return { success: false, error: 'Network error' };
        }
    };

    const logout = async () => {
        try {
            const token = localStorage.getItem('access_token');
            if (token) {
                await fetch('/api/v1/user/logout/', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
            }
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            setUser(null);
            setIsAuthenticated(false);
        }
    };

    const enable2FA = async (password) => {
        try {
            const token = localStorage.getItem('access_token');
            const response = await fetch('/api/v1/user/2fa/setup/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    action: 'enable',
                    password
                })
            });

            if (response.ok) {
                const data = await response.json();
                return { success: true, ...data };
            } else {
                const error = await response.json();
                return { success: false, error: error.message };
            }
        } catch (error) {
            return { success: false, error: 'Network error' };
        }
    };

    const verify2FA = async (password, totpCode) => {
        try {
            const token = localStorage.getItem('access_token');
            const response = await fetch('/api/v1/user/2fa/setup/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    action: 'verify',
                    password,
                    totp_code: totpCode
                })
            });

            if (response.ok) {
                const data = await response.json();
                // Update user context
                await checkAuthStatus();
                return { success: true, ...data };
            } else {
                const error = await response.json();
                return { success: false, error: error.message };
            }
        } catch (error) {
            return { success: false, error: 'Network error' };
        }
    };

    const disable2FA = async (password, totpCode) => {
        try {
            const token = localStorage.getItem('access_token');
            const response = await fetch('/api/v1/user/2fa/setup/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    action: 'disable',
                    password,
                    totp_code: totpCode
                })
            });

            if (response.ok) {
                const data = await response.json();
                // Update user context
                await checkAuthStatus();
                return { success: true, message: data.message };
            } else {
                const error = await response.json();
                return { success: false, error: error.message };
            }
        } catch (error) {
            return { success: false, error: 'Network error' };
        }
    };

    const oauthLogin = async (provider, accessToken) => {
        try {
            const response = await fetch('/api/v1/user/oauth/login/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    provider,
                    access_token: accessToken
                })
            });

            if (response.ok) {
                const data = await response.json();
                localStorage.setItem('access_token', data.access);
                localStorage.setItem('refresh_token', data.refresh);
                
                setUser(data.user);
                setIsAuthenticated(true);
                
                return { success: true, user: data.user };
            } else {
                const error = await response.json();
                return { success: false, error: error.message };
            }
        } catch (error) {
            return { success: false, error: 'Network error' };
        }
    };

    const value = {
        user,
        isAuthenticated,
        loading,
        login,
        register,
        logout,
        enable2FA,
        verify2FA,
        disable2FA,
        oauthLogin,
        checkAuthStatus
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

// Enhanced Login Component with 2FA Support
export const LoginForm = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [totpCode, setTotpCode] = useState('');
    const [requires2FA, setRequires2FA] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const { login } = useAuth();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const result = await login(email, password, totpCode);
        
        if (result.success) {
            // Redirect to dashboard or home page
            window.location.href = '/dashboard';
        } else {
            if (result.error && result.error.includes('2FA')) {
                setRequires2FA(true);
                setError('Please enter your 2FA code');
            } else {
                setError(result.error);
            }
        }
        
        setLoading(false);
    };

    return (
        <div className="max-w-md mx-auto mt-8 p-6 bg-white rounded-lg shadow-md">
            <h2 className="text-2xl font-bold mb-6 text-center">Login</h2>
            
            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
                    {error}
                </div>
            )}
            
            <form onSubmit={handleSubmit}>
                <div className="mb-4">
                    <label className="block text-gray-700 text-sm font-bold mb-2">
                        Email
                    </label>
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                        required
                    />
                </div>
                
                <div className="mb-4">
                    <label className="block text-gray-700 text-sm font-bold mb-2">
                        Password
                    </label>
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                        required
                    />
                </div>
                
                {requires2FA && (
                    <div className="mb-4">
                        <label className="block text-gray-700 text-sm font-bold mb-2">
                            2FA Code
                        </label>
                        <input
                            type="text"
                            value={totpCode}
                            onChange={(e) => setTotpCode(e.target.value)}
                            placeholder="Enter 6-digit code or backup code"
                            className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                            required
                        />
                    </div>
                )}
                
                <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-blue-500 text-white py-2 px-4 rounded-lg hover:bg-blue-600 disabled:opacity-50"
                >
                    {loading ? 'Logging in...' : 'Login'}
                </button>
            </form>
            
            <div className="mt-4 text-center">
                <a href="/forgot-password" className="text-blue-500 hover:underline">
                    Forgot Password?
                </a>
            </div>
            
            <div className="mt-4 text-center">
                <p className="text-gray-600">Don't have an account?</p>
                <a href="/register" className="text-blue-500 hover:underline">
                    Sign up here
                </a>
            </div>
        </div>
    );
};

// 2FA Setup Component
export const TwoFactorSetup = () => {
    const [step, setStep] = useState(1); // 1: password, 2: qr code, 3: verify
    const [password, setPassword] = useState('');
    const [totpCode, setTotpCode] = useState('');
    const [qrCode, setQrCode] = useState('');
    const [secret, setSecret] = useState('');
    const [backupCodes, setBackupCodes] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const { enable2FA, verify2FA } = useAuth();

    const handleEnable = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const result = await enable2FA(password);
        
        if (result.success) {
            setQrCode(result.qr_code);
            setSecret(result.secret);
            setStep(2);
        } else {
            setError(result.error);
        }
        
        setLoading(false);
    };

    const handleVerify = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const result = await verify2FA(password, totpCode);
        
        if (result.success) {
            setBackupCodes(result.backup_codes);
            setStep(3);
        } else {
            setError(result.error);
        }
        
        setLoading(false);
    };

    return (
        <div className="max-w-md mx-auto mt-8 p-6 bg-white rounded-lg shadow-md">
            <h2 className="text-2xl font-bold mb-6 text-center">Setup Two-Factor Authentication</h2>
            
            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
                    {error}
                </div>
            )}
            
            {step === 1 && (
                <form onSubmit={handleEnable}>
                    <div className="mb-4">
                        <label className="block text-gray-700 text-sm font-bold mb-2">
                            Confirm Password
                        </label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                            required
                        />
                    </div>
                    
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-blue-500 text-white py-2 px-4 rounded-lg hover:bg-blue-600 disabled:opacity-50"
                    >
                        {loading ? 'Setting up...' : 'Enable 2FA'}
                    </button>
                </form>
            )}
            
            {step === 2 && (
                <div>
                    <p className="text-gray-600 mb-4">
                        Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.):
                    </p>
                    
                    <div className="text-center mb-4">
                        <img src={`data:image/png;base64,${qrCode}`} alt="2FA QR Code" className="mx-auto" />
                    </div>
                    
                    <p className="text-sm text-gray-500 mb-4">
                        Or enter this secret manually: <code className="bg-gray-100 px-2 py-1 rounded">{secret}</code>
                    </p>
                    
                    <form onSubmit={handleVerify}>
                        <div className="mb-4">
                            <label className="block text-gray-700 text-sm font-bold mb-2">
                                Verification Code
                            </label>
                            <input
                                type="text"
                                value={totpCode}
                                onChange={(e) => setTotpCode(e.target.value)}
                                placeholder="Enter 6-digit code"
                                className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:border-blue-500"
                                required
                            />
                        </div>
                        
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-green-500 text-white py-2 px-4 rounded-lg hover:bg-green-600 disabled:opacity-50"
                        >
                            {loading ? 'Verifying...' : 'Verify & Complete Setup'}
                        </button>
                    </form>
                </div>
            )}
            
            {step === 3 && (
                <div>
                    <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
                        2FA has been successfully enabled!
                    </div>
                    
                    <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded mb-4">
                        <p className="font-bold">Important: Save these backup codes!</p>
                        <p className="text-sm">You can use these codes to access your account if you lose your authenticator device.</p>
                    </div>
                    
                    <div className="bg-gray-100 p-4 rounded mb-4">
                        {backupCodes.map((code, index) => (
                            <div key={index} className="font-mono text-sm">{code}</div>
                        ))}
                    </div>
                    
                    <button
                        onClick={() => window.location.href = '/dashboard'}
                        className="w-full bg-blue-500 text-white py-2 px-4 rounded-lg hover:bg-blue-600"
                    >
                        Continue to Dashboard
                    </button>
                </div>
            )}
        </div>
    );
};

// OAuth Login Buttons
export const OAuthButtons = () => {
    const { oauthLogin } = useAuth();
    
    const handleGoogleLogin = async () => {
        try {
            // Redirect to Django allauth Google OAuth endpoint
            const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
            window.location.href = `${baseUrl}/accounts/google/login/`;
        } catch (error) {
            console.error('Google OAuth error:', error);
            alert('Failed to initiate Google login');
        }
    };
    
    const handleGitHubLogin = async () => {
        try {
            // Redirect to Django allauth GitHub OAuth endpoint
            const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
            window.location.href = `${baseUrl}/accounts/github/login/`;
        } catch (error) {
            console.error('GitHub OAuth error:', error);
            alert('Failed to initiate GitHub login');
        }
    };
    
    return (
        <div className="space-y-3">
            <button
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
                <img src="/google-icon.svg" alt="Google" className="w-5 h-5 mr-2" />
                Continue with Google
            </button>
            
            <button
                onClick={handleGitHubLogin}
                className="w-full flex items-center justify-center px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900"
            >
                <img src="/github-icon.svg" alt="GitHub" className="w-5 h-5 mr-2" />
                Continue with GitHub
            </button>
        </div>
    );
};

export default { AuthProvider, LoginForm, TwoFactorSetup, OAuthButtons };
