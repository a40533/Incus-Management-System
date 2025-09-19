import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Swal from 'sweetalert2';

const OAuthCallback = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { login } = useAuth();

    useEffect(() => {
        const handleOAuthCallback = async () => {
            try {
                const accessToken = searchParams.get('access_token');
                const refreshToken = searchParams.get('refresh_token');
                const error = searchParams.get('error');

                if (error) {
                    console.error('OAuth error:', error);
                    Swal.fire({
                        icon: 'error',
                        title: 'Authentication Failed',
                        text: 'OAuth authentication failed. Please try again.',
                    });
                    navigate('/login');
                    return;
                }

                if (accessToken && refreshToken) {
                    // Store tokens
                    localStorage.setItem('access_token', accessToken);
                    localStorage.setItem('refresh_token', refreshToken);

                    // Get user info from the API
                    const response = await fetch('/api/v1/user/profile/', {
                        headers: {
                            'Authorization': `Bearer ${accessToken}`,
                        },
                    });

                    if (response.ok) {
                        const userData = await response.json();
                        
                        // Update auth context
                        login({
                            user: userData,
                            token: accessToken,
                            refreshToken: refreshToken,
                        });

                        Swal.fire({
                            icon: 'success',
                            title: 'Login Successful!',
                            text: `Welcome back, ${userData.full_name || userData.email}!`,
                            timer: 1500,
                            showConfirmButton: false,
                        });

                        // Redirect to dashboard
                        navigate('/dashboard');
                    } else {
                        throw new Error('Failed to fetch user data');
                    }
                } else {
                    throw new Error('No tokens received');
                }
            } catch (error) {
                console.error('OAuth callback error:', error);
                Swal.fire({
                    icon: 'error',
                    title: 'Authentication Error',
                    text: 'Failed to complete authentication. Please try again.',
                });
                navigate('/login');
            }
        };

        handleOAuthCallback();
    }, [searchParams, navigate, login]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
            <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-4 text-gray-600">Completing authentication...</p>
            </div>
        </div>
    );
};

export default OAuthCallback;
