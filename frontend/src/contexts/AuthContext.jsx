import { createContext, useContext, useState, useEffect } from 'react';
import apiInstance from '../utils/axios';
import { useAuthStore } from '../store/auth';
import Cookie from 'js-cookie';
import jwt_decode from 'jwt-decode';
import Swal from 'sweetalert2';

const AuthContext = createContext();

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const { setUser: setStoreUser, clearUser: clearStoreUser } = useAuthStore();

    useEffect(() => {
        checkAuthStatus();
    }, []);

    const checkAuthStatus = async () => {
        const token = Cookie.get('access_token');
        if (token) {
            try {
                const response = await apiInstance.get('/user/profile/');
                if (response.status === 200) {
                    const userData = response.data;
                    setUser(userData);
                    setStoreUser(userData);
                    setIsAuthenticated(true);
                }
            } catch (error) {
                console.error('Auth check failed:', error);
                // Token is invalid, remove it
                Cookie.remove('access_token', { path: '/' });
                Cookie.remove('refresh_token', { path: '/' });
                clearStoreUser();
            }
        }
        setLoading(false);
    };

    const login = async (email, password, totpCode = null) => {
        try {
            const response = await apiInstance.post('/user/token/', {
                email,
                password,
                totp_code: totpCode
            });

            if (response.status === 200) {
                const data = response.data;
                
                // Set tokens
                const isDevelopment = import.meta.env.DEV;
                const isSecure = !isDevelopment && window.location.protocol === 'https:';
                
                Cookie.set('access_token', data.access, { 
                    expires: 1, 
                    secure: isSecure,
                    sameSite: 'Lax',
                    path: '/'
                });
                
                Cookie.set('refresh_token', data.refresh, { 
                    expires: 7, 
                    secure: isSecure,
                    sameSite: 'Lax',
                    path: '/'
                });

                // Decode token to get user info
                const decodedToken = jwt_decode(data.access);
                const userData = {
                    user_id: decodedToken.user_id,
                    username: decodedToken.username,
                    email: decodedToken.email,
                    full_name: decodedToken.full_name,
                    is_2fa_enabled: decodedToken.is_2fa_enabled,
                    is_email_verified: decodedToken.is_email_verified
                };

                setUser(userData);
                setStoreUser(userData);
                setIsAuthenticated(true);

                return { success: true, user: userData };
            }
        } catch (error) {
            const errorMessage = error.response?.data?.detail || 
                               error.response?.data?.non_field_errors?.[0] || 
                               'Login failed';
            return { success: false, error: errorMessage };
        }
    };

    const register = async (fullName, email, password, password2) => {
        try {
            const response = await apiInstance.post('/user/register/', {
                full_name: fullName,
                email,
                password,
                password2
            });

            if (response.status === 201) {
                return { 
                    success: true, 
                    message: response.data.message || 'Registration successful. Please check your email to verify your account.' 
                };
            }
        } catch (error) {
            const errorData = error.response?.data;
            let errorMessage = 'Registration failed';
            
            if (errorData) {
                if (typeof errorData === 'string') {
                    errorMessage = errorData;
                } else if (errorData.email) {
                    errorMessage = `Email: ${errorData.email[0]}`;
                } else if (errorData.password) {
                    errorMessage = `Password: ${errorData.password[0]}`;
                } else if (errorData.full_name) {
                    errorMessage = `Name: ${errorData.full_name[0]}`;
                } else if (errorData.non_field_errors) {
                    errorMessage = errorData.non_field_errors[0];
                }
            }
            
            return { success: false, error: errorMessage };
        }
    };

    const logout = async () => {
        try {
            const token = Cookie.get('access_token');
            if (token) {
                await apiInstance.post('/user/logout/');
            }
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            Cookie.remove('access_token', { path: '/' });
            Cookie.remove('refresh_token', { path: '/' });
            setUser(null);
            setIsAuthenticated(false);
            clearStoreUser();
        }
    };

    const verifyEmail = async (token) => {
        try {
            const response = await apiInstance.post('/user/verify-email/', { token });
            if (response.status === 200) {
                Swal.fire({
                    icon: 'success',
                    title: 'Email Verified!',
                    text: 'Your email has been verified successfully.',
                    confirmButtonColor: '#3085d6'
                });
                // Update user status
                await checkAuthStatus();
                return { success: true };
            }
        } catch (error) {
            const errorMessage = error.response?.data?.message || 'Email verification failed';
            Swal.fire({
                icon: 'error',
                title: 'Verification Failed',
                text: errorMessage,
                confirmButtonColor: '#d33'
            });
            return { success: false, error: errorMessage };
        }
    };

    const enable2FA = async (password) => {
        try {
            const response = await apiInstance.post('/user/2fa/setup/', {
                action: 'enable',
                password
            });

            if (response.status === 200) {
                return { success: true, ...response.data };
            }
        } catch (error) {
            const errorMessage = error.response?.data?.message || '2FA setup failed';
            return { success: false, error: errorMessage };
        }
    };

    const verify2FA = async (password, totpCode) => {
        try {
            const response = await apiInstance.post('/user/2fa/setup/', {
                action: 'verify',
                password,
                totp_code: totpCode
            });

            if (response.status === 200) {
                // Update user context
                await checkAuthStatus();
                return { success: true, ...response.data };
            }
        } catch (error) {
            const errorMessage = error.response?.data?.message || 'Invalid 2FA code';
            return { success: false, error: errorMessage };
        }
    };

    const disable2FA = async (password, totpCode) => {
        try {
            const response = await apiInstance.post('/user/2fa/setup/', {
                action: 'disable',
                password,
                totp_code: totpCode
            });

            if (response.status === 200) {
                // Update user context
                await checkAuthStatus();
                return { success: true, message: response.data.message };
            }
        } catch (error) {
            const errorMessage = error.response?.data?.message || '2FA disable failed';
            return { success: false, error: errorMessage };
        }
    };

    const generateBackupCodes = async (password) => {
        try {
            const response = await apiInstance.post('/user/2fa/backup-codes/', {
                password
            });

            if (response.status === 200) {
                return { success: true, backup_codes: response.data.backup_codes };
            }
        } catch (error) {
            const errorMessage = error.response?.data?.message || 'Failed to generate backup codes';
            return { success: false, error: errorMessage };
        }
    };

    const changePassword = async (oldPassword, newPassword, totpCode = null) => {
        try {
            const requestData = {
                old_password: oldPassword,
                new_password: newPassword
            };

            if (totpCode) {
                requestData.totp_code = totpCode;
            }

            const response = await apiInstance.post('/user/change-password/', requestData);

            if (response.status === 200) {
                Swal.fire({
                    icon: 'success',
                    title: 'Password Changed!',
                    text: 'Your password has been changed successfully.',
                    confirmButtonColor: '#3085d6'
                });
                return { success: true, message: response.data.message };
            }
        } catch (error) {
            const errorMessage = error.response?.data?.message || 
                               error.response?.data?.old_password?.[0] ||
                               error.response?.data?.new_password?.[0] ||
                               error.response?.data?.totp_code?.[0] ||
                               'Password change failed';
            return { success: false, error: errorMessage };
        }
    };

    const requestPasswordReset = async (email) => {
        try {
            const response = await apiInstance.get(`/user/password-reset/${email}/`);
            if (response.status === 200) {
                Swal.fire({
                    icon: 'success',
                    title: 'Reset Email Sent!',
                    text: 'Please check your email for password reset instructions.',
                    confirmButtonColor: '#3085d6'
                });
                return { success: true };
            }
        } catch (error) {
            const errorMessage = error.response?.data?.message || 'Failed to send reset email';
            Swal.fire({
                icon: 'error',
                title: 'Reset Failed',
                text: errorMessage,
                confirmButtonColor: '#d33'
            });
            return { success: false, error: errorMessage };
        }
    };

    const resetPassword = async (otp, uuidb64, password) => {
        try {
            const response = await apiInstance.post('/user/password-change/', {
                otp,
                uuidb64,
                password
            });

            if (response.status === 201) {
                Swal.fire({
                    icon: 'success',
                    title: 'Password Reset!',
                    text: 'Your password has been reset successfully. You can now login with your new password.',
                    confirmButtonColor: '#3085d6'
                });
                return { success: true, message: response.data.message };
            }
        } catch (error) {
            const errorMessage = error.response?.data?.message || 'Password reset failed';
            return { success: false, error: errorMessage };
        }
    };

    const oauthLogin = async (provider, accessToken) => {
        try {
            const response = await apiInstance.post('/user/oauth/login/', {
                provider,
                access_token: accessToken
            });

            if (response.status === 200) {
                const data = response.data;
                
                // Set tokens
                const isDevelopment = import.meta.env.DEV;
                const isSecure = !isDevelopment && window.location.protocol === 'https:';
                
                Cookie.set('access_token', data.access, { 
                    expires: 1, 
                    secure: isSecure,
                    sameSite: 'Lax',
                    path: '/'
                });
                
                Cookie.set('refresh_token', data.refresh, { 
                    expires: 7, 
                    secure: isSecure,
                    sameSite: 'Lax',
                    path: '/'
                });

                setUser(data.user);
                setStoreUser(data.user);
                setIsAuthenticated(true);

                return { success: true, user: data.user };
            }
        } catch (error) {
            const errorMessage = error.response?.data?.message || 'OAuth login failed';
            return { success: false, error: errorMessage };
        }
    };

    const getSecurityDashboard = async () => {
        try {
            const response = await apiInstance.get('/user/security/dashboard/');
            if (response.status === 200) {
                return { success: true, data: response.data };
            }
        } catch (error) {
            const errorMessage = error.response?.data?.message || 'Failed to load security dashboard';
            return { success: false, error: errorMessage };
        }
    };

    const value = {
        user,
        isAuthenticated,
        loading,
        login,
        register,
        logout,
        verifyEmail,
        enable2FA,
        verify2FA,
        disable2FA,
        generateBackupCodes,
        changePassword,
        requestPasswordReset,
        resetPassword,
        oauthLogin,
        getSecurityDashboard,
        checkAuthStatus
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export default AuthProvider;
