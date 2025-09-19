import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Swal from 'sweetalert2';

const OAuthSuccess = () => {
    const navigate = useNavigate();
    const { login } = useAuth();
    const [isProcessing, setIsProcessing] = useState(true);

    useEffect(() => {
        const handleOAuthSuccess = async () => {
            try {
                // Add a small delay to ensure session is properly established
                await new Promise(resolve => setTimeout(resolve, 500));
                
                // Call the session-to-JWT endpoint to get tokens for the authenticated user
                const response = await fetch('http://localhost:8000/api/v1/user/oauth/session-to-jwt/', {
                    method: 'POST',
                    credentials: 'include', // Include session cookies
                    headers: {
                        'Content-Type': 'application/json',
                        'Cache-Control': 'no-cache',
                    },
                });

                if (response.ok) {
                    const data = await response.json();
                    
                    // Store tokens
                    localStorage.setItem('access_token', data.access_token);
                    localStorage.setItem('refresh_token', data.refresh_token);

                    // Update auth context
                    login({
                        user: data.user,
                        token: data.access_token,
                        refreshToken: data.refresh_token,
                    });

                    Swal.fire({
                        icon: 'success',
                        title: 'Login Successful!',
                        text: `Welcome back, ${data.user.full_name || data.user.email}!`,
                        timer: 1500,
                        showConfirmButton: false,
                    });

                    // Redirect to incus dashboard
                    navigate('/incus');
                } else {
                    const errorData = await response.json();
                    console.error('OAuth session conversion failed:', errorData);
                    
                    // If it's a 401, try one more time after a longer delay
                    if (response.status === 401) {
                        console.log('Retrying OAuth session conversion...');
                        await new Promise(resolve => setTimeout(resolve, 1000));
                        
                        const retryResponse = await fetch('http://localhost:8000/api/v1/user/oauth/session-to-jwt/', {
                            method: 'POST',
                            credentials: 'include',
                            headers: {
                                'Content-Type': 'application/json',
                                'Cache-Control': 'no-cache',
                            },
                        });
                        
                        if (retryResponse.ok) {
                            const retryData = await retryResponse.json();
                            
                            localStorage.setItem('access_token', retryData.access_token);
                            localStorage.setItem('refresh_token', retryData.refresh_token);

                            login({
                                user: retryData.user,
                                token: retryData.access_token,
                                refreshToken: retryData.refresh_token,
                            });

                            Swal.fire({
                                icon: 'success',
                                title: 'Login Successful!',
                                text: `Welcome back, ${retryData.user.full_name || retryData.user.email}!`,
                                timer: 1500,
                                showConfirmButton: false,
                            });

                            navigate('/incus');
                            return;
                        }
                    }
                    
                    throw new Error(errorData.message || 'Failed to convert session to JWT');
                }
            } catch (error) {
                console.error('OAuth success handling error:', error);
                Swal.fire({
                    icon: 'error',
                    title: 'Authentication Error',
                    text: 'Failed to complete OAuth login. Please try again.',
                });
                navigate('/login');
            } finally {
                setIsProcessing(false);
            }
        };

        handleOAuthSuccess();
    }, [navigate, login]);

    return (
        <div className="min-h-screen flex items-center justify-content bg-gray-50">
            <div className="text-center">
                {isProcessing ? (
                    <>
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                        <p className="mt-4 text-gray-600">Completing OAuth authentication...</p>
                    </>
                ) : (
                    <p className="text-gray-600">Redirecting...</p>
                )}
            </div>
        </div>
    );
};

export default OAuthSuccess;
